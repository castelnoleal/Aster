"""Single-owner job queue; run behind a trusted HTTPS reverse proxy.
Never launches GPU work as a consequence of a network request."""
import argparse
import hmac
import json
import os
import pathlib
import re
import subprocess
import sys
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from train import validate


def write_json(path, value):
    temp = path.with_name(path.name + ".tmp")
    temp.write_text(json.dumps(value), encoding="utf8")
    os.replace(temp, path)


def handler(root, token):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def reply(self, code, value):
            body = json.dumps(value).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def authorized(self):
            if not hmac.compare_digest(self.headers.get("Authorization", "").encode(), ("Bearer " + token).encode()):
                self.reply(401, {"error": "unauthorized"})
                return False
            return True

        def do_GET(self):
            if not self.authorized():
                return
            if self.path == "/health":
                return self.reply(200, {"status": "ok"})
            match = re.fullmatch(r"/jobs/([a-f0-9]{32})", self.path)
            if match:
                receipt = root / match[1] / "status.json"
                if receipt.is_file():
                    return self.reply(200, json.loads(receipt.read_text()))
            self.reply(404, {"error": "not found"})

        def do_POST(self):
            if not self.authorized():
                return
            if self.path != "/jobs":
                return self.reply(404, {"error": "not found"})
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= 2_000_000:
                    return self.reply(413, {"error": "job too large"})
                job = validate(json.loads(self.rfile.read(size)))
                job_id = uuid.uuid4().hex
                folder = root / job_id
                folder.mkdir(mode=0o700)
                write_json(folder / "job.json", job)
                write_json(folder / "status.json", {"status": "queued", "id": job_id})
                self.reply(201, {"id": job_id})
            except (ValueError, TypeError, KeyError, OSError):
                self.reply(400, {"error": "invalid job"})
    return Handler


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--directory", type=pathlib.Path, required=True)
    p.add_argument("--port", type=int, default=8877)
    p.add_argument("--run")
    p.add_argument("--approved", action="store_true")
    args = p.parse_args()
    root = args.directory.resolve()
    root.mkdir(mode=0o700, parents=True, exist_ok=True)
    if args.run:
        if not args.approved or not re.fullmatch("[a-f0-9]{32}", args.run):
            p.error("Valid job ID and explicit GPU approval required")
        folder = root / args.run
        job = folder / "job.json"
        if not job.is_file():
            p.error("Job not found")
        validate(json.loads(job.read_text()))
        # Exclusive file creation prevents two operators running the same job.
        with (folder / "run.lock").open("x"):
            pass
        status = folder / "status.json"
        write_json(status, {"id": args.run, "status": "running"})
        try:
            with (folder / "training.log").open("w") as log:
                result = subprocess.run([sys.executable, str(pathlib.Path(__file__).with_name("train.py")),
                    str(job), "--output", str(folder / "output"), "--approved"], stdout=log, stderr=log)
            write_json(status, {"id": args.run, "status": "candidate_ready" if result.returncode == 0 else "failed"})
        except BaseException:
            write_json(status, {"id": args.run, "status": "failed"})
            raise
        return
    token = os.environ.get("FORGE_WORKER_TOKEN", "")
    if len(token) < 32:
        p.error("Set a strong FORGE_WORKER_TOKEN")
    ThreadingHTTPServer(("127.0.0.1", args.port), handler(root, token)).serve_forever()


if __name__ == "__main__":
    main()

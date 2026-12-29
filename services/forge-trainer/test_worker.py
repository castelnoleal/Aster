import json
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from http.server import ThreadingHTTPServer
from worker import handler


class QueueTests(unittest.TestCase):
    def test_authenticated_queue_never_starts_training(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            token = "a" * 40
            server = ThreadingHTTPServer(("127.0.0.1", 0), handler(root, token))
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            url = "http://127.0.0.1:" + str(server.server_port)
            headers = {"Authorization": "Bearer " + token, "Content-Type": "application/json"}
            try:
                with self.assertRaises(urllib.error.HTTPError) as err:
                    urllib.request.urlopen(url + "/health")
                self.assertEqual(err.exception.code, 401)
                job = {"schema": 1, "checkpoint": "owner/model", "revision": "a"*40,
                       "train": [{"prompt":"one","answer":"a"},{"prompt":"two","answer":"b"}],
                       "evaluation": [{"prompt":"three","answer":"c"}]}
                request = urllib.request.Request(url + "/jobs", json.dumps(job).encode(), headers)
                with urllib.request.urlopen(request) as response:
                    self.assertEqual(response.status, 201)
                    receipt = json.load(response)
                with urllib.request.urlopen(urllib.request.Request(url + "/jobs/" + receipt["id"], headers=headers)) as response:
                    self.assertEqual(json.load(response)["status"], "queued")
                self.assertFalse((root / receipt["id"] / "output").exists())
            finally:
                server.shutdown()
                server.server_close()
                thread.join()


if __name__ == "__main__":
    unittest.main()

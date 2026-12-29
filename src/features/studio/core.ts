const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    ch =>
      ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[
        ch
      ] || ch,
  );
export function starterWebsite(name: string, description: string): string {
  if (!name.trim()) {
    throw new Error('Enter a site name.');
  }
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>' +
    escape(name) +
    '</title><style>body{font:18px system-ui;margin:0;background:#fff8f7;color:#291d20}main{max-width:800px;margin:10vh auto;padding:32px}h1{font:48px Georgia}p{line-height:1.7;white-space:pre-wrap}</style></head><body><main><h1>' +
    escape(name) +
    '</h1><p>' +
    escape(description) +
    '</p></main></body></html>'
  );
}
export function privateDeploymentConfig() {
  return 'http://127.0.0.1:8080 {\n  root * ./site\n  file_server\n  header Cache-Control "no-store"\n}\n';
}
export function validRepoName(name: string) {
  return (
    /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(name) && !name.endsWith('.git')
  );
}

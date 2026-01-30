const http = require('http');

const port = Number(process.env.SINK_PORT || 8090);

const server = http.createServer((req, res) => {
  let bytes = 0;
  const started = Date.now();
  req.on('data', (chunk) => {
    bytes += chunk.length;
  });
  req.on('end', () => {
    const elapsedMs = Date.now() - started;
    const body = JSON.stringify({ ok: true, bytes, elapsedMs });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(body);
    console.log(`[sink] ${req.method} ${req.url} bytes=${bytes} timeMs=${elapsedMs}`);
  });
});

server.listen(port, () => {
  console.log(`[sink] listening on http://localhost:${port}`);
});

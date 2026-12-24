import http from 'http';

/**
 * VIGO STORE — WhatsApp Bot Bridge (OFFLINE & DISCONNECTED)
 * All APIs, WhatsApp connections, AI calls, and cloud syncs have been permanently disabled.
 */

const HTTP_PORT = process.env.PORT || 3001;

const server = http.createServer((req, res) => {
  const urlPath = req.url?.split('?')[0] || '/';

  if (urlPath === '/status' || urlPath === '/health' || urlPath === '/api/qr') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(
      JSON.stringify({
        status: 'offline',
        connected: false,
        phone: null,
        api_disabled: true,
        message: 'WhatsApp bot is offline and all APIs are disconnected.',
        timestamp: new Date().toISOString(),
      })
    );
  }

  res.writeHead(503, { 'Content-Type': 'text/html; charset=utf-8' });
  return res.end(`<!DOCTYPE html>
<html>
<head>
  <title>VIGO STORE — Offline & Disconnected</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    body { font-family: system-ui, sans-serif; background: #0b141a; color: #e9edef; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; text-align: center; }
    .card { background: #111b21; padding: 36px; border-radius: 16px; max-width: 440px; border: 1px solid #2a3942; }
    .badge { background: #7f1d1d; color: #fecaca; padding: 6px 14px; border-radius: 20px; font-weight: bold; font-size: 13px; display: inline-block; margin-bottom: 16px; }
    h1 { margin: 0 0 10px; font-size: 22px; color: #fff; }
    p { color: #8696a0; font-size: 14px; line-height: 1.5; margin: 0; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">OFFLINE &amp; DISCONNECTED</div>
    <h1>Service Stopped</h1>
    <p>WhatsApp connection has been wiped and all external APIs are disabled.</p>
  </div>
</body>
</html>`);
});

server.listen(HTTP_PORT, '0.0.0.0', () => {
  console.log(`VIGO WhatsApp Bridge is OFFLINE and disconnected (port ${HTTP_PORT}).`);
});

const destination = 'https://whattoeattoday-app.onrender.com';

export function isLegacyOrigin(origin) {
  return origin === 'https://bepnha-vn.onrender.com'
    || origin === 'https://bepnha-production.onrender.com';
}

export function redirectLegacyRequest(request, response) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  if (request.url === '/api/v1/health') {
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end('{"data":{"status":"ok"},"meta":{},"error":null}');
    return;
  }
  if (!request.url.startsWith('/')) {
    response.writeHead(400).end();
    return;
  }
  response.writeHead(308, {
    Location: destination + request.url,
    'Cache-Control': 'public, max-age=300',
  }).end();
}

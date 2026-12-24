const sensitiveResponseHeaders = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};

export function applySensitiveResponseHeaders(headers: Headers): void {
  for (const [name, value] of Object.entries(sensitiveResponseHeaders)) {
    headers.set(name, value);
  }
}

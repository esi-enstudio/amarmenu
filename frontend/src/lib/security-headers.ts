const sensitiveResponseHeaders = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};

// SHA-256 of the inline theme-init script in src/layouts/Layout.astro.
// Update nginx/*.conf together with this value; tests guard the match.
export const THEME_SCRIPT_HASH = "'sha256-wqMo5frcieicgscC1g2+HhBaKdjqClBAAIha8V440NU='";

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' ${THEME_SCRIPT_HASH}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

export function isSecureRequest(request: Request): boolean {
  return new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
}

const globalSecurityHeaders = {
  'Content-Security-Policy': contentSecurityPolicy,
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=()',
};

export function applyGlobalSecurityHeaders(headers: Headers, secure = false): void {
  for (const [name, value] of Object.entries(globalSecurityHeaders)) {
    if (!headers.has(name)) {
      headers.set(name, value);
    }
  }
  if (secure && !headers.has('Strict-Transport-Security')) {
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
}

export function applySensitiveResponseHeaders(headers: Headers): void {
  for (const [name, value] of Object.entries(sensitiveResponseHeaders)) {
    headers.set(name, value);
  }
}

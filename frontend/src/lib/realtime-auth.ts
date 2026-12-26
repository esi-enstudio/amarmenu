export function realtimeAuthResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export function isSameOriginRequest(
  request: Request,
  requestUrl: URL,
  configuredOrigin: string | undefined,
): boolean {
  const expectedOrigin = configuredOrigin ? new URL(configuredOrigin).origin : requestUrl.origin;
  return request.headers.get('origin') === expectedOrigin;
}

export function isPusherSocketId(value: unknown): value is string {
  return typeof value === 'string' && /^\d{1,20}\.\d{1,20}$/.test(value);
}

export function isStaffChannel(value: unknown): value is string {
  return typeof value === 'string'
    && /^(?:private-restaurants\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:orders|kitchen|serving|bills|tables|reports)|presence-staff-sockets\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(value);
}

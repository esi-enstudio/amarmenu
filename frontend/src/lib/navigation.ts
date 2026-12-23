export function safeOrderReturnPath(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  if (!value.startsWith('/orders/')) return undefined;
  if (value.startsWith('//') || value.includes('\\')) return undefined;
  if (/[\u0000-\u001f]/.test(value)) return undefined;
  return value;
}

export type OrderTrackingReturn = {
  path: string;
  orderNumber: string;
  token: string;
};

export function parseOrderTrackingReturnPath(
  value: string | null | undefined,
): OrderTrackingReturn | null {
  const path = safeOrderReturnPath(value);
  if (!path) return null;
  try {
    const url = new URL(path, 'http://amarmenu.local');
    const match = url.pathname.match(/^\/orders\/([^/]+)$/);
    const token = url.searchParams.get('token');
    if (!match?.[1] || !token) return null;
    return {
      path,
      orderNumber: decodeURIComponent(match[1]),
      token,
    };
  } catch {
    return null;
  }
}

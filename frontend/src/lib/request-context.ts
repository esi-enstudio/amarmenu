import { AsyncLocalStorage } from 'node:async_hooks';

type RequestContext = {
  clientIp: string | null;
};

const storage = new AsyncLocalStorage<RequestContext>();

export function normalizeClientIp(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const first = value.split(',')[0]?.trim() ?? '';
  if (first === '' || first.length > 45) return null;
  if (!/^[0-9a-fA-F:.]+$/.test(first)) return null;
  if (first.includes(':') && !/^[0-9a-fA-F:]+$/.test(first)) return null;

  return first;
}

export function runWithClientIp<T>(clientIp: string | null, callback: () => T): T {
  return storage.run({ clientIp }, callback);
}

export function getClientIp(): string | null {
  return storage.getStore()?.clientIp ?? null;
}

export function clientIpFromHeaders(headers: Headers): string | null {
  return normalizeClientIp(headers.get('x-forwarded-for'))
    ?? normalizeClientIp(headers.get('x-real-ip'));
}

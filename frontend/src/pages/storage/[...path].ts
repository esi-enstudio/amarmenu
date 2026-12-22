import type { APIRoute } from 'astro';
import { storageAssetUrl } from '../../lib/api';

const SAFE_PATH = /^[A-Za-z0-9._/-]+$/;

export const GET: APIRoute = async ({ params }) => {
  const path = (params.path ?? '').replace(/^\/+/, '');
  if (!path || path.includes('..') || !SAFE_PATH.test(path)) {
    return new Response('Not found', { status: 404 });
  }

  try {
    const res = await fetch(storageAssetUrl(path));
    if (!res.ok) {
      return new Response('Not found', { status: res.status === 404 ? 404 : 502 });
    }

    const body = await res.arrayBuffer();
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': res.headers.get('content-type') ?? 'application/octet-stream',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
};

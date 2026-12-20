import type { APIRoute } from 'astro';
import { apiFetch, jsonResponse } from '../../../lib/api';

const handler: APIRoute = async ({ params, request, url, cookies }) => {
  const target = `/${params.path || ''}${url.search}`;
  const method = request.method.toUpperCase();
  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('Content-Type', contentType);

  const init: RequestInit = { method, headers };
  if (!['GET', 'HEAD'].includes(method)) {
    init.body = await request.arrayBuffer();
  }

  const { status, body } = await apiFetch(cookies, target, init);
  return jsonResponse(body, status);
};

export const GET: APIRoute = handler;
export const POST: APIRoute = handler;
export const PATCH: APIRoute = handler;
export const PUT: APIRoute = handler;
export const DELETE: APIRoute = handler;

import type { APIRoute } from 'astro';
import { publicApiFetchResponse } from '../../../../../lib/api';

export const GET: APIRoute = async ({ params }) => {
  const code = params.code ?? '';
  const upstream = await publicApiFetchResponse(`/public/tables/${encodeURIComponent(code)}/qr`);
  const contentType = upstream.headers.get('content-type');
  const headers = contentType ? { 'Content-Type': contentType } : undefined;

  return new Response(upstream.body, {
    status: upstream.status,
    headers,
  });
};

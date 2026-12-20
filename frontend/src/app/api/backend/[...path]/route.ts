import { NextRequest, NextResponse } from 'next/server';
import { apiFetch } from '@/lib/api';

async function handler(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const target = `/${path.join('/')}${request.nextUrl.search}`;
  const method = request.method.toUpperCase();
  const headers = new Headers();
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('Content-Type', contentType);

  const init: RequestInit = { method, headers };
  if (!['GET', 'HEAD'].includes(method)) {
    init.body = await request.arrayBuffer();
  }

  const { status, body: resBody } = await apiFetch(target, init);
  return NextResponse.json(resBody, { status });
}

export { handler as GET, handler as POST, handler as PATCH, handler as PUT, handler as DELETE };

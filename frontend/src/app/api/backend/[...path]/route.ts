import { NextRequest, NextResponse } from 'next/server';
import { apiFetch } from '@/lib/api';

async function handler(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const target = `/${path.join('/')}${request.nextUrl.search}`;
  const method = request.method;
  const body = ['GET', 'HEAD'].includes(method) ? undefined : await request.text();
  const { status, body: resBody } = await apiFetch(target, {
    method,
    body,
    headers: body ? { 'Content-Type': request.headers.get('content-type') || 'application/json' } : undefined,
  });
  return NextResponse.json(resBody, { status });
}

export { handler as GET, handler as POST, handler as PATCH, handler as PUT, handler as DELETE };

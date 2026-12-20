import { NextRequest, NextResponse } from 'next/server';
import { apiFetch } from '@/lib/api';
import { setAuthToken } from '@/lib/session';

export async function POST(request: NextRequest) {
  const payload = await request.json().catch(() => ({}));
  const { status, body } = await apiFetch<{ user: unknown; token: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (status === 200 && body.data?.token) {
    await setAuthToken(body.data.token);
    return NextResponse.json({ data: { user: body.data.user }, meta: null, errors: null }, { status: 200 });
  }

  return NextResponse.json(body, { status });
}

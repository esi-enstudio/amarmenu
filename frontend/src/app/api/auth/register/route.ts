import { NextRequest, NextResponse } from 'next/server';
import { apiFetch } from '@/lib/api';
import { setAuthToken } from '@/lib/session';

export async function POST(request: NextRequest) {
  const payload = await request.json().catch(() => ({}));
  const { status, body } = await apiFetch<{ user: unknown; restaurant: unknown; token: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (status === 201 && body.data?.token) {
    await setAuthToken(body.data.token);
    return NextResponse.json({ data: { user: body.data.user, restaurant: body.data.restaurant }, meta: null, errors: null }, { status: 201 });
  }

  return NextResponse.json(body, { status });
}

import { NextResponse } from 'next/server';
import { apiFetch } from '@/lib/api';
import { clearAuthToken } from '@/lib/session';

export async function POST() {
  const { status, body } = await apiFetch('/auth/logout', { method: 'POST' });
  await clearAuthToken();
  return NextResponse.json(status >= 200 && status < 300 ? body : { data: { logged_out: true }, meta: null, errors: null }, { status: 200 });
}

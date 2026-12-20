import { NextResponse } from 'next/server';
import { apiFetch } from '@/lib/api';

export async function GET() {
  const { status, body } = await apiFetch('/auth/me');
  return NextResponse.json(body, { status });
}

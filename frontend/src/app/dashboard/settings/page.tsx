import { apiFetch } from '@/lib/api';

import { redirect } from 'next/navigation';
import Link from 'next/link';

type MeData = { user: { name: string; email: string; phone: string | null } };

export default async function SettingsPage() {
  const { status, body } = await apiFetch<MeData>('/auth/me');
  if (status !== 200 || !body.data) redirect('/login');
  const { user } = body.data;

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <p className="mt-2 text-sm text-slate-600">Phase 1 profile view (editing comes in a later phase).</p>
      <div className="mt-6 rounded-lg border border-slate-200 bg-white p-4 text-sm">
        <div><span className="font-medium">Name:</span> {user.name}</div>
        <div className="mt-2"><span className="font-medium">Email:</span> {user.email}</div>
        <div className="mt-2"><span className="font-medium">Phone:</span> {user.phone || '—'}</div>
      </div>
      <Link className="mt-6 inline-block text-sm text-emerald-700 underline" href="/dashboard">Back to dashboard</Link>
    </main>
  );
}

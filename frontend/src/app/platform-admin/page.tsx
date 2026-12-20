import { apiFetch } from '@/lib/api';

import { redirect } from 'next/navigation';
import Link from 'next/link';

type MeData = { user: { name: string; is_super_admin: boolean } };

export default async function PlatformAdminPage() {
  const { status, body } = await apiFetch<MeData>('/auth/me');
  if (status !== 200 || !body.data) redirect('/login');
  if (!body.data.user.is_super_admin) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-10">
        <h1 className="text-2xl font-semibold">Forbidden</h1>
        <p className="mt-2 text-slate-600">Super admin access required.</p>
        <Link className="mt-4 inline-block text-emerald-700 underline" href="/dashboard">Go to dashboard</Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Platform Admin</h1>
      <p className="mt-2 text-sm text-slate-600">Welcome, {body.data.user.name}.</p>
      <div className="mt-6">
        <Link className="text-emerald-700 underline" href="/platform-admin/restaurants">Manage restaurants</Link>
      </div>
    </main>
  );
}

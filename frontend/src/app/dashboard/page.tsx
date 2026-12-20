import { apiFetch } from '@/lib/api';

import { redirect } from 'next/navigation';
import Link from 'next/link';

type MeData = {
  user: { name: string; email: string; is_super_admin: boolean };
  memberships: Array<{ role: string; status: string; restaurant: { name: string; slug: string; status: string } }>;
};

export default async function DashboardPage() {
  const { status, body } = await apiFetch<MeData>('/auth/me');
  if (status !== 200 || !body.data) {
    redirect('/login');
  }

  const { user, memberships } = body.data;

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">Welcome, {user.name} ({user.email})</p>
        </div>
        <form action="/api/auth/logout" method="post">
          <button className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100" formAction={async () => {
            'use server';
            const { clearAuthToken } = await import('@/lib/session');
            const { apiFetch: af } = await import('@/lib/api');
            await af('/auth/logout', { method: 'POST' });
            await clearAuthToken();
            redirect('/login');
          }}>Logout</button>
        </form>
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-medium">Your restaurants</h2>
        {memberships.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No restaurant memberships yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {memberships.map((m, i) => (
              <li key={i} className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="font-medium">{m.restaurant.name}</div>
                <div className="mt-1 text-sm text-slate-600">Slug: {m.restaurant.slug} · Role: {m.role} · Restaurant status: {m.restaurant.status}</div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-8 flex gap-4 text-sm">
        <Link className="text-emerald-700 underline" href="/dashboard/menu">Manage menu</Link>
        <Link className="text-emerald-700 underline" href="/dashboard/settings">Settings</Link>
        {user.is_super_admin && <Link className="text-emerald-700 underline" href="/platform-admin">Platform admin</Link>}
      </div>
    </main>
  );
}

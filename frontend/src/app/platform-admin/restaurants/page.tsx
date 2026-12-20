import { apiFetch } from '@/lib/api';

import { redirect } from 'next/navigation';
import Link from 'next/link';

type MeData = { user: { is_super_admin: boolean } };
type Restaurant = { id: string; name: string; slug: string; status: string };

export default async function PlatformRestaurantsPage() {
  const me = await apiFetch<MeData>('/auth/me');
  if (me.status !== 200 || !me.body.data) redirect('/login');
  if (!me.body.data.user.is_super_admin) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-10">
        <h1 className="text-2xl font-semibold">Forbidden</h1>
        <p className="mt-2 text-slate-600">Super admin access required.</p>
      </main>
    );
  }

  const res = await apiFetch<Restaurant[]>('/restaurants');
  const restaurants = Array.isArray(res.body.data) ? (res.body.data as Restaurant[]) : [];

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Restaurants</h1>
        <Link className="text-sm text-emerald-700 underline" href="/platform-admin">Back</Link>
      </div>
      <div className="mt-6 overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Slug</th><th className="px-4 py-3">Status</th></tr>
          </thead>
          <tbody>
            {restaurants.map((r) => (
              <tr key={r.id} className="border-t border-slate-100">
                <td className="px-4 py-3">{r.name}</td>
                <td className="px-4 py-3">{r.slug}</td>
                <td className="px-4 py-3">{r.status}</td>
              </tr>
            ))}
            {restaurants.length === 0 && (
              <tr><td className="px-4 py-6 text-slate-500" colSpan={3}>No restaurants found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-xs text-slate-500">Approve/reject/suspend actions are available via API (UI actions can be added next).</p>
    </main>
  );
}

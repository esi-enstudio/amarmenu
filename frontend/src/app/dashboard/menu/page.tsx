import { apiFetch } from '@/lib/api';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createCategory, createProduct, deleteCategory, deleteProduct } from './actions';

type MeData = {
  user: { name: string };
  memberships: Array<{ role: string; status: string; restaurant: { id: string; name: string; slug: string; status: string } }>;
};
type Category = { id: string; name: string; description: string | null; sort_order: number; is_active: boolean };
type Product = { id: string; menu_category_id: string; name: string; price: string; currency: string; image_path: string | null; is_available: boolean; sort_order: number };
type SearchParams = Promise<{ restaurant?: string; error?: string }>;

export default async function MenuPage({ searchParams }: { searchParams: SearchParams }) {
  const [{ status, body }, query] = await Promise.all([apiFetch<MeData>('/auth/me'), searchParams]);
  if (status !== 200 || !body.data) redirect('/login');

  const active = body.data.memberships.filter((m) => m.status === 'active');
  const selected = active.find((m) => m.restaurant.id === query.restaurant) ?? active[0];
  if (!selected) {
    return (
      <main className="mx-auto max-w-4xl px-6 py-10">
        <h1 className="text-2xl font-semibold">Menu management</h1>
        <p className="mt-3 text-sm text-slate-600">You need an active restaurant membership to manage a menu.</p>
        <Link className="mt-4 inline-block text-sm text-emerald-700 underline" href="/dashboard">Back to dashboard</Link>
      </main>
    );
  }

  const rid = selected.restaurant.id;
  const [catsRes, prodsRes] = await Promise.all([
    apiFetch<Category[]>(`/restaurants/${rid}/menu-categories`),
    apiFetch<Product[]>(`/restaurants/${rid}/menu-products`),
  ]);
  const categories = catsRes.body.data ?? [];
  const products = prodsRes.body.data ?? [];

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Menu management</h1>
          <p className="mt-1 text-sm text-slate-600">{selected.restaurant.name} · {selected.restaurant.slug}</p>
        </div>
        <Link className="text-sm text-emerald-700 underline" href={`/menu/${selected.restaurant.slug}`} target="_blank">View public menu</Link>
      </div>

      {active.length > 1 && (
        <form className="mt-4 flex gap-2 text-sm" action="/dashboard/menu">
          <select name="restaurant" className="rounded-md border border-slate-300 px-3 py-2" defaultValue={rid}>
            {active.map((m) => <option key={m.restaurant.id} value={m.restaurant.id}>{m.restaurant.name}</option>)}
          </select>
          <button className="rounded-md border border-slate-300 px-3 py-2">Switch</button>
        </form>
      )}

      {query.error && <p className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700" role="alert">{query.error}</p>}

      <section className="mt-8 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-lg font-medium">Add category</h2>
        <form action={createCategory} className="mt-3 grid gap-3 md:grid-cols-4">
          <input type="hidden" name="restaurant_id" value={rid} />
          <input name="name" required placeholder="Category name" className="rounded-md border border-slate-300 px-3 py-2" />
          <input name="description" placeholder="Description" className="rounded-md border border-slate-300 px-3 py-2" />
          <input name="sort_order" type="number" min="0" defaultValue="0" className="rounded-md border border-slate-300 px-3 py-2" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked /> Active</label>
          <button className="rounded-md bg-emerald-700 px-4 py-2 text-white md:col-span-4">Add category</button>
        </form>
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-medium">Categories</h2>
        <ul className="mt-3 space-y-2">
          {categories.length === 0 && <li className="text-sm text-slate-600">No categories yet.</li>}
          {categories.map((c) => (
            <li key={c.id} className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-4">
              <div>
                <div className="font-medium">{c.name} <span className="text-xs text-slate-400">#{c.sort_order}</span></div>
                <div className="text-sm text-slate-600">{c.description || '—'} · {c.is_active ? 'active' : 'hidden'}</div>
              </div>
              <form action={deleteCategory}>
                <input type="hidden" name="restaurant_id" value={rid} />
                <input type="hidden" name="id" value={c.id} />
                <button className="text-sm text-red-700 underline">Delete</button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="text-lg font-medium">Add product</h2>
        <form action={createProduct} className="mt-3 grid gap-3 md:grid-cols-2">
          <input type="hidden" name="restaurant_id" value={rid} />
          <select name="menu_category_id" required className="rounded-md border border-slate-300 px-3 py-2">
            <option value="">Select category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input name="name" required placeholder="Product name" className="rounded-md border border-slate-300 px-3 py-2" />
          <input name="description" placeholder="Description" className="rounded-md border border-slate-300 px-3 py-2" />
          <input name="price" type="number" step="0.01" min="0" required placeholder="Price" className="rounded-md border border-slate-300 px-3 py-2" />
          <input name="sort_order" type="number" min="0" defaultValue="0" className="rounded-md border border-slate-300 px-3 py-2" />
          <input name="image" type="file" accept="image/*" className="rounded-md border border-slate-300 px-3 py-2" />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_available" defaultChecked /> Available</label>
          <button className="rounded-md bg-emerald-700 px-4 py-2 text-white md:col-span-2">Add product</button>
        </form>
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-medium">Products</h2>
        <ul className="mt-3 grid gap-3 md:grid-cols-2">
          {products.length === 0 && <li className="text-sm text-slate-600">No products yet.</li>}
          {products.map((p) => (
            <li key={p.id} className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex justify-between gap-3">
                <div>
                  <div className="font-medium">{p.name}</div>
                  <div className="text-sm text-slate-600">{p.currency} {p.price} · {p.is_available ? 'available' : 'unavailable'}</div>
                </div>
                <form action={deleteProduct}>
                  <input type="hidden" name="restaurant_id" value={rid} />
                  <input type="hidden" name="id" value={p.id} />
                  <button className="text-sm text-red-700 underline">Delete</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <Link className="mt-8 inline-block text-sm text-emerald-700 underline" href="/dashboard">Back to dashboard</Link>
    </main>
  );
}

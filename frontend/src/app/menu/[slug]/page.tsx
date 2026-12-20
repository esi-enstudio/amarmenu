import { apiFetch } from '@/lib/api';
import { notFound } from 'next/navigation';
import Image from 'next/image';

type Restaurant = { id: string; name: string; slug: string; description: string | null; phone: string | null; address: string | null; currency: string };
type Product = { id: string; name: string; description: string | null; price: string; currency: string; image_path: string | null; is_available: boolean };
type Category = { id: string; name: string; description: string | null; products: Product[] };
type MenuData = { restaurant: Restaurant; categories: Category[] };

export default async function PublicMenuPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { status, body } = await apiFetch<MenuData>(`/restaurants/${encodeURIComponent(slug)}/menu`);
  if (status === 404) notFound();
  if (status !== 200 || !body.data) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-2xl font-semibold">Menu unavailable</h1>
        <p className="mt-2 text-sm text-slate-600">Please try again later.</p>
      </main>
    );
  }

  const { restaurant, categories } = body.data;
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <header className="border-b border-slate-200 pb-6">
        <p className="text-sm font-medium text-emerald-700">AmarMenu</p>
        <h1 className="mt-1 text-3xl font-bold">{restaurant.name}</h1>
        {restaurant.description && <p className="mt-2 text-slate-600">{restaurant.description}</p>}
        <div className="mt-2 text-sm text-slate-500">{[restaurant.phone, restaurant.address].filter(Boolean).join(' · ')}</div>
      </header>

      <div className="mt-8 space-y-10">
        {categories.length === 0 && <p className="text-sm text-slate-600">No menu items available yet.</p>}
        {categories.map((category) => (
          <section key={category.id}>
            <h2 className="text-2xl font-semibold">{category.name}</h2>
            {category.description && <p className="mt-1 text-sm text-slate-600">{category.description}</p>}
            <ul className="mt-4 grid gap-4 md:grid-cols-2">
              {category.products.map((product) => (
                <li key={product.id} className="flex gap-4 rounded-lg border border-slate-200 bg-white p-4">
                  {product.image_path && (
                    <Image src={`/storage/${product.image_path}`} alt="" width={80} height={80} unoptimized className="h-20 w-20 rounded-md object-cover" />
                  )}
                  <div>
                    <div className="font-medium">{product.name}</div>
                    {product.description && <p className="mt-1 text-sm text-slate-600">{product.description}</p>}
                    <div className="mt-2 font-medium text-emerald-700">{product.currency} {product.price}</div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <p className="mt-12 text-center text-xs text-slate-400">Powered by AmarMenu · Browse-only menu (ordering comes next)</p>
    </main>
  );
}

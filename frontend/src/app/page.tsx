import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-start justify-center gap-6 px-6 py-16">
      <p className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-medium text-emerald-800">Phase 2 · Menu management</p>
      <h1 className="text-4xl font-bold tracking-tight">AmarMenu</h1>
      <p className="max-w-xl text-lg text-slate-600">
        Multi-restaurant QR menu & ordering SaaS for Bangladesh. Manage categories, products, images, and share a public menu by restaurant slug.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/register" className="rounded-md bg-emerald-700 px-4 py-2 text-white hover:bg-emerald-800">Register restaurant</Link>
        <Link href="/login" className="rounded-md border border-slate-300 px-4 py-2 hover:bg-slate-100">Login</Link>
      </div>
    </main>
  );
}

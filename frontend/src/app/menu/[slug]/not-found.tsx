import Link from 'next/link';

export default function MenuNotFound() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-20 text-center">
      <h1 className="text-2xl font-semibold">Menu not found</h1>
      <p className="mt-2 text-sm text-slate-600">This restaurant is not available or the link is incorrect.</p>
      <Link className="mt-6 inline-block text-sm text-emerald-700 underline" href="/">Go home</Link>
    </main>
  );
}

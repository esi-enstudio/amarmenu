'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const payload = {
      name: form.get('name'),
      email: form.get('email'),
      phone: form.get('phone') || null,
      password: form.get('password'),
      password_confirmation: form.get('password_confirmation'),
      restaurant_name: form.get('restaurant_name'),
      restaurant_slug: form.get('restaurant_slug') || null,
    };
    const res = await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const body = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(body?.errors?.[0]?.message || 'Registration failed.');
      return;
    }
    router.push('/dashboard');
    router.refresh();
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-10">
      <h1 className="text-2xl font-semibold">Register your restaurant</h1>
      <p className="mt-2 text-sm text-slate-600">Create an owner account. Restaurant approval may be required.</p>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <label className="block text-sm"><span className="mb-1 block">Your name</span><input name="name" required className="w-full rounded-md border border-slate-300 px-3 py-2" /></label>
        <label className="block text-sm"><span className="mb-1 block">Email</span><input name="email" type="email" required className="w-full rounded-md border border-slate-300 px-3 py-2" /></label>
        <label className="block text-sm"><span className="mb-1 block">Phone (optional)</span><input name="phone" className="w-full rounded-md border border-slate-300 px-3 py-2" /></label>
        <label className="block text-sm"><span className="mb-1 block">Restaurant name</span><input name="restaurant_name" required className="w-full rounded-md border border-slate-300 px-3 py-2" /></label>
        <label className="block text-sm"><span className="mb-1 block">Restaurant slug (optional)</span><input name="restaurant_slug" className="w-full rounded-md border border-slate-300 px-3 py-2" placeholder="food-corner" /></label>
        <label className="block text-sm"><span className="mb-1 block">Password</span><input name="password" type="password" required minLength={8} className="w-full rounded-md border border-slate-300 px-3 py-2" /></label>
        <label className="block text-sm"><span className="mb-1 block">Confirm password</span><input name="password_confirmation" type="password" required minLength={8} className="w-full rounded-md border border-slate-300 px-3 py-2" /></label>
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
        <button disabled={loading} className="w-full rounded-md bg-emerald-700 px-4 py-2 text-white hover:bg-emerald-800 disabled:opacity-60">
          {loading ? 'Creating account...' : 'Create account'}
        </button>
      </form>
      <p className="mt-4 text-sm text-slate-600">Already have an account? <Link className="text-emerald-700 underline" href="/login">Login</Link></p>
    </main>
  );
}

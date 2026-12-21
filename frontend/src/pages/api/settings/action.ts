import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';

function redirectTo(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const form = await request.formData();
  const intent = String(form.get('intent') || '');
  const rid = String(form.get('restaurant_id') || '');
  const back = (error?: string) =>
    redirectTo(
      `/dashboard/settings?restaurant=${encodeURIComponent(rid)}${error ? `&error=${encodeURIComponent(error)}` : ''}`,
    );

  if (!rid) return redirectTo('/dashboard/settings');

  if (intent === 'update_restaurant') {
    const { status, body } = await apiFetch(cookies, `/restaurants/${encodeURIComponent(rid)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        name: String(form.get('name') || ''),
        description: String(form.get('description') || '') || null,
        phone: String(form.get('phone') || '') || null,
        email: String(form.get('email') || '') || null,
        address: String(form.get('address') || '') || null,
      }),
    });
    if (status < 200 || status >= 300) return back(body.errors?.[0]?.message || 'Could not save settings.');
    return back();
  }

  return back();
};

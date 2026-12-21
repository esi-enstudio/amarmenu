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
    redirectTo(`/platform-admin/restaurants${error ? `?error=${encodeURIComponent(error)}` : ''}`);

  if (!rid) return back('Missing restaurant.');
  if (!['approve', 'reject', 'suspend', 'delete'].includes(intent)) return back('Unknown action.');

  if (intent === 'delete') {
    const { status, body } = await apiFetch(cookies, `/platform/restaurants/${encodeURIComponent(rid)}`, {
      method: 'DELETE',
    });
    if (status < 200 || status >= 300) return back(body.errors?.[0]?.message || 'Could not delete restaurant.');
    return redirectTo(`/platform-admin/restaurants?notice=${encodeURIComponent('Restaurant permanently deleted.')}`);
  }

  const { status, body } = await apiFetch(cookies, `/platform/restaurants/${encodeURIComponent(rid)}/${intent}`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
  if (status < 200 || status >= 300) return back(body.errors?.[0]?.message || 'Could not update restaurant.');
  return back();
};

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
      `/dashboard/staff?restaurant=${encodeURIComponent(rid)}${error ? `&error=${encodeURIComponent(error)}` : ''}`,
    );

  if (!rid) return redirectTo('/dashboard/staff');

  if (intent === 'create_member') {
    const { status, body } = await apiFetch(cookies, `/restaurants/${encodeURIComponent(rid)}/members`, {
      method: 'POST',
      body: JSON.stringify({
        email: String(form.get('email') || ''),
        role: String(form.get('role') || 'cashier'),
        status: 'active',
      }),
    });
    if (status < 200 || status >= 300) return back(body.errors?.[0]?.message || 'Could not add staff member.');
    return back();
  }

  if (intent === 'update_member') {
    const id = String(form.get('id') || '');
    if (!id) return back('Missing staff member.');
    const { status, body } = await apiFetch(
      cookies,
      `/restaurants/${encodeURIComponent(rid)}/members/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          role: String(form.get('role') || ''),
          status: String(form.get('status') || ''),
        }),
      },
    );
    if (status < 200 || status >= 300) return back(body.errors?.[0]?.message || 'Could not update staff member.');
    return back();
  }

  if (intent === 'delete_member') {
    const id = String(form.get('id') || '');
    if (!id) return back('Missing staff member.');
    const { status, body } = await apiFetch(
      cookies,
      `/restaurants/${encodeURIComponent(rid)}/members/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
    if (status < 200 || status >= 300) return back(body.errors?.[0]?.message || 'Could not remove staff member.');
    return back();
  }

  return back();
};

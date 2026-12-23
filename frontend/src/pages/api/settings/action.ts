import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';
import { stashFormState } from '../../../lib/form-state';

function redirectTo(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

export const POST: APIRoute = async ({ request, cookies, session }) => {
  const form = await request.formData();
  const intent = String(form.get('intent') || '');
  const rid = String(form.get('restaurant_id') || '');
  const back = (error?: string, field?: string) =>
    redirectTo(
      `/dashboard/settings?restaurant=${encodeURIComponent(rid)}${error ? `&error=${encodeURIComponent(error)}` : ''}${field ? `&error_field=${encodeURIComponent(field)}` : ''}`,
    );

  if (!rid) return redirectTo('/dashboard/settings');

  if (intent === 'update_restaurant') {
    const submittedValues = {
      name: String(form.get('name') ?? ''),
      description: String(form.get('description') ?? ''),
      phone: String(form.get('phone') ?? ''),
      email: String(form.get('email') ?? ''),
      address: String(form.get('address') ?? ''),
      remove_logo: form.get('remove_logo') === 'on' ? '1' : '0',
      remove_cover: form.get('remove_cover') === 'on' ? '1' : '0',
    };
    const payload = new FormData();
    payload.set('_method', 'PATCH');
    payload.set('name', submittedValues.name);
    payload.set('description', submittedValues.description);
    payload.set('phone', submittedValues.phone);
    payload.set('email', submittedValues.email);
    payload.set('address', submittedValues.address);
    if (submittedValues.remove_logo === '1') payload.set('remove_logo', '1');
    if (submittedValues.remove_cover === '1') payload.set('remove_cover', '1');

    const logo = form.get('logo');
    if (logo instanceof File && logo.size > 0) payload.set('logo', logo);
    const cover = form.get('cover');
    if (cover instanceof File && cover.size > 0) payload.set('cover', cover);

    const { status, body } = await apiFetch(cookies, `/restaurants/${encodeURIComponent(rid)}`, {
      method: 'POST',
      body: payload,
    });
    if (status < 200 || status >= 300) {
      stashFormState(session, `restaurant_settings:${rid}`, submittedValues);
      const firstError = body.errors?.[0];
      return back(firstError?.message || 'Could not save settings.', firstError?.field);
    }
    return back();
  }

  return back();
};

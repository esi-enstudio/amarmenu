import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';

function redirectTo(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

function safeBack(value: unknown, fallback: string): string {
  const path = typeof value === 'string' ? value : '';
  if (path.startsWith('/dashboard/') && !path.startsWith('//') && !path.includes('\\')) return path;
  return fallback;
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const form = await request.formData();
  const intent = String(form.get('intent') || '');
  const rid = String(form.get('restaurant_id') || '');
  const listPath = intent.includes('category') ? '/dashboard/categories' : '/dashboard/products';
  const defaultPath = `${listPath}?restaurant=${encodeURIComponent(rid)}`;
  const errorPath = safeBack(form.get('back_to'), defaultPath);
  const withError = (error: string) =>
    redirectTo(`${errorPath}${errorPath.includes('?') ? '&' : '?'}error=${encodeURIComponent(error)}`);

  if (!rid) return redirectTo(listPath);

  if (intent === 'create_category') {
    const { status, body } = await apiFetch(cookies, `/restaurants/${encodeURIComponent(rid)}/menu-categories`, {
      method: 'POST',
      body: JSON.stringify({
        name: String(form.get('name') || ''),
        description: String(form.get('description') || '') || null,
        sort_order: Number(form.get('sort_order') || 0),
        is_active: form.get('is_active') === 'on',
      }),
    });
    if (status < 200 || status >= 300) return withError(body.errors?.[0]?.message || 'Could not create category.');
    return redirectTo(defaultPath);
  }

  if (intent === 'update_category') {
    const id = String(form.get('id') || '');
    if (!id) return withError('Missing category.');
    const { status, body } = await apiFetch(
      cookies,
      `/restaurants/${encodeURIComponent(rid)}/menu-categories/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({
          name: String(form.get('name') || ''),
          description: String(form.get('description') || '') || null,
          sort_order: Number(form.get('sort_order') || 0),
          is_active: form.get('is_active') === 'on',
        }),
      },
    );
    if (status < 200 || status >= 300) return withError(body.errors?.[0]?.message || 'Could not update category.');
    return redirectTo(defaultPath);
  }

  if (intent === 'delete_category') {
    const id = String(form.get('id') || '');
    if (!id) return withError('Missing category.');
    const { status, body } = await apiFetch(
      cookies,
      `/restaurants/${encodeURIComponent(rid)}/menu-categories/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
    if (status < 200 || status >= 300) return withError(body.errors?.[0]?.message || 'Could not delete category.');
    return redirectTo(defaultPath);
  }

  if (intent === 'create_product' || intent === 'update_product') {
    const editingId = String(form.get('id') || '');
    if (intent === 'update_product' && !editingId) return withError('Missing product.');

    const payload = new FormData();
    payload.set('menu_category_id', String(form.get('menu_category_id') || ''));
    payload.set('name', String(form.get('name') || ''));
    payload.set('description', String(form.get('description') || '') || '');
    payload.set('price', String(form.get('price') || ''));
    payload.set('sort_order', String(form.get('sort_order') || 0));
    payload.set('is_available', form.get('is_available') === 'on' ? '1' : '0');
    const image = form.get('image');
    if (image instanceof File && image.size > 0) payload.set('image', image);
    if (intent === 'update_product' && form.get('remove_image') === 'on') payload.set('remove_image', '1');

    const endpoint =
      intent === 'create_product'
        ? `/restaurants/${encodeURIComponent(rid)}/menu-products`
        : `/restaurants/${encodeURIComponent(rid)}/menu-products/${encodeURIComponent(editingId)}`;
    const { status, body } = await apiFetch(cookies, endpoint, {
      method: intent === 'create_product' ? 'POST' : 'PATCH',
      body: payload,
    });
    if (status < 200 || status >= 300) {
      return withError(body.errors?.[0]?.message || `Could not ${intent === 'create_product' ? 'create' : 'update'} product.`);
    }
    return redirectTo(defaultPath);
  }

  if (intent === 'delete_product') {
    const id = String(form.get('id') || '');
    if (!id) return withError('Missing product.');
    const { status, body } = await apiFetch(
      cookies,
      `/restaurants/${encodeURIComponent(rid)}/menu-products/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
    if (status < 200 || status >= 300) return withError(body.errors?.[0]?.message || 'Could not delete product.');
    return redirectTo(defaultPath);
  }

  return redirectTo(defaultPath);
};

import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';
import { stashFormState } from '../../../lib/form-state';

function redirectTo(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

function safeBack(value: unknown, fallback: string): string {
  const path = typeof value === 'string' ? value : '';
  if (path.startsWith('/dashboard/') && !path.startsWith('//') && !path.includes('\\')) return path;
  return fallback;
}

export const POST: APIRoute = async ({ request, cookies, session }) => {
  const form = await request.formData();
  const intent = String(form.get('intent') || '');
  const rid = String(form.get('restaurant_id') || '');
  const listPath = intent.includes('category') ? '/dashboard/categories' : '/dashboard/products';
  const defaultPath = `${listPath}?restaurant=${encodeURIComponent(rid)}`;
  const errorPath = safeBack(form.get('back_to'), defaultPath);
  const withError = (error: string, field?: string) => {
    const separator = errorPath.includes('?') ? '&' : '?';
    const fieldParam = field ? `&error_field=${encodeURIComponent(field)}` : '';
    return redirectTo(`${errorPath}${separator}error=${encodeURIComponent(error)}${fieldParam}`);
  };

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

    const submittedValues = {
      name: String(form.get('name') ?? ''),
      menu_category_id: String(form.get('menu_category_id') ?? ''),
      price: String(form.get('price') ?? ''),
      description: String(form.get('description') ?? ''),
      sort_order: String(form.get('sort_order') ?? ''),
      is_available: form.get('is_available') === 'on' ? '1' : '0',
      is_variable: form.get('is_variable') === '1' ? '1' : '0',
    };
    const submittedVariants = new Map<number, { id?: string; name: string; price: string }>();
    for (const [key, value] of form.entries()) {
      const match = /^variants\[(\d+)\]\[(id|name|price)\]$/.exec(key);
      if (!match || typeof value !== 'string') continue;
      const index = Number(match[1]);
      const field = match[2];
      const variant = submittedVariants.get(index) ?? { name: '', price: '' };
      if (field === 'id' && value) variant.id = value;
      if (field === 'name') variant.name = value;
      if (field === 'price') variant.price = value;
      submittedVariants.set(index, variant);
    }
    const variants = [...submittedVariants.values()];
    const variantsJson = JSON.stringify(variants);
    const valuesToRestore = { ...submittedValues, variants_json: variantsJson };
    const payload = new FormData();
    payload.set('menu_category_id', submittedValues.menu_category_id);
    payload.set('name', submittedValues.name);
    payload.set('description', submittedValues.description);
    payload.set('price', submittedValues.price);
    payload.set('is_variable', submittedValues.is_variable);
    payload.set('sort_order', submittedValues.sort_order || '0');
    payload.set('is_available', submittedValues.is_available);
    if (submittedValues.is_variable === '1') {
      variants.forEach((variant, index) => {
        if (variant.id) payload.set(`variants[${index}][id]`, variant.id);
        payload.set(`variants[${index}][name]`, variant.name);
        payload.set(`variants[${index}][price]`, variant.price);
      });
    }
    const image = form.get('image');
    if (image instanceof File && image.size > 0) payload.set('image', image);
    for (const productImage of form.getAll('images[]')) {
      if (productImage instanceof File && productImage.size > 0) {
        payload.append('images[]', productImage);
      }
    }
    if (intent === 'update_product' && form.get('remove_image') === 'on') payload.set('remove_image', '1');
    for (const imageId of form.getAll('remove_images[]')) {
      if (typeof imageId === 'string') payload.append('remove_images[]', imageId);
    }

    const endpoint =
      intent === 'create_product'
        ? `/restaurants/${encodeURIComponent(rid)}/menu-products`
        : `/restaurants/${encodeURIComponent(rid)}/menu-products/${encodeURIComponent(editingId)}`;
    const { status, body } = await apiFetch(cookies, endpoint, {
      method: intent === 'create_product' ? 'POST' : 'PATCH',
      body: payload,
    });
    if (status < 200 || status >= 300) {
      stashFormState(session, `menu_product:${rid}:${editingId || 'new'}`, valuesToRestore);
      const firstError = body.errors?.[0];
      return withError(
        firstError?.message ||
          `Could not ${intent === 'create_product' ? 'create' : 'update'} product.`,
        firstError?.field,
      );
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

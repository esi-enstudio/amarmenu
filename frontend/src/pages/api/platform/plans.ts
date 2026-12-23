import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';
import { PLAN_FEATURES } from '../../../lib/plan-features';

function redirectTo(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

function withMessage(path: string, key: 'error' | 'notice', message: string): string {
  const separator = path.includes('?') ? '&' : '?';
  return `${path}${separator}${key}=${encodeURIComponent(message)}`;
}

function optionalNumber(value: FormDataEntryValue | null): number | null {
  const raw = String(value ?? '').trim();
  if (raw === '') return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const form = await request.formData();
  const intent = String(form.get('intent') || '');
  const id = String(form.get('id') || '');
  const back = (key: 'error' | 'notice', message: string) =>
    redirectTo(withMessage('/platform-admin/plans', key, message));

  if (!['create_plan', 'update_plan', 'delete_plan'].includes(intent)) {
    return back('error', 'Unknown action.');
  }

  if (intent === 'delete_plan') {
    if (!id) return back('error', 'Missing plan.');
    const { status, body } = await apiFetch(cookies, `/platform/plans/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (status < 200 || status >= 300) return back('error', body.errors?.[0]?.message || 'Could not delete plan.');
    return back('notice', 'Plan deleted.');
  }

  if (intent === 'update_plan' && !id) return back('error', 'Missing plan.');

  const slug = String(form.get('slug') || '').trim();
  const features = String(form.get('features') || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const selectedFeatures = new Set(form.getAll('feature_flags[]').map(String));
  const featureFlags = Object.fromEntries(
    PLAN_FEATURES.map((feature) => [feature.key, selectedFeatures.has(feature.key)]),
  );

  const payload: Record<string, unknown> = {
    name: String(form.get('name') || '').trim(),
    description: String(form.get('description') || '').trim() || null,
    price: Number(String(form.get('price') || '0').trim() || 0),
    currency: 'BDT',
    billing_period: String(form.get('billing_period') || 'monthly'),
    max_products: optionalNumber(form.get('max_products')),
    max_tables: optionalNumber(form.get('max_tables')),
    max_staff: optionalNumber(form.get('max_staff')),
    max_images_per_product: optionalNumber(form.get('max_images_per_product')),
    features,
    feature_flags: featureFlags,
    is_active: form.get('is_active') === 'on' || form.get('is_active') === 'true' || form.get('is_active') === '1',
    sort_order: optionalNumber(form.get('sort_order')) ?? 0,
  };

  if (slug !== '') payload.slug = slug;

  const path = intent === 'create_plan' ? '/platform/plans' : `/platform/plans/${encodeURIComponent(id)}`;
  const { status, body } = await apiFetch(cookies, path, {
    method: intent === 'create_plan' ? 'POST' : 'PATCH',
    body: JSON.stringify(payload),
  });

  if (status < 200 || status >= 300) {
    return back('error', body.errors?.[0]?.message || 'Could not save plan.');
  }

  return back('notice', intent === 'create_plan' ? 'Plan created.' : 'Plan updated.');
};

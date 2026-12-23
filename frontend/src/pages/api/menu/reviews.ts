import type { APIRoute } from 'astro';
import { apiFetch, jsonResponse } from '../../../lib/api';
import type { ProductReview } from '../../../lib/types';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const GET: APIRoute = async ({ cookies, url }) => {
  const restaurant = url.searchParams.get('restaurant') ?? '';
  const product = url.searchParams.get('product') ?? '';
  if (!uuidPattern.test(restaurant) || !uuidPattern.test(product)) {
    return jsonResponse(
      { data: null, meta: null, errors: [{ code: 'validation_error', message: 'Invalid review request.' }] },
      422,
    );
  }

  const query = new URLSearchParams();
  const cursor = url.searchParams.get('cursor');
  const perPage = url.searchParams.get('per_page');
  if (cursor) query.set('cursor', cursor);
  if (perPage) query.set('per_page', perPage);
  const suffix = query.size > 0 ? `?${query.toString()}` : '';
  const { status, body } = await apiFetch<ProductReview[]>(
    cookies,
    `/restaurants/${encodeURIComponent(restaurant)}/menu-products/${encodeURIComponent(product)}/reviews${suffix}`,
  );

  return jsonResponse(body, status);
};

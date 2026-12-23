import type { APIRoute } from 'astro';
import { jsonResponse, publicApiFetch } from '../../../lib/api';

type ReviewPayload = {
  id: string;
  reviewer_name: string | null;
  rating: number;
  comment: string | null;
  created_at: string | null;
};

type ReviewMeta = {
  average: number | null;
  total: number;
  per_page: number;
  next_cursor: string | null;
  prev_cursor: string | null;
  has_more: boolean;
};

const slugPattern = /^[A-Za-z0-9-]+$/;
const productPattern = /^[A-Za-z0-9-]+$/;

function validationError(message: string, field: string, status = 422): Response {
  return jsonResponse(
    { data: null, meta: null, errors: [{ code: 'validation_error', message, field }] },
    status,
  );
}

function reviewsPath(slug: string, product: string): string {
  return `/public/restaurants/${encodeURIComponent(slug)}/menu-products/${encodeURIComponent(product)}/reviews`;
}

export const GET: APIRoute = async ({ url }) => {
  const slug = url.searchParams.get('slug') ?? '';
  const product = url.searchParams.get('product') ?? '';
  const cursor = url.searchParams.get('cursor');
  const perPage = url.searchParams.get('per_page');

  if (!slugPattern.test(slug) || !productPattern.test(product)) {
    return validationError('Invalid review request.', 'product');
  }

  const query = new URLSearchParams();
  if (cursor) query.set('cursor', cursor);
  if (perPage) query.set('per_page', perPage);
  const suffix = query.size > 0 ? `?${query.toString()}` : '';

  const { status, body } = await publicApiFetch<ReviewPayload[]>(
    `${reviewsPath(slug, product)}${suffix}`,
  );

  return jsonResponse(body, status);
};

export const POST: APIRoute = async ({ request }) => {
  let payload: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== 'object' || parsed === null) {
      return validationError('Invalid review request.', 'product', 400);
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return validationError('Invalid review request.', 'product', 400);
  }

  const slug = typeof payload.slug === 'string' ? payload.slug.trim() : '';
  const product = typeof payload.product === 'string' ? payload.product.trim() : '';
  if (!slugPattern.test(slug) || !productPattern.test(product)) {
    return validationError('Invalid review request.', 'product');
  }

  const rating = typeof payload.rating === 'number' ? payload.rating : Number(payload.rating);
  const reviewerName = typeof payload.reviewer_name === 'string' ? payload.reviewer_name.trim() : '';
  const comment = typeof payload.comment === 'string' ? payload.comment.trim() : '';

  const { status, body } = await publicApiFetch<ReviewPayload>(reviewsPath(slug, product), {
    method: 'POST',
    body: JSON.stringify({
      rating,
      reviewer_name: reviewerName === '' ? null : reviewerName,
      comment: comment === '' ? null : comment,
    }),
  });

  return jsonResponse(body, status);
};

export type { ReviewMeta, ReviewPayload };

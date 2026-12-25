import type { APIRoute } from 'astro';
import { cartRequestWithCookie, deleteCart, type CartData, type FulfillmentType } from '../../../lib/cart-api';
import { clearCartToken, getCartToken, setCartToken } from '../../../lib/cart-session';
import { jsonResponse, type ApiEnvelope } from '../../../lib/api';
import { isSecureRequest } from '../../../lib/security-headers';

type BootstrapRequest = {
  slug: string;
  fulfillment_type: FulfillmentType;
  table_code?: string;
};

function errorResponse(status: number, code: string, message: string) {
  return jsonResponse({
    data: null,
    meta: null,
    errors: [{ code, message }],
  }, status);
}

function sanitizeTokenFields(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitizeTokenFields);
  if (typeof value !== 'object' || value === null) return value;

  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => key !== 'token')
      .map(([key, item]) => [key, sanitizeTokenFields(item)]),
  );
}

function isValidRequest(value: unknown): value is BootstrapRequest {
  if (typeof value !== 'object' || value === null) return false;
  const body = value as Record<string, unknown>;

  if (
    typeof body.slug !== 'string'
    || !/^[A-Za-z0-9-]+$/.test(body.slug)
    || (body.fulfillment_type !== 'dine_in' && body.fulfillment_type !== 'takeaway')
  ) {
    return false;
  }

  if (body.fulfillment_type === 'dine_in') {
    return typeof body.table_code === 'string' && body.table_code.length > 0 && body.table_code.length <= 8;
  }

  return body.table_code === undefined;
}

function cartMismatch(body: ApiEnvelope<unknown>): boolean {
  return body.errors?.some((error) => error.code === 'cart_context_mismatch') ?? false;
}

export const POST: APIRoute = async ({ request, cookies }) => {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return errorResponse(400, 'invalid_request', 'A valid JSON request is required.');
  }

  if (!isValidRequest(input)) {
    return errorResponse(400, 'invalid_request', 'A valid restaurant and ordering context are required.');
  }

  const { slug, fulfillment_type: fulfillmentType, table_code: tableCode } = input;
  const payload = {
    fulfillment_type: fulfillmentType,
    ...(fulfillmentType === 'dine_in' ? { table_code: tableCode } : {}),
  };
  const path = `/public/restaurants/${encodeURIComponent(slug)}/cart`;
  const token = getCartToken(cookies);
  const secure = isSecureRequest(request);

  try {
    let response = await cartRequestWithCookie<CartData>(
      path,
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );

    if (response.status === 409 && cartMismatch(response.body)) {
      clearCartToken(cookies, secure);
      if (token) {
        const deleted = await deleteCart(slug, token);
        if (deleted.status !== 404 && (deleted.status < 200 || deleted.status >= 300)) {
          return errorResponse(502, 'cart_cleanup_failed', 'The previous cart could not be cleared. Please try again.');
        }
      }

      response = await cartRequestWithCookie<CartData>(
        path,
        { method: 'POST', body: JSON.stringify(payload) },
      );
    }

    if (response.status >= 200 && response.status < 300 && response.cartToken) {
      setCartToken(cookies, response.cartToken, secure);
    }

    return jsonResponse(sanitizeTokenFields(response.body), response.status);
  } catch {
    return errorResponse(502, 'upstream_unavailable', 'Could not prepare your cart. Please try again.');
  }
};

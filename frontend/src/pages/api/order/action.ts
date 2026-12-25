import type { APIRoute } from 'astro';
import { jsonResponse } from '../../../lib/api';
import { cartRequest, type CartData, type FulfillmentType } from '../../../lib/cart-api';
import { clearCartToken, getCartToken } from '../../../lib/cart-session';
import { isSecureRequest } from '../../../lib/security-headers';

type Stage = 'menu' | 'cart' | 'checkout';

type OrderingContext = {
  slug: string;
  fulfillmentType: FulfillmentType;
  tableCode?: string;
  pagePath: string;
};

type OrderData = {
  order_number: string;
  tracking_token: string;
};

function formString(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

function orderingContext(form: FormData): OrderingContext {
  const slug = formString(form, 'slug');
  if (!/^[A-Za-z0-9-]+$/.test(slug)) throw new Error('Invalid restaurant.');

  const fulfillmentType = formString(form, 'fulfillment_type');
  if (fulfillmentType === 'takeaway') {
    return {
      slug,
      fulfillmentType,
      pagePath: `/order/${encodeURIComponent(slug)}`,
    };
  }

  if (fulfillmentType === 'dine_in') {
    const tableCode = formString(form, 'table_code');
    if (!tableCode || tableCode.length > 8 || /[/\\\u0000-\u001f]/.test(tableCode)) {
      throw new Error('Invalid table.');
    }

    return {
      slug,
      fulfillmentType,
      tableCode,
      pagePath: `/t/${encodeURIComponent(tableCode)}`,
    };
  }

  throw new Error('Invalid ordering context.');
}

function parseStage(form: FormData): Stage {
  const stage = formString(form, 'stage');
  return stage === 'cart' || stage === 'checkout' ? stage : 'menu';
}

function stagePath(context: OrderingContext, stage: Stage): string {
  return stage === 'menu' ? context.pagePath : `${context.pagePath}/${stage}`;
}

function parseQuantity(form: FormData): number | null {
  const value = Number(formString(form, 'quantity'));
  if (!Number.isInteger(value) || value < 1 || value > 50) return null;
  return value;
}

function errorMessage(body: { errors?: Array<{ message: string }> | null }, fallback: string): string {
  return body.errors?.[0]?.message || fallback;
}

function redirectTo(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

function redirectWithError(pagePath: string, message: string): Response {
  return redirectTo(`${pagePath}?error=${encodeURIComponent(message)}`);
}

function cartItemPath(slug: string, itemId: string): string {
  return `/public/restaurants/${encodeURIComponent(slug)}/cart/items/${encodeURIComponent(itemId)}`;
}

export const POST: APIRoute = async ({ request, cookies }) => {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return redirectTo('/');
  }

  const intent = formString(form, 'intent');
  const secure = isSecureRequest(request);
  const wantsJson =
    (intent === 'add' || intent === 'update') &&
    (request.headers.get('accept') ?? '').includes('application/json');
  const jsonError = (message: string, status: number, code = 'validation_error'): Response =>
    jsonResponse({ data: null, meta: null, errors: [{ code, message }] }, status);

  let context: OrderingContext;
  try {
    context = orderingContext(form);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid ordering context.';
    return wantsJson ? jsonError(message, 422) : redirectWithError('/', message);
  }

  const stage = parseStage(form);
  const pagePath = stagePath(context, stage);

  const token = getCartToken(cookies);
  const ensureToken = (): Response | null => {
    if (token) return null;
    clearCartToken(cookies, secure);
    return wantsJson
      ? jsonError('Your cart was reset. Please try adding the item again.', 409, 'cart_required')
      : redirectTo(pagePath);
  };

  const handleCartFailure = (
    response: { status: number; body: { errors?: Array<{ message: string }> | null } },
    fallback: string,
  ): Response | null => {
    if (response.status === 409 || response.status === 404) {
      clearCartToken(cookies, secure);
      return redirectTo(context.pagePath);
    }
    if (response.status < 200 || response.status >= 300) {
      return redirectWithError(pagePath, errorMessage(response.body, fallback));
    }
    return null;
  };

  try {
    if (intent === 'add') {
      const missing = ensureToken();
      if (missing) return missing;
      const productId = formString(form, 'product_id');
      const variantId = formString(form, 'variant_id');
      const quantity = parseQuantity(form);
      if (!productId) {
        return wantsJson ? jsonError('Missing product.', 422) : redirectWithError(pagePath, 'Missing product.');
      }
      if (quantity === null) {
        const message = 'Quantity must be between 1 and 50.';
        return wantsJson ? jsonError(message, 422) : redirectWithError(pagePath, message);
      }

      const payload = { product_id: productId, quantity, ...(variantId ? { variant_id: variantId } : {}) };
      const response = await cartRequest<CartData>(
        `/public/restaurants/${encodeURIComponent(context.slug)}/cart/items`,
        { method: 'POST', body: JSON.stringify(payload) },
        token,
      );

      if (wantsJson) {
        if (response.status === 409 || response.status === 404) {
          clearCartToken(cookies, secure);
          return jsonResponse(response.body, response.status);
        }
        if (response.status < 200 || response.status >= 300) {
          return jsonResponse(response.body, response.status);
        }
        return jsonResponse({ data: response.body.data, meta: null, errors: null }, 200);
      }
      return handleCartFailure(response, 'Could not update your cart.') ?? redirectTo(pagePath);
    }

    if (intent === 'update') {
      const missing = ensureToken();
      if (missing) return missing;
      const itemId = formString(form, 'cart_item_id') || formString(form, 'product_id');
      const quantity = parseQuantity(form);
      if (!itemId) {
        return wantsJson ? jsonError('Missing cart item.', 422) : redirectWithError(pagePath, 'Missing cart item.');
      }
      if (quantity === null) {
        const message = 'Quantity must be between 1 and 50.';
        return wantsJson ? jsonError(message, 422) : redirectWithError(pagePath, message);
      }

      const response = await cartRequest<CartData>(
        cartItemPath(context.slug, itemId),
        { method: 'PATCH', body: JSON.stringify({ quantity }) },
        token,
      );
      if (wantsJson) {
        if (response.status === 409 || response.status === 404) {
          clearCartToken(cookies, secure);
          return jsonResponse(response.body, response.status);
        }
        if (response.status < 200 || response.status >= 300) {
          return jsonResponse(response.body, response.status);
        }
        return jsonResponse({ data: response.body.data, meta: null, errors: null }, 200);
      }
      return handleCartFailure(response, 'Could not update your cart.') ?? redirectTo(pagePath);
    }

    if (intent === 'remove') {
      const missing = ensureToken();
      if (missing) return missing;
      const itemId = formString(form, 'cart_item_id') || formString(form, 'product_id');
      if (!itemId) return redirectWithError(pagePath, 'Missing cart item.');

      const response = await cartRequest<CartData>(
        cartItemPath(context.slug, itemId),
        { method: 'DELETE' },
        token,
      );
      return handleCartFailure(response, 'Could not update your cart.') ?? redirectTo(pagePath);
    }

    if (intent === 'place') {
      const missing = ensureToken();
      if (missing) return missing;

      const payload = {
        customer_name: formString(form, 'customer_name') || null,
        customer_phone: formString(form, 'customer_phone') || null,
        note: formString(form, 'note') || null,
      };
      const response = await cartRequest<OrderData>(
        `/public/restaurants/${encodeURIComponent(context.slug)}/orders`,
        { method: 'POST', body: JSON.stringify(payload) },
        token,
      );

      const failure = handleCartFailure(response, 'Could not place your order.');
      if (failure) return failure;

      const order = response.body.data;
      if (!order?.order_number || !order.tracking_token) {
        return redirectWithError(pagePath, errorMessage(response.body, 'Could not place your order.'));
      }

      clearCartToken(cookies, secure);
      return redirectTo(`/orders/${encodeURIComponent(order.order_number)}?token=${encodeURIComponent(order.tracking_token)}`);
    }
  } catch {
    const message = intent === 'place'
      ? 'Could not place your order. Please try again.'
      : 'Could not update your cart. Please try again.';
    return wantsJson ? jsonError(message, 500, 'server_error') : redirectWithError(pagePath, message);
  }

  return redirectTo(pagePath);
};

import { publicApiFetch, publicApiFetchResponse, type ApiEnvelope } from './api';
import { CART_COOKIE } from './cart-session';

export type FulfillmentType = 'dine_in' | 'takeaway';

export type CartItem = {
  cart_item_id: string;
  product_id: string;
  variant_id: string | null;
  variant_name: string | null;
  name: string;
  quantity: number;
  unit_price: string;
  line_total: string;
};

export type CartData = {
  id: string;
  restaurant_id: string;
  fulfillment_type: FulfillmentType;
  table: { id: string; name: string; code: string } | null;
  items: CartItem[];
  subtotal: string;
  total: string;
  currency: string;
  expires_at: string | null;
};

export async function cartRequest<T>(
  path: string,
  init: RequestInit = {},
  token?: string | null,
): Promise<{ status: number; body: ApiEnvelope<T> }> {
  return publicApiFetch<T>(path, init, token);
}

export async function cartRequestWithCookie<T>(
  path: string,
  init: RequestInit = {},
  token?: string | null,
): Promise<{ status: number; body: ApiEnvelope<T>; cartToken: string | null }> {
  const response = await publicApiFetchResponse(path, init, token);
  const setCookie = response.headers.get('set-cookie') ?? '';
  const cookiePair = setCookie.split(';', 1)[0]?.trim() ?? '';
  const cookiePrefix = `${CART_COOKIE}=`;
  const cartToken = cookiePair.startsWith(cookiePrefix) ? cookiePair.slice(cookiePrefix.length) : null;

  const body = (await response.json().catch(() => ({
    data: null,
    meta: null,
    errors: [{ code: 'invalid_json', message: 'Invalid server response.' }],
  }))) as ApiEnvelope<T>;

  return { status: response.status, body, cartToken };
}

export async function deleteCart(
  slug: string,
  token: string,
): Promise<{ status: number; body: ApiEnvelope<null> }> {
  return cartRequest<null>(`/public/restaurants/${encodeURIComponent(slug)}/cart`, { method: 'DELETE' }, token);
}

import type { AstroCookies } from 'astro';
import { apiFetch } from './api';
import type {
  MeUser,
  Membership,
  PlatformNotificationsData,
  Restaurant,
  RestaurantNotificationsData,
} from './types';

type MeData = {
  user: MeUser;
  memberships: Membership[];
};

export async function loadSession(cookies: AstroCookies) {
  const { status, body } = await apiFetch<MeData>(cookies, '/auth/me');
  if (status !== 200 || !body.data) return null;
  const { user, memberships } = body.data;
  const active = memberships.filter((m) => m.status === 'active');
  return { user, memberships, active };
}

export async function isAuthenticated(cookies: AstroCookies): Promise<boolean> {
  if (!cookies.get('amarmenu_auth')?.value) return false;
  try {
    return (await loadSession(cookies)) !== null;
  } catch {
    return false;
  }
}

export function selectMembership(active: Membership[], requested: string | null): Membership | null {
  if (active.length === 0) return null;
  return active.find((m) => m.restaurant.id === requested) ?? active[0];
}

export async function loadPlatformSession(cookies: AstroCookies) {
  const session = await loadSession(cookies);
  if (!session) return { state: 'unauthenticated' as const };
  if (!session.user.is_super_admin) return { state: 'forbidden' as const, user: session.user };
  return { state: 'ok' as const, user: session.user };
}

export async function fetchPlatformNotifications(cookies: AstroCookies, limit = 20): Promise<PlatformNotificationsData> {
  try {
    const res = await apiFetch<PlatformNotificationsData>(cookies, `/platform/notifications?limit=${limit}`);
    if (res.status < 200 || res.status >= 300 || !res.body.data) {
      return { items: [], unread_count: 0 };
    }
    return {
      items: Array.isArray(res.body.data.items) ? res.body.data.items : [],
      unread_count: Number(res.body.data.unread_count ?? 0) || 0,
    };
  } catch {
    return { items: [], unread_count: 0 };
  }
}

export async function fetchRestaurantNotifications(
  cookies: AstroCookies,
  restaurantId: string,
): Promise<{ data: RestaurantNotificationsData; error: string | null }> {
  try {
    const res = await apiFetch<RestaurantNotificationsData>(
      cookies,
      `/restaurants/${encodeURIComponent(restaurantId)}/notifications`,
    );
    if (res.status < 200 || res.status >= 300 || !res.body.data) {
      return {
        data: { items: [], unread_count: 0 },
        error: res.body.errors?.[0]?.message || 'Could not load notifications.',
      };
    }

    return {
      data: {
        items: Array.isArray(res.body.data.items) ? res.body.data.items : [],
        unread_count: Number(res.body.data.unread_count ?? 0) || 0,
      },
      error: null,
    };
  } catch {
    return {
      data: { items: [], unread_count: 0 },
      error: 'Could not load notifications.',
    };
  }
}

export async function fetchPlacedOrderCount(
  cookies: AstroCookies,
  restaurantId: string,
): Promise<number> {
  try {
    const res = await apiFetch<{ placed_count?: number }>(
      cookies,
      `/restaurants/${encodeURIComponent(restaurantId)}/orders/summary`,
    );
    if (res.status < 200 || res.status >= 300 || !res.body.data) return 0;
    return Number(res.body.data.placed_count ?? 0) || 0;
  } catch {
    return 0;
  }
}

export async function fetchAllRestaurants(cookies: AstroCookies) {
  const first = await apiFetch<Restaurant[]>(cookies, '/restaurants?page=1');
  if (first.status < 200 || first.status >= 300 || !Array.isArray(first.body.data)) {
    return {
      status: first.status,
      restaurants: [] as Restaurant[],
      error: first.body.errors?.[0]?.message || 'Could not load restaurants.',
    };
  }
  const total = Number(first.body.meta?.total ?? first.body.data.length) || first.body.data.length;
  const perPage = Number(first.body.meta?.per_page ?? 20) || 20;
  const trueTotalPages = Math.max(1, Math.ceil(total / perPage));
  const all = [...first.body.data];
  for (let page = 2; page <= trueTotalPages; page += 1) {
    const res = await apiFetch<Restaurant[]>(cookies, `/restaurants?page=${page}`);
    if (res.status >= 200 && res.status < 300 && Array.isArray(res.body.data)) all.push(...res.body.data);
  }
  return { status: 200, restaurants: all, error: null as string | null };
}

import { n as clearAuthToken, t as apiFetch } from "./api_DrMzr9fs.mjs";
// src/lib/dashboard.ts
async function loadSession(cookies, secure = false) {
	const { status, body } = await apiFetch(cookies, "/auth/me");
	if (status === 401) {
		clearAuthToken(cookies, secure);
		return null;
	}
	if (status !== 200 || !body.data) return null;
	const { user, memberships } = body.data;
	return {
		user,
		memberships,
		active: memberships.filter((m) => m.status === "active")
	};
}
async function isAuthenticated(cookies, secure = false) {
	if (!cookies.get("amarmenu_auth")?.value) return false;
	try {
		return await loadSession(cookies, secure) !== null;
	} catch {
		return false;
	}
}
function selectMembership(active, requested) {
	if (active.length === 0) return null;
	return active.find((m) => m.restaurant.id === requested) ?? active[0];
}
async function loadPlatformSession(cookies, secure = false) {
	const session = await loadSession(cookies, secure);
	if (!session) return { state: "unauthenticated" };
	if (!session.user.is_super_admin) return {
		state: "forbidden",
		user: session.user
	};
	return {
		state: "ok",
		user: session.user
	};
}
async function fetchPlatformNotifications(cookies, limit = 20) {
	try {
		const res = await apiFetch(cookies, `/platform/notifications?limit=${limit}`);
		if (res.status < 200 || res.status >= 300 || !res.body.data) return {
			items: [],
			unread_count: 0
		};
		return {
			items: Array.isArray(res.body.data.items) ? res.body.data.items : [],
			unread_count: Number(res.body.data.unread_count ?? 0) || 0
		};
	} catch {
		return {
			items: [],
			unread_count: 0
		};
	}
}
async function fetchRestaurantNotifications(cookies, restaurantId) {
	try {
		const res = await apiFetch(cookies, `/restaurants/${encodeURIComponent(restaurantId)}/notifications`);
		if (res.status < 200 || res.status >= 300 || !res.body.data) return {
			data: {
				items: [],
				unread_count: 0
			},
			error: res.body.errors?.[0]?.message || "Could not load notifications."
		};
		return {
			data: {
				items: Array.isArray(res.body.data.items) ? res.body.data.items : [],
				unread_count: Number(res.body.data.unread_count ?? 0) || 0
			},
			error: null
		};
	} catch {
		return {
			data: {
				items: [],
				unread_count: 0
			},
			error: "Could not load notifications."
		};
	}
}
async function fetchPlacedOrderCount(cookies, restaurantId) {
	try {
		const res = await apiFetch(cookies, `/restaurants/${encodeURIComponent(restaurantId)}/orders/summary`);
		if (res.status < 200 || res.status >= 300 || !res.body.data) return 0;
		return Number(res.body.data.placed_count ?? 0) || 0;
	} catch {
		return 0;
	}
}
export { loadPlatformSession as a, isAuthenticated as i, fetchPlatformNotifications as n, loadSession as o, fetchRestaurantNotifications as r, selectMembership as s, fetchPlacedOrderCount as t };

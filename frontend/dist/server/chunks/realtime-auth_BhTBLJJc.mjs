// src/lib/realtime-auth.ts
function realtimeAuthResponse(data, status = 200) {
	return new Response(JSON.stringify(data), {
		status,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-store",
			"Referrer-Policy": "no-referrer",
			"X-Content-Type-Options": "nosniff"
		}
	});
}
function isPusherSocketId(value) {
	return typeof value === "string" && /^\d{1,20}\.\d{1,20}$/.test(value);
}
function isStaffPrivateChannel(value) {
	return typeof value === "string" && /^private-restaurants\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(orders|kitchen|serving|bills|tables|reports)$/i.test(value);
}
export { isStaffPrivateChannel as n, realtimeAuthResponse as r, isPusherSocketId as t };

import { AsyncLocalStorage } from "node:async_hooks";
// src/lib/request-context.ts
var storage = new AsyncLocalStorage();
function normalizeClientIp(value) {
	if (typeof value !== "string") return null;
	const first = value.split(",")[0]?.trim() ?? "";
	if (first === "" || first.length > 45) return null;
	if (!/^[0-9a-fA-F:.]+$/.test(first)) return null;
	if (first.includes(":") && !/^[0-9a-fA-F:]+$/.test(first)) return null;
	return first;
}
function runWithClientIp(clientIp, callback) {
	return storage.run({ clientIp }, callback);
}
function getClientIp() {
	return storage.getStore()?.clientIp ?? null;
}
function clientIpFromHeaders(headers) {
	return normalizeClientIp(headers.get("x-forwarded-for")) ?? normalizeClientIp(headers.get("x-real-ip"));
}
export { getClientIp as n, runWithClientIp as r, clientIpFromHeaders as t };

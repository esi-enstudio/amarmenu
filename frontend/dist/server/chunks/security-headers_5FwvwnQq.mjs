// src/lib/security-headers.ts
var sensitiveResponseHeaders = {
	"Cache-Control": "no-store",
	"Referrer-Policy": "no-referrer",
	"X-Content-Type-Options": "nosniff"
};
function isSecureRequest(request) {
	return new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
}
var globalSecurityHeaders = {
	"Content-Security-Policy": [
		"default-src 'self'",
		`script-src 'self' 'sha256-wqMo5frcieicgscC1g2+HhBaKdjqClBAAIha8V440NU='`,
		"style-src 'self' 'unsafe-inline'",
		"img-src 'self' data: blob:",
		"font-src 'self' data:",
		"connect-src 'self'",
		"object-src 'none'",
		"base-uri 'self'",
		"form-action 'self'",
		"frame-ancestors 'none'"
	].join("; "),
	"X-Frame-Options": "DENY",
	"X-Content-Type-Options": "nosniff",
	"Referrer-Policy": "strict-origin-when-cross-origin",
	"Permissions-Policy": "camera=(), geolocation=(), microphone=()"
};
function applyGlobalSecurityHeaders(headers, secure = false) {
	for (const [name, value] of Object.entries(globalSecurityHeaders)) if (!headers.has(name)) headers.set(name, value);
	if (secure && !headers.has("Strict-Transport-Security")) headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
}
function applySensitiveResponseHeaders(headers) {
	for (const [name, value] of Object.entries(sensitiveResponseHeaders)) headers.set(name, value);
}
export { applySensitiveResponseHeaders as n, isSecureRequest as r, applyGlobalSecurityHeaders as t };

import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { i as publicApiFetch } from "./api_DrMzr9fs.mjs";
import { r as workflowPublicOrderSnapshot } from "./order-workflow-data_Be4ZSWsg.mjs";
import { n as applySensitiveResponseHeaders } from "./security-headers_5FwvwnQq.mjs";
// src/pages/api/orders/tracking.ts
var tracking_exports = /* @__PURE__ */ __exportAll({ GET: () => GET });
var orderNumberPattern = /^[A-Za-z0-9-]{1,64}$/;
var trackingTokenPattern = /^[A-Za-z0-9]{64}$/;
function jsonNoStore(data, status = 200) {
	const response = new Response(JSON.stringify(data), {
		status,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-store"
		}
	});
	applySensitiveResponseHeaders(response.headers);
	return response;
}
var GET = async ({ url }) => {
	const orderNumber = url.searchParams.get("number")?.trim() ?? "";
	const token = url.searchParams.get("token") ?? "";
	if (!orderNumberPattern.test(orderNumber) || !trackingTokenPattern.test(token)) return jsonNoStore({ message: "A valid order tracking link is required." }, 400);
	try {
		const { status, body } = await publicApiFetch(`/public/orders/${encodeURIComponent(orderNumber)}?token=${encodeURIComponent(token)}`);
		if (status < 200 || status >= 300 || !body.data) return jsonNoStore({ message: "Could not refresh order tracking." }, status >= 400 ? status : 502);
		return jsonNoStore({ snapshot: workflowPublicOrderSnapshot(body.data) });
	} catch {
		return jsonNoStore({ message: "Could not refresh order tracking." }, 502);
	}
};
// \0virtual:astro:page:src/pages/api/orders/tracking@_@ts
var page = () => tracking_exports;
export { page };

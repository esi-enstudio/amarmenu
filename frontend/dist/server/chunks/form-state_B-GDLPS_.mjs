// src/lib/form-state.ts
var SESSION_KEY_PREFIX = "amarmenu_form_state:";
var MAX_AGE_SECONDS = 300;
function normalizeValues(values) {
	const normalized = {};
	for (const [key, value] of Object.entries(values)) if (typeof value === "string") normalized[key] = value;
	else if (typeof value === "number" || typeof value === "boolean") normalized[key] = String(value);
	return normalized;
}
function stashFormState(session, form, values) {
	if (!session) throw new Error("Astro sessions are required to preserve form values.");
	const payload = { values: normalizeValues(values) };
	session.set(`${SESSION_KEY_PREFIX}${form}`, payload, { ttl: MAX_AGE_SECONDS });
}
async function consumeFormState(session, form) {
	if (!session) throw new Error("Astro sessions are required to restore form values.");
	const key = `${SESSION_KEY_PREFIX}${form}`;
	const stored = await session.get(key);
	if (!stored) return {};
	session.delete(key);
	if (!stored.values || typeof stored.values !== "object") return {};
	return normalizeValues(stored.values);
}
export { stashFormState as n, consumeFormState as t };

import { t as __exportAll } from "./rolldown-runtime_DDiSkeHB.mjs";
import { C as renderComponent, M as maybeRenderHead, j as renderTemplate } from "./sequence_BJk_S_TY.mjs";
import { t as createAstro } from "./compiler_bwkk_x3r.mjs";
import { i as createComponent, n as $$Layout, t as $$BrandMark } from "./BrandMark_D3I01R5A.mjs";
import { t as $$OrderingPage } from "./OrderingPage_D_Mwz9hu.mjs";
import { i as publicApiFetch } from "./api_BAf34-OY.mjs";
// src/pages/t/[code].astro
var _code__exports = /* @__PURE__ */ __exportAll({
	default: () => $$Code,
	file: () => $$file,
	url: () => $$url
});
createAstro("https://astro.build");
var $$Code = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$Code;
	const code = Astro.params.code ?? "";
	const { status, body } = await publicApiFetch(`/public/tables/${encodeURIComponent(code)}`);
	const data = status === 200 ? body.data : null;
	const error = Astro.url.searchParams.get("error") ?? void 0;
	if (!data) Astro.response.status = 404;
	return renderTemplate`${data ? renderTemplate`${renderComponent($$result, "OrderingPage", $$OrderingPage, {
		"slug": data.restaurant.slug,
		"fulfillmentType": "dine_in",
		"tableCode": data.table.code,
		"tableName": data.table.name,
		"error": error
	})}` : renderTemplate`${renderComponent($$result, "Layout", $$Layout, { "title": "Table unavailable · AmarMenu" }, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<header class="border-b border-hairline bg-canvas"> <div class="mx-auto flex h-14 max-w-[1100px] items-center px-6"> <a href="/" class="flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> ${renderComponent($$result, "BrandMark", $$BrandMark, {})}
AmarMenu
</a> </div> </header> <main class="mx-auto max-w-2xl px-6 py-16"> <h1 class="heading-lg text-ink">Table unavailable</h1> <p class="mt-3 text-sm text-body">Please scan a valid table QR code or try again later.</p> </main> ` })}`}`;
}, "/src/pages/t/[code].astro", void 0);
var $$file = "/home/neelemil/projects/amarmenu/frontend/src/pages/t/[code].astro";
var $$url = "/t/[code]";
// \0virtual:astro:page:src/pages/t/[code]@_@astro
var page = () => _code__exports;
export { page };

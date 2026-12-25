import { E as renderComponent, F as maybeRenderHead, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { a as $$ThemeToggle, i as translate, n as getLocale, o as $$BrandMark, r as localeCookieName, s as $$Layout, t as $$LanguageToggle } from "./LanguageToggle_DXUu5HFY.mjs";
import { t as $$OrderingPage } from "./OrderingPage_Bhgb3iBs.mjs";
import { i as publicApiFetch } from "./api_DrMzr9fs.mjs";
// src/components/TableOrdering.astro
createAstro("https://astro.build");
var $$TableOrdering = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$TableOrdering;
	const { code, view = "menu" } = Astro.props;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const { status, body } = await publicApiFetch(`/public/tables/${encodeURIComponent(code)}`);
	const data = status === 200 ? body.data : null;
	const error = Astro.url.searchParams.get("error") ?? void 0;
	if (!data) Astro.response.status = 404;
	return renderTemplate`${data ? renderTemplate`${renderComponent($$result, "OrderingPage", $$OrderingPage, {
		"slug": data.restaurant.slug,
		"fulfillmentType": "dine_in",
		"tableCode": data.table.code,
		"tableName": data.table.name,
		"view": view,
		"error": error
	})}` : renderTemplate`${renderComponent($$result, "Layout", $$Layout, {
		"title": `${t("Table unavailable")} · AmarMenu`,
		"locale": locale
	}, { "default": ($$result) => renderTemplate` ${maybeRenderHead($$result)}<header class="border-b border-hairline bg-canvas"> <div class="mx-auto flex h-14 max-w-[1100px] items-center justify-between gap-4 px-6"> <a href="/" class="flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> ${renderComponent($$result, "BrandMark", $$BrandMark, {})}
AmarMenu
</a> ${renderComponent($$result, "LanguageToggle", $$LanguageToggle, {})} ${renderComponent($$result, "ThemeToggle", $$ThemeToggle, { "locale": locale })} </div> </header> <main class="mx-auto max-w-2xl px-6 py-16"> <h1 class="heading-lg text-ink">${t("Table unavailable")}</h1> <p class="mt-3 text-sm text-body">${t("Please scan a valid table QR code or try again later.")}</p> </main> ` })}`}`;
}, "/src/components/TableOrdering.astro", void 0);
export { $$TableOrdering as t };

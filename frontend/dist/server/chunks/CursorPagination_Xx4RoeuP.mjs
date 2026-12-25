import { F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
// src/lib/pagination.ts
function parseCursorMeta(meta, fallbackPerPage = 20) {
	const raw = meta ?? {};
	const perPage = Number(raw.per_page ?? fallbackPerPage) || fallbackPerPage;
	const nextCursor = typeof raw.next_cursor === "string" && raw.next_cursor ? raw.next_cursor : null;
	return {
		per_page: perPage,
		next_cursor: nextCursor,
		prev_cursor: typeof raw.prev_cursor === "string" && raw.prev_cursor ? raw.prev_cursor : null,
		has_more: nextCursor !== null
	};
}
function cursorHref(baseUrl, params, cursor, cursorKey = "cursor") {
	const search = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
	search.set(cursorKey, cursor);
	return `${baseUrl}?${search.toString()}`;
}
// src/components/CursorPagination.astro
createAstro("https://astro.build");
var $$CursorPagination = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$CursorPagination;
	const { baseUrl, params = {}, nextCursor, prevCursor, perPage, itemCount, ariaLabel, cursorKey = "cursor" } = Astro.props;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const prevHref = prevCursor ? cursorHref(baseUrl, params, prevCursor, cursorKey) : null;
	const nextHref = nextCursor ? cursorHref(baseUrl, params, nextCursor, cursorKey) : null;
	return renderTemplate`${(prevHref || nextHref) && renderTemplate`${maybeRenderHead($$result)}<nav${addAttribute(t(ariaLabel), "aria-label")} class="mt-4 flex flex-wrap items-center justify-between gap-3"> <p class="font-mono text-xs text-mute">${itemCount} ${t("shown")} / ${perPage} ${t("per page")}</p> <div class="flex items-center gap-2"> ${prevHref ? renderTemplate`<a${addAttribute(prevHref, "href")} rel="prev" class="inline-flex h-8 items-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft"> ${t("Previous")} </a>` : renderTemplate`<span class="inline-flex h-8 items-center rounded-sm border border-hairline bg-canvas px-3 text-sm text-mute">${t("Previous")}</span>`} ${nextHref ? renderTemplate`<a${addAttribute(nextHref, "href")} rel="next" class="inline-flex h-8 items-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft"> ${t("Next")} </a>` : renderTemplate`<span class="inline-flex h-8 items-center rounded-sm border border-hairline bg-canvas px-3 text-sm text-mute">${t("Next")}</span>`} </div> </nav>`}`;
}, "/src/components/CursorPagination.astro", void 0);
export { parseCursorMeta as n, $$CursorPagination as t };

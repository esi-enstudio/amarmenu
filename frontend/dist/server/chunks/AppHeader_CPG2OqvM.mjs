import { C as renderComponent, M as maybeRenderHead, O as renderSlot, j as renderTemplate } from "./sequence_BJk_S_TY.mjs";
import "./compiler_bwkk_x3r.mjs";
import { i as createComponent, t as $$BrandMark } from "./BrandMark_D3I01R5A.mjs";
// src/components/AppHeader.astro
var $$AppHeader = createComponent(($$result, $$props, $$slots) => {
	return renderTemplate`${maybeRenderHead($$result)}<header class="border-b border-hairline bg-canvas"> <div class="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-4 px-6"> <a href="/" class="flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> ${renderComponent($$result, "BrandMark", $$BrandMark, {})}
AmarMenu
</a> <div class="flex items-center gap-1 text-sm"> <a href="/dashboard" class="rounded-full px-3 py-1.5 text-body transition-colors hover:bg-hairline-soft hover:text-ink">
Dashboard
</a> ${renderSlot($$result, $$slots["default"])} </div> </div> </header>`;
}, "/src/components/AppHeader.astro", void 0);
export { $$AppHeader as t };

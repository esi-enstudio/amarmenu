import { C as renderComponent, M as maybeRenderHead, j as renderTemplate } from "./sequence_BJk_S_TY.mjs";
import "./compiler_bwkk_x3r.mjs";
import { i as createComponent, t as $$BrandMark } from "./BrandMark_D3I01R5A.mjs";
// src/components/SiteNav.astro
var $$SiteNav = createComponent(($$result, $$props, $$slots) => {
	return renderTemplate`${maybeRenderHead($$result)}<header class="sticky top-0 z-20 border-b border-hairline bg-canvas/85 backdrop-blur"> <nav class="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-4 px-6"> <div class="flex items-center gap-6"> <a href="/" class="flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> ${renderComponent($$result, "BrandMark", $$BrandMark, {})}
AmarMenu
</a> <div class="hidden items-center gap-1 md:flex"> <a href="/features" class="rounded-full px-3 py-1.5 text-sm text-body transition-colors hover:bg-hairline-soft hover:text-ink">
Features
</a> <a href="/how-it-works" class="rounded-full px-3 py-1.5 text-sm text-body transition-colors hover:bg-hairline-soft hover:text-ink">
How it works
</a> <a href="/public-menu" class="rounded-full px-3 py-1.5 text-sm text-body transition-colors hover:bg-hairline-soft hover:text-ink">
Public menu
</a> </div> </div> <div class="flex items-center gap-2"> <a href="/login" class="flex h-8 items-center rounded-sm border border-hairline bg-elevated px-3 text-sm font-medium text-ink transition-colors hover:bg-hairline-soft">
Log In
</a> <a href="/register" class="flex h-8 items-center rounded-sm bg-primary px-3 text-sm font-medium text-on-primary transition-colors hover:bg-[#2b2b2b]">
Sign Up
</a> </div> </nav> </header>`;
}, "/src/components/SiteNav.astro", void 0);
export { $$SiteNav as t };

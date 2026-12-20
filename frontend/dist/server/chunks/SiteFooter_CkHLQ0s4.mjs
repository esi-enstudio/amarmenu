import { C as renderComponent, M as maybeRenderHead, j as renderTemplate } from "./sequence_BJk_S_TY.mjs";
import "./compiler_bwkk_x3r.mjs";
import { i as createComponent, t as $$BrandMark } from "./BrandMark_D3I01R5A.mjs";
// src/components/SiteFooter.astro
var $$SiteFooter = createComponent(($$result, $$props, $$slots) => {
	const year = (/* @__PURE__ */ new Date()).getFullYear();
	return renderTemplate`${maybeRenderHead($$result)}<footer class="border-t border-hairline bg-canvas"> <div class="mx-auto max-w-[1200px] px-6 py-16"> <div class="grid gap-10 md:grid-cols-3"> <div> <a href="/" class="flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> ${renderComponent($$result, "BrandMark", $$BrandMark, {})}
AmarMenu
</a> <p class="mt-3 max-w-xs text-sm text-body">
Multi-restaurant QR menu and ordering for Bangladesh. Manage your menu and share it with one link.
</p> </div> <div> <p class="eyebrow text-mute">Product</p> <ul class="mt-4 space-y-2 text-sm text-body"> <li><a class="transition-colors hover:text-ink" href="/features">Features</a></li> <li><a class="transition-colors hover:text-ink" href="/how-it-works">How it works</a></li> <li><a class="transition-colors hover:text-ink" href="/dashboard">Dashboard</a></li> </ul> </div> <div> <p class="eyebrow text-mute">Restaurants</p> <ul class="mt-4 space-y-2 text-sm text-body"> <li><a class="transition-colors hover:text-ink" href="/register">Register restaurant</a></li> <li><a class="transition-colors hover:text-ink" href="/login">Login</a></li> <li><a class="transition-colors hover:text-ink" href="/public-menu">Public menu</a></li> </ul> </div> </div> <div class="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-6 text-xs text-mute"> <p>© ${year} AmarMenu. Built for restaurants in Bangladesh.</p> <p class="font-mono">BDT · Browse-only menu (ordering comes next)</p> </div> </div> </footer>`;
}, "/src/components/SiteFooter.astro", void 0);
export { $$SiteFooter as t };

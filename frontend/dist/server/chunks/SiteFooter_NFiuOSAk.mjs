import { D as Fragment, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { a as $$ThemeToggle, i as translate, n as getLocale, o as $$BrandMark, r as localeCookieName, t as $$LanguageToggle } from "./LanguageToggle_DXUu5HFY.mjs";
import { r as isSecureRequest } from "./security-headers_5FwvwnQq.mjs";
import { i as isAuthenticated } from "./dashboard_D7KR1hzr.mjs";
// src/components/SiteNav.astro
createAstro("https://astro.build");
var $$SiteNav = createComponent(async ($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$SiteNav;
	const { authenticated: authenticatedProp } = Astro.props;
	const authenticated = authenticatedProp ?? await isAuthenticated(Astro.cookies, isSecureRequest(Astro.request));
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const currentPath = Astro.url.pathname.replace(/\/+$/, "") || "/";
	const navigationLinks = [
		{
			href: "/",
			label: "Home"
		},
		{
			href: "/features",
			label: "Features"
		},
		{
			href: "/pricing",
			label: "Pricing"
		},
		{
			href: "/how-it-works",
			label: "How it works"
		},
		{
			href: "/reviews",
			label: "Reviews"
		},
		{
			href: "/faq",
			label: "FAQ"
		},
		{
			href: "/contact",
			label: "Contact"
		},
		{
			href: "/public-menu",
			label: "Demo menu"
		}
	];
	return renderTemplate`${maybeRenderHead($$result)}<header class="sticky top-0 z-20 border-b border-hairline bg-canvas/85 backdrop-blur"> <nav${addAttribute(translate(locale, "Primary navigation"), "aria-label")} class="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-4 px-6"> <div class="flex items-center gap-6"> <a href="/" class="flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> ${renderComponent($$result, "BrandMark", $$BrandMark, {})}
AmarMenu
</a> <div class="hidden items-center gap-1 lg:flex"> ${navigationLinks.map((link) => {
		const isCurrent = currentPath === link.href;
		return renderTemplate`<a${addAttribute(link.href, "href")}${addAttribute(isCurrent ? "page" : void 0, "aria-current")}${addAttribute(["rounded-full px-3 py-1.5 text-sm transition-colors", isCurrent ? "bg-hairline-soft font-medium text-ink" : "text-body hover:bg-hairline-soft hover:text-ink"], "class:list")}> ${translate(locale, link.label)} </a>`;
	})} </div> </div> <div class="flex items-center gap-2"> ${renderComponent($$result, "LanguageToggle", $$LanguageToggle, {})} ${renderComponent($$result, "ThemeToggle", $$ThemeToggle, { "locale": locale })} ${authenticated ? renderTemplate`<a href="/dashboard"${addAttribute(currentPath.startsWith("/dashboard") ? "page" : void 0, "aria-current")} class="flex h-8 items-center rounded-sm bg-primary px-3 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"> ${translate(locale, "Dashboard")} </a>` : renderTemplate`${renderComponent($$result, "Fragment", Fragment, {}, { "default": ($$result) => renderTemplate` <a href="/login"${addAttribute(currentPath === "/login" ? "page" : void 0, "aria-current")}${addAttribute(["flex h-8 items-center rounded-sm px-3 text-sm font-medium transition-colors", currentPath === "/login" ? "bg-primary text-on-primary hover:bg-primary-hover" : "border border-hairline bg-elevated text-ink hover:bg-hairline-soft"], "class:list")}> ${translate(locale, "Log In")} </a> <a href="/register"${addAttribute(currentPath === "/register" ? "page" : void 0, "aria-current")}${addAttribute(["flex h-8 items-center rounded-sm px-3 text-sm font-medium transition-colors", currentPath === "/register" ? "bg-primary text-on-primary ring-2 ring-link-soft hover:bg-primary-hover" : currentPath === "/login" ? "border border-hairline bg-elevated text-ink hover:bg-hairline-soft" : "bg-primary text-on-primary hover:bg-primary-hover"], "class:list")}> ${translate(locale, "Sign Up")} </a> ` })}`} </div> </nav> <nav${addAttribute(translate(locale, "Main navigation"), "aria-label")} class="flex gap-1 overflow-x-auto border-t border-hairline px-4 py-2 lg:hidden"> ${navigationLinks.map((link) => {
		const isCurrent = currentPath === link.href;
		return renderTemplate`<a${addAttribute(link.href, "href")}${addAttribute(isCurrent ? "page" : void 0, "aria-current")}${addAttribute(["shrink-0 rounded-full px-3 py-1.5 text-xs transition-colors", isCurrent ? "bg-primary font-medium text-on-primary" : "text-body hover:bg-hairline-soft hover:text-ink"], "class:list")}> ${translate(locale, link.label)} </a>`;
	})} </nav> </header>`;
}, "/src/components/SiteNav.astro", void 0);
// src/components/SiteFooter.astro
createAstro("https://astro.build");
var $$SiteFooter = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$SiteFooter;
	const year = (/* @__PURE__ */ new Date()).getFullYear();
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	return renderTemplate`${maybeRenderHead($$result)}<footer class="border-t border-hairline bg-canvas"> <div class="mx-auto max-w-[1200px] px-6 py-16"> <div class="grid gap-10 sm:grid-cols-2 lg:grid-cols-4"> <div> <a href="/" class="flex items-center gap-2 text-sm font-semibold tracking-[-0.28px] text-ink"> ${renderComponent($$result, "BrandMark", $$BrandMark, {})}
AmarMenu
</a> <p class="mt-3 max-w-xs text-sm text-body"> ${t("A restaurant-first QR menu and ordering platform, built for Bangladesh.")} </p> </div> <div> <p class="eyebrow text-mute">${t("Product")}</p> <ul class="mt-4 space-y-2 text-sm text-body"> <li><a class="transition-colors hover:text-ink" href="/features">${t("Features")}</a></li> <li><a class="transition-colors hover:text-ink" href="/pricing">${t("Pricing")}</a></li> <li><a class="transition-colors hover:text-ink" href="/how-it-works">${t("How it works")}</a></li> </ul> </div> <div> <p class="eyebrow text-mute">${t("Learn & support")}</p> <ul class="mt-4 space-y-2 text-sm text-body"> <li><a class="transition-colors hover:text-ink" href="/reviews">${t("Reviews")}</a></li> <li><a class="transition-colors hover:text-ink" href="/faq">${t("FAQ")}</a></li> <li><a class="transition-colors hover:text-ink" href="/contact">${t("Contact")}</a></li> </ul> </div> <div> <p class="eyebrow text-mute">${t("Get started")}</p> <ul class="mt-4 space-y-2 text-sm text-body"> <li><a class="transition-colors hover:text-ink" href="/register">${t("Register restaurant")}</a></li> <li><a class="transition-colors hover:text-ink" href="/login">${t("Log in")}</a></li> <li><a class="transition-colors hover:text-ink" href="/public-menu">${t("Demo menu")}</a></li> <li><a class="transition-colors hover:text-ink" href="/dashboard">${t("Dashboard")}</a></li> </ul> </div> </div> <div class="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-6 text-xs text-mute"> <p>© ${year} AmarMenu. ${t("Built for restaurants in Bangladesh.")}</p> <p>${t("A product of Tasneem Creations.")}</p> </div> </div> </footer>`;
}, "/src/components/SiteFooter.astro", void 0);
export { $$SiteNav as n, $$SiteFooter as t };

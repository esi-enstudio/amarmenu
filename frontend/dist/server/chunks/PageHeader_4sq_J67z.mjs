import { F as maybeRenderHead, L as addAttribute, P as renderTemplate, j as renderSlot } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
// src/components/NavIcon.astro
createAstro("https://astro.build");
var $$NavIcon = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$NavIcon;
	const { name, class: className = "h-4 w-4" } = Astro.props;
	const paths = {
		overview: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
		orders: "M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM8 8h8M8 12h8M8 16h5",
		products: "M4 7h16M4 7l2-4h12l2 4M6 7v13h12V7M9 11v5",
		categories: "M3 6h7l2 2h9v11H3zM3 6V4h7l2 2",
		tables: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6zM16 7h2M7 16h1",
		reports: "M4 20V10M10 20V4M16 20v-7M22 20H2",
		staff: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
		settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z",
		subscription: "M3 6h18v12H3zM3 10h18M7 15h4",
		restaurants: "M3 9l1-5h16l1 5M4 9v11h16V9M9 20v-6h6v6M3 9h18",
		plans: "M12 2l9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 17l9 5 9-5",
		payments: "M2 6h20v12H2zM2 10h20M6 15h4",
		users: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
		audit: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
		platform: "M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-4zM9 12l2 2 4-4"
	};
	const d = paths[name] ?? paths.overview;
	return renderTemplate`${maybeRenderHead($$result)}<svg viewBox="0 0 24 24" aria-hidden="true"${addAttribute(className, "class")} fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"> <path${addAttribute(d, "d")}></path> </svg>`;
}, "/src/components/NavIcon.astro", void 0);
// src/components/PageHeader.astro
createAstro("https://astro.build");
var $$PageHeader = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$PageHeader;
	const { eyebrow, title, description } = Astro.props;
	return renderTemplate`${maybeRenderHead($$result)}<div class="flex flex-wrap items-end justify-between gap-4"> <div class="min-w-0"> <p class="eyebrow text-mute">${eyebrow}</p> <h1 class="heading-lg mt-2 text-ink">${title}</h1> ${description && renderTemplate`<p class="mt-2 text-sm text-body">${description}</p>`} </div> <div class="flex flex-wrap items-center gap-2"> ${renderSlot($$result, $$slots["default"])} </div> </div>`;
}, "/src/components/PageHeader.astro", void 0);
export { $$NavIcon as n, $$PageHeader as t };

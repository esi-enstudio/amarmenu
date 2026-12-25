import { t as __exportAll } from "./chunks/rolldown-runtime_DDiSkeHB.mjs";
import { $ as normalizeThePath, A as SlotString, B as isRenderInstruction, Ct as CacheNotEnabled, Ft as MiddlewareNoDataOrNextCalled, G as getDefaultStatusCode, Gt as ResponseSentError, H as createManifestMemo, Ht as PrerenderClientAddressNotAvailable, It as MiddlewareNotAResponse, J as isRoute3xx, Jt as StaticClientAddressNotAvailable, K as isFallbackRouteMatch, Kt as SessionStorageInitError, M as renderSlotToString, N as isRenderTemplateResult, Nt as LocalsNotAnObject, O as chunkToString, Ot as ForbiddenRewrite, Pt as LocalsReassigned, Q as normalizeTheLocale, St as AstroResponseHeadersReassigned, T as renderJSX, U as getCustom404Route, V as createAsyncManifestMemo, Vt as NoManifestAvailable, W as getCustom500Route, Wt as ReservedSlotName, X as isRoute500, Y as isRoute404, Z as getErrorRoutePath, _ as SERVER_ISLAND_COMPONENT, _t as normalizeCspResourceEntry, a as getRouteGenerator, at as REROUTABLE_STATUS_CODES, b as renderEndpoint, bt as ActionNotFoundError, c as getOriginPathname, ct as fetchStateSymbol, d as getLogger, dt as responseSentSymbol$1, et as pathHasLocale, f as getResolvedLogger, ft as shouldAppendForwardSlash, g as DEFAULT_404_ROUTE, gt as generateCspDigest, h as astroToRuntimeLogger, ht as decodeKey, i as getRouteCache, it as REDIRECT_STATUS_CODES, l as setOriginPathname, lt as nodeRequestAbortControllerCleanupSymbol, m as AstroIntegrationLogger, mt as resolvePortableKey, n as getParams, nt as ASTRO_ERROR_HEADER, o as getEnvironment, ot as STATUS_CODE_PAGES, pt as defineMiddleware, q as routeHasHtmlExtension, qt as SessionStorageSaveError, r as getProps, rt as ASTRO_GENERATOR, s as copyRequest, st as clientAddressSymbol, t as sequence, tt as path_exports, u as validateAndDecodePathname, ut as originPathnameSymbol, v as BodySizeLimitError, vt as AstroError, w as renderPage, wt as ClientAddressNotAvailable, xt as ActionsReturnedInvalidDataError, y as readBodyWithLimit, yt as isAstroError } from "./chunks/sequence_ClS7mU7k.mjs";
import { parse, stringify as stringify$1, unflatten as unflatten$1 } from "devalue";
import colors from "piccolore";
import { appendForwardSlash, collapseDuplicateSlashes, collapseDuplicateTrailingSlashes, hasFileExtension, isInternalPath, joinPaths, prependForwardSlash as prependForwardSlash$2, removeLeadingForwardSlash, removeTrailingForwardSlash as removeTrailingForwardSlash$3, stripRequestBase } from "@astrojs/internal-helpers/path";
import { parseCookie, stringifySetCookie } from "cookie";
import { createStorage } from "unstorage";
import { matchOrigin } from "@astrojs/internal-helpers/remote";
import { FORBIDDEN_PATH_KEYS } from "@astrojs/internal-helpers/object";
import { escape } from "html-escaper";
import { AsyncLocalStorage } from "node:async_hooks";
import fs, { createReadStream } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { Http2ServerResponse } from "node:http2";
import url from "node:url";
import http from "node:http";
import https from "node:https";
import os from "node:os";
import send from "send";
// node_modules/astro/dist/core/middleware/noop-middleware.js
var NOOP_MIDDLEWARE_FN = async (_ctx, next) => {
	return await next();
};
// node_modules/astro/dist/core/app/manifest.js
/**
* Wraps `entryModules` so a lookup by an absolute specifier from an older integration falls back
* to the root-relative key. See {@link resolvePortableKey}.
*
* TODO(v8): remove this compatibility wrapper alongside `resolvePortableKey`.
*/
function createPortableEntryModules(entryModules) {
	return new Proxy(entryModules, {
		get(target, property, receiver) {
			if (typeof property === "string" && !Reflect.has(target, property)) {
				const found = resolvePortableKey((key) => Reflect.has(target, key), property);
				if (found !== void 0) return Reflect.get(target, found, receiver);
			}
			return Reflect.get(target, property, receiver);
		},
		has(target, property) {
			if (typeof property === "string" && !Reflect.has(target, property)) return resolvePortableKey((key) => Reflect.has(target, key), property) !== void 0;
			return Reflect.has(target, property);
		}
	});
}
/**
* A `Map` whose lookups fall back to the root-relative key when queried with an absolute
* specifier from an older integration. See {@link resolvePortableKey}.
*
* TODO(v8): remove this compatibility class alongside `resolvePortableKey`.
*/
var PortableKeyedMap = class extends Map {
	#aliases = /* @__PURE__ */ new Map();
	#resolve(key) {
		if (this.#aliases.has(key)) return this.#aliases.get(key);
		const found = resolvePortableKey((candidate) => super.has(candidate), key);
		this.#aliases.set(key, found);
		return found;
	}
	get(key) {
		const direct = super.get(key);
		if (direct !== void 0 || typeof key !== "string") return direct;
		const found = this.#resolve(key);
		return found === void 0 ? void 0 : super.get(found);
	}
	has(key) {
		if (typeof key !== "string") return super.has(key);
		return super.has(key) || this.#resolve(key) !== void 0;
	}
	set(key, value) {
		if (#aliases in this) this.#aliases.clear();
		return super.set(key, value);
	}
	delete(key) {
		this.#aliases.clear();
		return super.delete(key);
	}
	clear() {
		this.#aliases.clear();
		super.clear();
	}
};
/**
* Returns the directory that contains the server entry, or `undefined` when the entry URL
* cannot act as a base. Opaque URLs such as `blob:` or `data:` parse successfully but throw
* when a relative URL resolves against them, which happens on runtimes like workerd.
*/
function getServerBaseUrl(serverEntryUrl) {
	if (!serverEntryUrl) return void 0;
	try {
		return new URL("./", serverEntryUrl);
	} catch {
		return;
	}
}
/** Parses an absolute URL string, returning `undefined` when it is missing or not absolute. */
function parseAbsoluteDir(href) {
	if (!href || !URL.canParse(href)) return void 0;
	return new URL(href);
}
/**
* When `serverEntryUrl` is provided, relative directory paths in the manifest resolve
* against it so the build output can run from any location. When the entry URL cannot act
* as a base, the build-time absolute server directory recorded in the manifest serves as a
* fallback so the resolved directories keep their configured values on runtimes such as
* workerd.
*/
function deserializeManifest(serializedManifest, routesList, serverEntryUrl) {
	const serverBaseUrl = getServerBaseUrl(serverEntryUrl) ?? parseAbsoluteDir(serializedManifest.absoluteServerDir);
	const resolveDir = (relativePath) => {
		if (serverBaseUrl) return new URL(relativePath, serverBaseUrl);
		if (URL.canParse(relativePath)) return new URL(relativePath);
		return new URL("file:///");
	};
	const routes = [];
	if (serializedManifest.routes) for (const serializedRoute of serializedManifest.routes) routes.push({
		...serializedRoute,
		routeData: deserializeRouteData(serializedRoute.routeData)
	});
	if (routesList) for (const route of routesList?.routes) routes.push({
		file: "",
		links: [],
		scripts: [],
		styles: [],
		routeData: route
	});
	const assets = new Set(serializedManifest.assets);
	const entryModules = createPortableEntryModules(serializedManifest.entryModules);
	const componentMetadata = new PortableKeyedMap(serializedManifest.componentMetadata);
	const inlinedScripts = new PortableKeyedMap(serializedManifest.inlinedScripts);
	const clientDirectives = new Map(serializedManifest.clientDirectives);
	const key = decodeKey(serializedManifest.key);
	return {
		middleware() {
			return { onRequest: NOOP_MIDDLEWARE_FN };
		},
		...serializedManifest,
		rootDir: resolveDir(serializedManifest.rootDir),
		srcDir: resolveDir(serializedManifest.srcDir),
		publicDir: resolveDir(serializedManifest.publicDir),
		outDir: resolveDir(serializedManifest.outDir),
		cacheDir: resolveDir(serializedManifest.cacheDir),
		buildClientDir: resolveDir(serializedManifest.buildClientDir),
		buildServerDir: resolveDir(serializedManifest.buildServerDir),
		assets,
		entryModules,
		componentMetadata,
		inlinedScripts,
		clientDirectives,
		routes,
		key
	};
}
function deserializeRouteData(rawRouteData) {
	return {
		route: rawRouteData.route,
		type: rawRouteData.type,
		pattern: new RegExp(rawRouteData.pattern),
		params: rawRouteData.params,
		component: rawRouteData.component,
		pathname: rawRouteData.pathname || void 0,
		segments: rawRouteData.segments,
		prerender: rawRouteData.prerender,
		redirect: rawRouteData.redirect,
		redirectRoute: rawRouteData.redirectRoute ? deserializeRouteData(rawRouteData.redirectRoute) : void 0,
		fallbackRoutes: rawRouteData.fallbackRoutes.map((fallback) => {
			return deserializeRouteData(fallback);
		}),
		isIndex: rawRouteData.isIndex,
		origin: rawRouteData.origin,
		distURL: rawRouteData.distURL
	};
}
// \0virtual:astro:renderers
var renderers = [];
// \0virtual:astro:pages
var _page0 = () => import("./chunks/node_CNtoUULe.mjs").then((n) => n.t);
var _page1 = () => import("./chunks/404_CjQLZQVW.mjs");
var _page2 = () => import("./chunks/accept-invitation_DVvIsN2P.mjs");
var _page3 = () => import("./chunks/availability_BIvog5dh.mjs");
var _page4 = () => import("./chunks/forgot-password_F2Kx3VFM.mjs");
var _page5 = () => import("./chunks/login_D8u9wd9J.mjs");
var _page6 = () => import("./chunks/logout_D657GyuS.mjs");
var _page7 = () => import("./chunks/me_ZNv92Q-5.mjs");
var _page8 = () => import("./chunks/register_DsaCsab2.mjs");
var _page9 = () => import("./chunks/reset-password_Cs-rfyc_.mjs");
var _page10 = () => import("./chunks/slug_BSwDIPby.mjs");
var _page11 = () => import("./chunks/action_BdHnDTOM.mjs");
var _page12 = () => import("./chunks/bootstrap_CBfdDPpB.mjs");
var _page13 = () => import("./chunks/notifications_DotCiCkU.mjs");
var _page14 = () => import("./chunks/orders-count_Cydp1IOo.mjs");
var _page15 = () => import("./chunks/workflow-updates_DMFPTTrX.mjs");
var _page16 = () => import("./chunks/accept_DCPNNdxZ.mjs");
var _page17 = () => import("./chunks/action_CNL3UmMt.mjs");
var _page18 = () => import("./chunks/reviews_BKcA-ovJ.mjs");
var _page19 = () => import("./chunks/action_DuE10Dsv.mjs");
var _page20 = () => import("./chunks/reviews_CL8wDEpw.mjs");
var _page21 = () => import("./chunks/action_BVJ30WG3.mjs");
var _page22 = () => import("./chunks/tracking_BzYS_DDj.mjs");
var _page23 = () => import("./chunks/workflow_DaRcCw1s.mjs");
var _page24 = () => import("./chunks/action_C_qCn6hQ.mjs");
var _page25 = () => import("./chunks/notifications_D--0To2v.mjs");
var _page26 = () => import("./chunks/payments_CwrsvVQf.mjs");
var _page27 = () => import("./chunks/plans_BhjKpy2v.mjs");
var _page28 = () => import("./chunks/settings_DNNSuFs6.mjs");
var _page29 = () => import("./chunks/users_hqpUzoPs.mjs");
var _page30 = () => import("./chunks/qr_ClO_Yczf.mjs");
var _page31 = () => import("./chunks/auth_wXrLAMun.mjs");
var _page32 = () => import("./chunks/user-auth_ByBd7v9l.mjs");
var _page33 = () => import("./chunks/action_Csxls1qS.mjs");
var _page34 = () => import("./chunks/action_BJEMVqhq.mjs");
var _page35 = () => import("./chunks/action_ClvoqQLN.mjs");
var _page36 = () => import("./chunks/action_DL-LUlSU.mjs");
var _page37 = () => import("./chunks/contact_Dnlbatck.mjs");
var _page38 = () => import("./chunks/receipt_Bb9rMvbz.mjs");
var _page39 = () => import("./chunks/bills_BcrgC2C1.mjs");
var _page40 = () => import("./chunks/categories_BjfZMa5Y.mjs");
var _page41 = () => import("./chunks/kitchen_W-kKJkgk.mjs");
var _page42 = () => import("./chunks/menu_BPx_jvjf.mjs");
var _page43 = () => import("./chunks/_orderId__BiMR5N1y.mjs");
var _page44 = () => import("./chunks/orders_BM6R--OG.mjs");
var _page45 = () => import("./chunks/new_OKZMP0NK.mjs");
var _page46 = () => import("./chunks/_id__DCLHJXy0.mjs");
var _page47 = () => import("./chunks/products_CdjWaMPS.mjs");
var _page48 = () => import("./chunks/reports_DKJzpN5t.mjs");
var _page49 = () => import("./chunks/serving_ijSZ_1sx.mjs");
var _page50 = () => import("./chunks/settings_Cn4GSqHs.mjs");
var _page51 = () => import("./chunks/staff_B0BcAt5v.mjs");
var _page52 = () => import("./chunks/subscription_Cd-geBde.mjs");
var _page53 = () => import("./chunks/tables_C99H-XIp.mjs");
var _page54 = () => import("./chunks/index_D3HGoHho.mjs");
var _page55 = () => import("./chunks/faq_kl9O7WEI.mjs");
var _page56 = () => import("./chunks/features_BrwT2pv-.mjs");
var _page57 = () => import("./chunks/forgot-password_CCCpEclH.mjs");
var _page58 = () => import("./chunks/how-it-works_Df-jv4JN.mjs");
var _page59 = () => import("./chunks/login_9p_iNNGX.mjs");
var _page60 = () => import("./chunks/_slug__HjCUkH8Z.mjs");
var _page61 = () => import("./chunks/cart_CPLeuFY-.mjs");
var _page62 = () => import("./chunks/checkout_CGVFWdQp.mjs");
var _page63 = () => import("./chunks/_slug__ubHXZRZa.mjs");
var _page64 = () => import("./chunks/receipt_BWwPq-US.mjs");
var _page65 = () => import("./chunks/_number__PR4rntMd.mjs");
var _page66 = () => import("./chunks/audit-logs_Bwrhxk8l.mjs");
var _page67 = () => import("./chunks/payments_CcguAEio.mjs");
var _page68 = () => import("./chunks/plans_CREcmvpL.mjs");
var _page69 = () => import("./chunks/restaurants_DzVpJUim.mjs");
var _page70 = () => import("./chunks/settings_BvfJ_8gx.mjs");
var _page71 = () => import("./chunks/users_CyhEyiO-.mjs");
var _page72 = () => import("./chunks/index_CTRnsdAR.mjs");
var _page73 = () => import("./chunks/pricing_CoMhe4Aa.mjs");
var _page74 = () => import("./chunks/public-menu_BhHXCv4B.mjs");
var _page75 = () => import("./chunks/register_BzkQj7M0.mjs");
var _page76 = () => import("./chunks/reset-password_BGx5zCti.mjs");
var _page77 = () => import("./chunks/reviews_B_nZvFwX.mjs");
var _page78 = () => import("./chunks/_.._Bzi8yYw5.mjs");
var _page79 = () => import("./chunks/cart_6xJBloWQ.mjs");
var _page80 = () => import("./chunks/checkout_NJx3VxAN.mjs");
var _page81 = () => import("./chunks/_code__DMspMNRO.mjs");
var _page82 = () => import("./chunks/index_BXSJdIEP.mjs");
var pageMap = /* @__PURE__ */ new Map([
	["node_modules/astro/dist/assets/endpoint/node.js", _page0],
	["src/pages/404.astro", _page1],
	["src/pages/accept-invitation.astro", _page2],
	["src/pages/api/auth/availability.ts", _page3],
	["src/pages/api/auth/forgot-password.ts", _page4],
	["src/pages/api/auth/login.ts", _page5],
	["src/pages/api/auth/logout.ts", _page6],
	["src/pages/api/auth/me.ts", _page7],
	["src/pages/api/auth/register.ts", _page8],
	["src/pages/api/auth/reset-password.ts", _page9],
	["src/pages/api/auth/slug.ts", _page10],
	["src/pages/api/billing/action.ts", _page11],
	["src/pages/api/cart/bootstrap.ts", _page12],
	["src/pages/api/dashboard/notifications.ts", _page13],
	["src/pages/api/dashboard/orders-count.ts", _page14],
	["src/pages/api/dashboard/workflow-updates.ts", _page15],
	["src/pages/api/invitations/accept.ts", _page16],
	["src/pages/api/menu/action.ts", _page17],
	["src/pages/api/menu/reviews.ts", _page18],
	["src/pages/api/order/action.ts", _page19],
	["src/pages/api/order/reviews.ts", _page20],
	["src/pages/api/orders/action.ts", _page21],
	["src/pages/api/orders/tracking.ts", _page22],
	["src/pages/api/orders/workflow.ts", _page23],
	["src/pages/api/platform/action.ts", _page24],
	["src/pages/api/platform/notifications.ts", _page25],
	["src/pages/api/platform/payments.ts", _page26],
	["src/pages/api/platform/plans.ts", _page27],
	["src/pages/api/platform/settings.ts", _page28],
	["src/pages/api/platform/users.ts", _page29],
	["src/pages/api/public/tables/[code]/qr.ts", _page30],
	["src/pages/api/realtime/auth.ts", _page31],
	["src/pages/api/realtime/user-auth.ts", _page32],
	["src/pages/api/settings/action.ts", _page33],
	["src/pages/api/staff/action.ts", _page34],
	["src/pages/api/table-bills/action.ts", _page35],
	["src/pages/api/tables/action.ts", _page36],
	["src/pages/contact.astro", _page37],
	["src/pages/dashboard/bills/[billId]/receipt.astro", _page38],
	["src/pages/dashboard/bills.astro", _page39],
	["src/pages/dashboard/categories.astro", _page40],
	["src/pages/dashboard/kitchen.astro", _page41],
	["src/pages/dashboard/menu.astro", _page42],
	["src/pages/dashboard/orders/[orderId].astro", _page43],
	["src/pages/dashboard/orders.astro", _page44],
	["src/pages/dashboard/products/new.astro", _page45],
	["src/pages/dashboard/products/[id].astro", _page46],
	["src/pages/dashboard/products.astro", _page47],
	["src/pages/dashboard/reports.astro", _page48],
	["src/pages/dashboard/serving.astro", _page49],
	["src/pages/dashboard/settings.astro", _page50],
	["src/pages/dashboard/staff.astro", _page51],
	["src/pages/dashboard/subscription.astro", _page52],
	["src/pages/dashboard/tables.astro", _page53],
	["src/pages/dashboard/index.astro", _page54],
	["src/pages/faq.astro", _page55],
	["src/pages/features.astro", _page56],
	["src/pages/forgot-password.astro", _page57],
	["src/pages/how-it-works.astro", _page58],
	["src/pages/login.astro", _page59],
	["src/pages/menu/[slug].astro", _page60],
	["src/pages/order/[slug]/cart.astro", _page61],
	["src/pages/order/[slug]/checkout.astro", _page62],
	["src/pages/order/[slug].astro", _page63],
	["src/pages/orders/[number]/receipt.astro", _page64],
	["src/pages/orders/[number].astro", _page65],
	["src/pages/platform-admin/audit-logs.astro", _page66],
	["src/pages/platform-admin/payments.astro", _page67],
	["src/pages/platform-admin/plans.astro", _page68],
	["src/pages/platform-admin/restaurants.astro", _page69],
	["src/pages/platform-admin/settings.astro", _page70],
	["src/pages/platform-admin/users.astro", _page71],
	["src/pages/platform-admin/index.astro", _page72],
	["src/pages/pricing.astro", _page73],
	["src/pages/public-menu.astro", _page74],
	["src/pages/register.astro", _page75],
	["src/pages/reset-password.astro", _page76],
	["src/pages/reviews.astro", _page77],
	["src/pages/storage/[...path].ts", _page78],
	["src/pages/t/[code]/cart.astro", _page79],
	["src/pages/t/[code]/checkout.astro", _page80],
	["src/pages/t/[code].astro", _page81],
	["src/pages/index.astro", _page82]
]);
// \0virtual:astro:manifest
var _manifest = deserializeManifest({"rootDir":"../../","cacheDir":"../../node_modules/.astro/","outDir":"../","srcDir":"../../src/","publicDir":"../../public/","buildClientDir":"../client/","buildServerDir":"./","adapterName":"@astrojs/node","assetsDir":"_astro","routes":[{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"type":"page","component":"_server-islands.astro","params":["name"],"segments":[[{"content":"_server-islands","dynamic":false,"spread":false}],[{"content":"name","dynamic":true,"spread":false}]],"pattern":"^\\/_server-islands\\/([^/]+?)\\/?$","prerender":false,"isIndex":false,"fallbackRoutes":[],"route":"/_server-islands/[name]","origin":"internal","distURL":[],"_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/_image","component":"node_modules/astro/dist/assets/endpoint/node.js","params":[],"pathname":"/_image","pattern":"^\\/_image\\/?$","segments":[[{"content":"_image","dynamic":false,"spread":false}]],"type":"endpoint","prerender":false,"fallbackRoutes":[],"distURL":[],"isIndex":false,"origin":"internal","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/404","isIndex":false,"type":"page","pattern":"^\\/404\\/?$","segments":[[{"content":"404","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/404.astro","pathname":"/404","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/accept-invitation","isIndex":false,"type":"page","pattern":"^\\/accept-invitation\\/?$","segments":[[{"content":"accept-invitation","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/accept-invitation.astro","pathname":"/accept-invitation","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/auth/availability","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/auth\\/availability\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}],[{"content":"availability","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/auth/availability.ts","pathname":"/api/auth/availability","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/auth/forgot-password","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/auth\\/forgot-password\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}],[{"content":"forgot-password","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/auth/forgot-password.ts","pathname":"/api/auth/forgot-password","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/auth/login","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/auth\\/login\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}],[{"content":"login","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/auth/login.ts","pathname":"/api/auth/login","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/auth/logout","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/auth\\/logout\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}],[{"content":"logout","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/auth/logout.ts","pathname":"/api/auth/logout","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/auth/me","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/auth\\/me\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}],[{"content":"me","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/auth/me.ts","pathname":"/api/auth/me","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/auth/register","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/auth\\/register\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}],[{"content":"register","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/auth/register.ts","pathname":"/api/auth/register","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/auth/reset-password","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/auth\\/reset-password\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}],[{"content":"reset-password","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/auth/reset-password.ts","pathname":"/api/auth/reset-password","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/auth/slug","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/auth\\/slug\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}],[{"content":"slug","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/auth/slug.ts","pathname":"/api/auth/slug","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/billing/action","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/billing\\/action\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"billing","dynamic":false,"spread":false}],[{"content":"action","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/billing/action.ts","pathname":"/api/billing/action","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/cart/bootstrap","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/cart\\/bootstrap\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"cart","dynamic":false,"spread":false}],[{"content":"bootstrap","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/cart/bootstrap.ts","pathname":"/api/cart/bootstrap","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/dashboard/notifications","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/dashboard\\/notifications\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"notifications","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/dashboard/notifications.ts","pathname":"/api/dashboard/notifications","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/dashboard/orders-count","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/dashboard\\/orders-count\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"orders-count","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/dashboard/orders-count.ts","pathname":"/api/dashboard/orders-count","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/dashboard/workflow-updates","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/dashboard\\/workflow-updates\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"workflow-updates","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/dashboard/workflow-updates.ts","pathname":"/api/dashboard/workflow-updates","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/invitations/accept","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/invitations\\/accept\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"invitations","dynamic":false,"spread":false}],[{"content":"accept","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/invitations/accept.ts","pathname":"/api/invitations/accept","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/menu/action","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/menu\\/action\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"menu","dynamic":false,"spread":false}],[{"content":"action","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/menu/action.ts","pathname":"/api/menu/action","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/menu/reviews","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/menu\\/reviews\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"menu","dynamic":false,"spread":false}],[{"content":"reviews","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/menu/reviews.ts","pathname":"/api/menu/reviews","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/order/action","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/order\\/action\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"order","dynamic":false,"spread":false}],[{"content":"action","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/order/action.ts","pathname":"/api/order/action","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/order/reviews","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/order\\/reviews\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"order","dynamic":false,"spread":false}],[{"content":"reviews","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/order/reviews.ts","pathname":"/api/order/reviews","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/orders/action","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/orders\\/action\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"orders","dynamic":false,"spread":false}],[{"content":"action","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/orders/action.ts","pathname":"/api/orders/action","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/orders/tracking","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/orders\\/tracking\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"orders","dynamic":false,"spread":false}],[{"content":"tracking","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/orders/tracking.ts","pathname":"/api/orders/tracking","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/orders/workflow","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/orders\\/workflow\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"orders","dynamic":false,"spread":false}],[{"content":"workflow","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/orders/workflow.ts","pathname":"/api/orders/workflow","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/platform/action","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/platform\\/action\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"platform","dynamic":false,"spread":false}],[{"content":"action","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/platform/action.ts","pathname":"/api/platform/action","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/platform/notifications","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/platform\\/notifications\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"platform","dynamic":false,"spread":false}],[{"content":"notifications","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/platform/notifications.ts","pathname":"/api/platform/notifications","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/platform/payments","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/platform\\/payments\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"platform","dynamic":false,"spread":false}],[{"content":"payments","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/platform/payments.ts","pathname":"/api/platform/payments","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/platform/plans","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/platform\\/plans\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"platform","dynamic":false,"spread":false}],[{"content":"plans","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/platform/plans.ts","pathname":"/api/platform/plans","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/platform/settings","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/platform\\/settings\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"platform","dynamic":false,"spread":false}],[{"content":"settings","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/platform/settings.ts","pathname":"/api/platform/settings","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/platform/users","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/platform\\/users\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"platform","dynamic":false,"spread":false}],[{"content":"users","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/platform/users.ts","pathname":"/api/platform/users","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/public/tables/[code]/qr","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/public\\/tables\\/([^/]+?)\\/qr\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"public","dynamic":false,"spread":false}],[{"content":"tables","dynamic":false,"spread":false}],[{"content":"code","dynamic":true,"spread":false}],[{"content":"qr","dynamic":false,"spread":false}]],"params":["code"],"component":"src/pages/api/public/tables/[code]/qr.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/realtime/auth","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/realtime\\/auth\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"realtime","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/realtime/auth.ts","pathname":"/api/realtime/auth","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/realtime/user-auth","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/realtime\\/user-auth\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"realtime","dynamic":false,"spread":false}],[{"content":"user-auth","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/realtime/user-auth.ts","pathname":"/api/realtime/user-auth","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/settings/action","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/settings\\/action\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"settings","dynamic":false,"spread":false}],[{"content":"action","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/settings/action.ts","pathname":"/api/settings/action","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/staff/action","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/staff\\/action\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"staff","dynamic":false,"spread":false}],[{"content":"action","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/staff/action.ts","pathname":"/api/staff/action","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/table-bills/action","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/table-bills\\/action\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"table-bills","dynamic":false,"spread":false}],[{"content":"action","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/table-bills/action.ts","pathname":"/api/table-bills/action","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/tables/action","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/tables\\/action\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"tables","dynamic":false,"spread":false}],[{"content":"action","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/tables/action.ts","pathname":"/api/tables/action","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/contact","isIndex":false,"type":"page","pattern":"^\\/contact\\/?$","segments":[[{"content":"contact","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/contact.astro","pathname":"/contact","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"},{"type":"inline","content":"@media print{header.sticky,aside{display:none}.receipt-print[data-astro-cid-jrx6rzc3]{box-shadow:none;border:0;max-width:none;margin:0;padding:0}}\n"}],"routeData":{"route":"/dashboard/bills/[billId]/receipt","isIndex":false,"type":"page","pattern":"^\\/dashboard\\/bills\\/([^/]+?)\\/receipt\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"bills","dynamic":false,"spread":false}],[{"content":"billId","dynamic":true,"spread":false}],[{"content":"receipt","dynamic":false,"spread":false}]],"params":["billId"],"component":"src/pages/dashboard/bills/[billId]/receipt.astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/dashboard/bills","isIndex":false,"type":"page","pattern":"^\\/dashboard\\/bills\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"bills","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/dashboard/bills.astro","pathname":"/dashboard/bills","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/dashboard/categories","isIndex":false,"type":"page","pattern":"^\\/dashboard\\/categories\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"categories","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/dashboard/categories.astro","pathname":"/dashboard/categories","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/dashboard/kitchen","isIndex":false,"type":"page","pattern":"^\\/dashboard\\/kitchen\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"kitchen","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/dashboard/kitchen.astro","pathname":"/dashboard/kitchen","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/dashboard/menu","isIndex":false,"type":"page","pattern":"^\\/dashboard\\/menu\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"menu","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/dashboard/menu.astro","pathname":"/dashboard/menu","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/dashboard/orders/[orderId]","isIndex":false,"type":"page","pattern":"^\\/dashboard\\/orders\\/([^/]+?)\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"orders","dynamic":false,"spread":false}],[{"content":"orderId","dynamic":true,"spread":false}]],"params":["orderId"],"component":"src/pages/dashboard/orders/[orderId].astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/dashboard/orders","isIndex":false,"type":"page","pattern":"^\\/dashboard\\/orders\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"orders","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/dashboard/orders.astro","pathname":"/dashboard/orders","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/dashboard/products/new","isIndex":false,"type":"page","pattern":"^\\/dashboard\\/products\\/new\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"products","dynamic":false,"spread":false}],[{"content":"new","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/dashboard/products/new.astro","pathname":"/dashboard/products/new","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/dashboard/products/[id]","isIndex":false,"type":"page","pattern":"^\\/dashboard\\/products\\/([^/]+?)\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"products","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}]],"params":["id"],"component":"src/pages/dashboard/products/[id].astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/dashboard/products","isIndex":false,"type":"page","pattern":"^\\/dashboard\\/products\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"products","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/dashboard/products.astro","pathname":"/dashboard/products","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/dashboard/reports","isIndex":false,"type":"page","pattern":"^\\/dashboard\\/reports\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"reports","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/dashboard/reports.astro","pathname":"/dashboard/reports","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/dashboard/serving","isIndex":false,"type":"page","pattern":"^\\/dashboard\\/serving\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"serving","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/dashboard/serving.astro","pathname":"/dashboard/serving","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/dashboard/settings","isIndex":false,"type":"page","pattern":"^\\/dashboard\\/settings\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"settings","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/dashboard/settings.astro","pathname":"/dashboard/settings","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/dashboard/staff","isIndex":false,"type":"page","pattern":"^\\/dashboard\\/staff\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"staff","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/dashboard/staff.astro","pathname":"/dashboard/staff","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/dashboard/subscription","isIndex":false,"type":"page","pattern":"^\\/dashboard\\/subscription\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"subscription","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/dashboard/subscription.astro","pathname":"/dashboard/subscription","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/dashboard/tables","isIndex":false,"type":"page","pattern":"^\\/dashboard\\/tables\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}],[{"content":"tables","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/dashboard/tables.astro","pathname":"/dashboard/tables","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/dashboard","isIndex":true,"type":"page","pattern":"^\\/dashboard\\/?$","segments":[[{"content":"dashboard","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/dashboard/index.astro","pathname":"/dashboard","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/faq","isIndex":false,"type":"page","pattern":"^\\/faq\\/?$","segments":[[{"content":"faq","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/faq.astro","pathname":"/faq","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/features","isIndex":false,"type":"page","pattern":"^\\/features\\/?$","segments":[[{"content":"features","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/features.astro","pathname":"/features","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/forgot-password","isIndex":false,"type":"page","pattern":"^\\/forgot-password\\/?$","segments":[[{"content":"forgot-password","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/forgot-password.astro","pathname":"/forgot-password","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/how-it-works","isIndex":false,"type":"page","pattern":"^\\/how-it-works\\/?$","segments":[[{"content":"how-it-works","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/how-it-works.astro","pathname":"/how-it-works","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/login","isIndex":false,"type":"page","pattern":"^\\/login\\/?$","segments":[[{"content":"login","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/login.astro","pathname":"/login","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/menu/[slug]","isIndex":false,"type":"page","pattern":"^\\/menu\\/([^/]+?)\\/?$","segments":[[{"content":"menu","dynamic":false,"spread":false}],[{"content":"slug","dynamic":true,"spread":false}]],"params":["slug"],"component":"src/pages/menu/[slug].astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"},{"type":"inline","content":"dialog[data-astro-cid-nu263dby][data-product-drawer][open]{animation:.22s ease-out product-drawer-sheet-up}@keyframes product-drawer-sheet-up{0%{transform:translateY(100%)}to{transform:translateY(0)}}@media (width>=768px){dialog[data-astro-cid-nu263dby][data-product-drawer][open]{animation:.18s ease-out product-drawer-in}}@keyframes product-drawer-in{0%{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:.2s ease-in forwards product-drawer-sheet-down}@keyframes product-drawer-sheet-down{0%{transform:translateY(0)}to{transform:translateY(100%)}}@media (width>=768px){dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:.16s ease-in forwards product-drawer-out}}@keyframes product-drawer-out{0%{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.97)}}@media (prefers-reduced-motion:reduce){dialog[data-astro-cid-nu263dby][data-product-drawer][open],dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:none}}dialog[data-astro-cid-zt6cssjd][data-review-dialog][open]{animation:.22s ease-out review-sheet-up}@keyframes review-sheet-up{0%{transform:translateY(100%)}to{transform:translateY(0)}}@media (width>=768px){dialog[data-astro-cid-zt6cssjd][data-review-dialog][open]{animation:.18s ease-out review-dialog-in}}@keyframes review-dialog-in{0%{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:.2s ease-in forwards review-sheet-down}@keyframes review-sheet-down{0%{transform:translateY(0)}to{transform:translateY(100%)}}@media (width>=768px){dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:.16s ease-in forwards review-dialog-out}}@keyframes review-dialog-out{0%{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.97)}}@media (prefers-reduced-motion:reduce){dialog[data-astro-cid-zt6cssjd][data-review-dialog][open],dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:none}}\n"}],"routeData":{"route":"/order/[slug]/cart","isIndex":false,"type":"page","pattern":"^\\/order\\/([^/]+?)\\/cart\\/?$","segments":[[{"content":"order","dynamic":false,"spread":false}],[{"content":"slug","dynamic":true,"spread":false}],[{"content":"cart","dynamic":false,"spread":false}]],"params":["slug"],"component":"src/pages/order/[slug]/cart.astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"},{"type":"inline","content":"dialog[data-astro-cid-nu263dby][data-product-drawer][open]{animation:.22s ease-out product-drawer-sheet-up}@keyframes product-drawer-sheet-up{0%{transform:translateY(100%)}to{transform:translateY(0)}}@media (width>=768px){dialog[data-astro-cid-nu263dby][data-product-drawer][open]{animation:.18s ease-out product-drawer-in}}@keyframes product-drawer-in{0%{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:.2s ease-in forwards product-drawer-sheet-down}@keyframes product-drawer-sheet-down{0%{transform:translateY(0)}to{transform:translateY(100%)}}@media (width>=768px){dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:.16s ease-in forwards product-drawer-out}}@keyframes product-drawer-out{0%{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.97)}}@media (prefers-reduced-motion:reduce){dialog[data-astro-cid-nu263dby][data-product-drawer][open],dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:none}}dialog[data-astro-cid-zt6cssjd][data-review-dialog][open]{animation:.22s ease-out review-sheet-up}@keyframes review-sheet-up{0%{transform:translateY(100%)}to{transform:translateY(0)}}@media (width>=768px){dialog[data-astro-cid-zt6cssjd][data-review-dialog][open]{animation:.18s ease-out review-dialog-in}}@keyframes review-dialog-in{0%{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:.2s ease-in forwards review-sheet-down}@keyframes review-sheet-down{0%{transform:translateY(0)}to{transform:translateY(100%)}}@media (width>=768px){dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:.16s ease-in forwards review-dialog-out}}@keyframes review-dialog-out{0%{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.97)}}@media (prefers-reduced-motion:reduce){dialog[data-astro-cid-zt6cssjd][data-review-dialog][open],dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:none}}\n"}],"routeData":{"route":"/order/[slug]/checkout","isIndex":false,"type":"page","pattern":"^\\/order\\/([^/]+?)\\/checkout\\/?$","segments":[[{"content":"order","dynamic":false,"spread":false}],[{"content":"slug","dynamic":true,"spread":false}],[{"content":"checkout","dynamic":false,"spread":false}]],"params":["slug"],"component":"src/pages/order/[slug]/checkout.astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"},{"type":"inline","content":"dialog[data-astro-cid-nu263dby][data-product-drawer][open]{animation:.22s ease-out product-drawer-sheet-up}@keyframes product-drawer-sheet-up{0%{transform:translateY(100%)}to{transform:translateY(0)}}@media (width>=768px){dialog[data-astro-cid-nu263dby][data-product-drawer][open]{animation:.18s ease-out product-drawer-in}}@keyframes product-drawer-in{0%{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:.2s ease-in forwards product-drawer-sheet-down}@keyframes product-drawer-sheet-down{0%{transform:translateY(0)}to{transform:translateY(100%)}}@media (width>=768px){dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:.16s ease-in forwards product-drawer-out}}@keyframes product-drawer-out{0%{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.97)}}@media (prefers-reduced-motion:reduce){dialog[data-astro-cid-nu263dby][data-product-drawer][open],dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:none}}dialog[data-astro-cid-zt6cssjd][data-review-dialog][open]{animation:.22s ease-out review-sheet-up}@keyframes review-sheet-up{0%{transform:translateY(100%)}to{transform:translateY(0)}}@media (width>=768px){dialog[data-astro-cid-zt6cssjd][data-review-dialog][open]{animation:.18s ease-out review-dialog-in}}@keyframes review-dialog-in{0%{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:.2s ease-in forwards review-sheet-down}@keyframes review-sheet-down{0%{transform:translateY(0)}to{transform:translateY(100%)}}@media (width>=768px){dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:.16s ease-in forwards review-dialog-out}}@keyframes review-dialog-out{0%{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.97)}}@media (prefers-reduced-motion:reduce){dialog[data-astro-cid-zt6cssjd][data-review-dialog][open],dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:none}}\n"}],"routeData":{"route":"/order/[slug]","isIndex":false,"type":"page","pattern":"^\\/order\\/([^/]+?)\\/?$","segments":[[{"content":"order","dynamic":false,"spread":false}],[{"content":"slug","dynamic":true,"spread":false}]],"params":["slug"],"component":"src/pages/order/[slug].astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"},{"type":"inline","content":"@media print{.receipt-screen[data-astro-cid-y5uqdkmw]{display:none}main[data-astro-cid-y5uqdkmw]{max-width:none;padding:0}article[data-astro-cid-y5uqdkmw]{box-shadow:none;border:0;padding:0}}\n"}],"routeData":{"route":"/orders/[number]/receipt","isIndex":false,"type":"page","pattern":"^\\/orders\\/([^/]+?)\\/receipt\\/?$","segments":[[{"content":"orders","dynamic":false,"spread":false}],[{"content":"number","dynamic":true,"spread":false}],[{"content":"receipt","dynamic":false,"spread":false}]],"params":["number"],"component":"src/pages/orders/[number]/receipt.astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/orders/[number]","isIndex":false,"type":"page","pattern":"^\\/orders\\/([^/]+?)\\/?$","segments":[[{"content":"orders","dynamic":false,"spread":false}],[{"content":"number","dynamic":true,"spread":false}]],"params":["number"],"component":"src/pages/orders/[number].astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/platform-admin/audit-logs","isIndex":false,"type":"page","pattern":"^\\/platform-admin\\/audit-logs\\/?$","segments":[[{"content":"platform-admin","dynamic":false,"spread":false}],[{"content":"audit-logs","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/platform-admin/audit-logs.astro","pathname":"/platform-admin/audit-logs","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/platform-admin/payments","isIndex":false,"type":"page","pattern":"^\\/platform-admin\\/payments\\/?$","segments":[[{"content":"platform-admin","dynamic":false,"spread":false}],[{"content":"payments","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/platform-admin/payments.astro","pathname":"/platform-admin/payments","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/platform-admin/plans","isIndex":false,"type":"page","pattern":"^\\/platform-admin\\/plans\\/?$","segments":[[{"content":"platform-admin","dynamic":false,"spread":false}],[{"content":"plans","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/platform-admin/plans.astro","pathname":"/platform-admin/plans","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/platform-admin/restaurants","isIndex":false,"type":"page","pattern":"^\\/platform-admin\\/restaurants\\/?$","segments":[[{"content":"platform-admin","dynamic":false,"spread":false}],[{"content":"restaurants","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/platform-admin/restaurants.astro","pathname":"/platform-admin/restaurants","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/platform-admin/settings","isIndex":false,"type":"page","pattern":"^\\/platform-admin\\/settings\\/?$","segments":[[{"content":"platform-admin","dynamic":false,"spread":false}],[{"content":"settings","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/platform-admin/settings.astro","pathname":"/platform-admin/settings","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/platform-admin/users","isIndex":false,"type":"page","pattern":"^\\/platform-admin\\/users\\/?$","segments":[[{"content":"platform-admin","dynamic":false,"spread":false}],[{"content":"users","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/platform-admin/users.astro","pathname":"/platform-admin/users","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/platform-admin","isIndex":true,"type":"page","pattern":"^\\/platform-admin\\/?$","segments":[[{"content":"platform-admin","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/platform-admin/index.astro","pathname":"/platform-admin","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/pricing","isIndex":false,"type":"page","pattern":"^\\/pricing\\/?$","segments":[[{"content":"pricing","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/pricing.astro","pathname":"/pricing","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/public-menu","isIndex":false,"type":"page","pattern":"^\\/public-menu\\/?$","segments":[[{"content":"public-menu","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/public-menu.astro","pathname":"/public-menu","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/register","isIndex":false,"type":"page","pattern":"^\\/register\\/?$","segments":[[{"content":"register","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/register.astro","pathname":"/register","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/reset-password","isIndex":false,"type":"page","pattern":"^\\/reset-password\\/?$","segments":[[{"content":"reset-password","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/reset-password.astro","pathname":"/reset-password","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/reviews","isIndex":false,"type":"page","pattern":"^\\/reviews\\/?$","segments":[[{"content":"reviews","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/reviews.astro","pathname":"/reviews","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/storage/[...path]","isIndex":false,"type":"endpoint","pattern":"^\\/storage(?:\\/(.*?))?\\/?$","segments":[[{"content":"storage","dynamic":false,"spread":false}],[{"content":"...path","dynamic":true,"spread":true}]],"params":["...path"],"component":"src/pages/storage/[...path].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"},{"type":"inline","content":"dialog[data-astro-cid-nu263dby][data-product-drawer][open]{animation:.22s ease-out product-drawer-sheet-up}@keyframes product-drawer-sheet-up{0%{transform:translateY(100%)}to{transform:translateY(0)}}@media (width>=768px){dialog[data-astro-cid-nu263dby][data-product-drawer][open]{animation:.18s ease-out product-drawer-in}}@keyframes product-drawer-in{0%{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:.2s ease-in forwards product-drawer-sheet-down}@keyframes product-drawer-sheet-down{0%{transform:translateY(0)}to{transform:translateY(100%)}}@media (width>=768px){dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:.16s ease-in forwards product-drawer-out}}@keyframes product-drawer-out{0%{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.97)}}@media (prefers-reduced-motion:reduce){dialog[data-astro-cid-nu263dby][data-product-drawer][open],dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:none}}dialog[data-astro-cid-zt6cssjd][data-review-dialog][open]{animation:.22s ease-out review-sheet-up}@keyframes review-sheet-up{0%{transform:translateY(100%)}to{transform:translateY(0)}}@media (width>=768px){dialog[data-astro-cid-zt6cssjd][data-review-dialog][open]{animation:.18s ease-out review-dialog-in}}@keyframes review-dialog-in{0%{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:.2s ease-in forwards review-sheet-down}@keyframes review-sheet-down{0%{transform:translateY(0)}to{transform:translateY(100%)}}@media (width>=768px){dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:.16s ease-in forwards review-dialog-out}}@keyframes review-dialog-out{0%{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.97)}}@media (prefers-reduced-motion:reduce){dialog[data-astro-cid-zt6cssjd][data-review-dialog][open],dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:none}}\n"}],"routeData":{"route":"/t/[code]/cart","isIndex":false,"type":"page","pattern":"^\\/t\\/([^/]+?)\\/cart\\/?$","segments":[[{"content":"t","dynamic":false,"spread":false}],[{"content":"code","dynamic":true,"spread":false}],[{"content":"cart","dynamic":false,"spread":false}]],"params":["code"],"component":"src/pages/t/[code]/cart.astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"},{"type":"inline","content":"dialog[data-astro-cid-nu263dby][data-product-drawer][open]{animation:.22s ease-out product-drawer-sheet-up}@keyframes product-drawer-sheet-up{0%{transform:translateY(100%)}to{transform:translateY(0)}}@media (width>=768px){dialog[data-astro-cid-nu263dby][data-product-drawer][open]{animation:.18s ease-out product-drawer-in}}@keyframes product-drawer-in{0%{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:.2s ease-in forwards product-drawer-sheet-down}@keyframes product-drawer-sheet-down{0%{transform:translateY(0)}to{transform:translateY(100%)}}@media (width>=768px){dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:.16s ease-in forwards product-drawer-out}}@keyframes product-drawer-out{0%{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.97)}}@media (prefers-reduced-motion:reduce){dialog[data-astro-cid-nu263dby][data-product-drawer][open],dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:none}}dialog[data-astro-cid-zt6cssjd][data-review-dialog][open]{animation:.22s ease-out review-sheet-up}@keyframes review-sheet-up{0%{transform:translateY(100%)}to{transform:translateY(0)}}@media (width>=768px){dialog[data-astro-cid-zt6cssjd][data-review-dialog][open]{animation:.18s ease-out review-dialog-in}}@keyframes review-dialog-in{0%{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:.2s ease-in forwards review-sheet-down}@keyframes review-sheet-down{0%{transform:translateY(0)}to{transform:translateY(100%)}}@media (width>=768px){dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:.16s ease-in forwards review-dialog-out}}@keyframes review-dialog-out{0%{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.97)}}@media (prefers-reduced-motion:reduce){dialog[data-astro-cid-zt6cssjd][data-review-dialog][open],dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:none}}\n"}],"routeData":{"route":"/t/[code]/checkout","isIndex":false,"type":"page","pattern":"^\\/t\\/([^/]+?)\\/checkout\\/?$","segments":[[{"content":"t","dynamic":false,"spread":false}],[{"content":"code","dynamic":true,"spread":false}],[{"content":"checkout","dynamic":false,"spread":false}]],"params":["code"],"component":"src/pages/t/[code]/checkout.astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"},{"type":"inline","content":"dialog[data-astro-cid-nu263dby][data-product-drawer][open]{animation:.22s ease-out product-drawer-sheet-up}@keyframes product-drawer-sheet-up{0%{transform:translateY(100%)}to{transform:translateY(0)}}@media (width>=768px){dialog[data-astro-cid-nu263dby][data-product-drawer][open]{animation:.18s ease-out product-drawer-in}}@keyframes product-drawer-in{0%{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:.2s ease-in forwards product-drawer-sheet-down}@keyframes product-drawer-sheet-down{0%{transform:translateY(0)}to{transform:translateY(100%)}}@media (width>=768px){dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:.16s ease-in forwards product-drawer-out}}@keyframes product-drawer-out{0%{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.97)}}@media (prefers-reduced-motion:reduce){dialog[data-astro-cid-nu263dby][data-product-drawer][open],dialog[data-astro-cid-nu263dby][data-product-drawer].is-closing{animation:none}}dialog[data-astro-cid-zt6cssjd][data-review-dialog][open]{animation:.22s ease-out review-sheet-up}@keyframes review-sheet-up{0%{transform:translateY(100%)}to{transform:translateY(0)}}@media (width>=768px){dialog[data-astro-cid-zt6cssjd][data-review-dialog][open]{animation:.18s ease-out review-dialog-in}}@keyframes review-dialog-in{0%{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:.2s ease-in forwards review-sheet-down}@keyframes review-sheet-down{0%{transform:translateY(0)}to{transform:translateY(100%)}}@media (width>=768px){dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:.16s ease-in forwards review-dialog-out}}@keyframes review-dialog-out{0%{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.97)}}@media (prefers-reduced-motion:reduce){dialog[data-astro-cid-zt6cssjd][data-review-dialog][open],dialog[data-astro-cid-zt6cssjd][data-review-dialog].is-closing{animation:none}}\n"}],"routeData":{"route":"/t/[code]","isIndex":false,"type":"page","pattern":"^\\/t\\/([^/]+?)\\/?$","segments":[[{"content":"t","dynamic":false,"spread":false}],[{"content":"code","dynamic":true,"spread":false}]],"params":["code"],"component":"src/pages/t/[code].astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"external","src":"_astro/LanguageToggle.D7vTw4jQ.css"}],"routeData":{"route":"/","isIndex":true,"type":"page","pattern":"^\\/$","segments":[],"params":[],"component":"src/pages/index.astro","pathname":"/","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}}],"serverLike":true,"middlewareMode":"classic","base":"/","serverIslandRoutePrefix":"/_server-islands/","trailingSlash":"ignore","compressHTML":true,"componentMetadata":[["/src/pages/accept-invitation.astro",{"propagation":"none","containsHead":true}],["/src/pages/forgot-password.astro",{"propagation":"none","containsHead":true}],["/src/pages/login.astro",{"propagation":"none","containsHead":true}],["/src/pages/register.astro",{"propagation":"none","containsHead":true}],["/src/pages/reset-password.astro",{"propagation":"none","containsHead":true}],["/src/pages/dashboard/bills.astro",{"propagation":"none","containsHead":true}],["/src/pages/dashboard/bills/[billId]/receipt.astro",{"propagation":"none","containsHead":true}],["/src/pages/dashboard/categories.astro",{"propagation":"none","containsHead":true}],["/src/pages/dashboard/index.astro",{"propagation":"none","containsHead":true}],["/src/pages/dashboard/kitchen.astro",{"propagation":"none","containsHead":true}],["/src/pages/dashboard/orders.astro",{"propagation":"none","containsHead":true}],["/src/pages/dashboard/orders/[orderId].astro",{"propagation":"none","containsHead":true}],["/src/pages/dashboard/products.astro",{"propagation":"none","containsHead":true}],["/src/pages/dashboard/products/[id].astro",{"propagation":"none","containsHead":true}],["/src/pages/dashboard/products/new.astro",{"propagation":"none","containsHead":true}],["/src/pages/dashboard/reports.astro",{"propagation":"none","containsHead":true}],["/src/pages/dashboard/serving.astro",{"propagation":"none","containsHead":true}],["/src/pages/dashboard/settings.astro",{"propagation":"none","containsHead":true}],["/src/pages/dashboard/staff.astro",{"propagation":"none","containsHead":true}],["/src/pages/dashboard/subscription.astro",{"propagation":"none","containsHead":true}],["/src/pages/dashboard/tables.astro",{"propagation":"none","containsHead":true}],["/src/pages/t/[code].astro",{"propagation":"none","containsHead":true}],["/src/pages/t/[code]/cart.astro",{"propagation":"none","containsHead":true}],["/src/pages/t/[code]/checkout.astro",{"propagation":"none","containsHead":true}],["/src/pages/order/[slug].astro",{"propagation":"none","containsHead":true}],["/src/pages/order/[slug]/cart.astro",{"propagation":"none","containsHead":true}],["/src/pages/order/[slug]/checkout.astro",{"propagation":"none","containsHead":true}],["/src/pages/platform-admin/audit-logs.astro",{"propagation":"none","containsHead":true}],["/src/pages/platform-admin/index.astro",{"propagation":"none","containsHead":true}],["/src/pages/platform-admin/payments.astro",{"propagation":"none","containsHead":true}],["/src/pages/platform-admin/plans.astro",{"propagation":"none","containsHead":true}],["/src/pages/platform-admin/restaurants.astro",{"propagation":"none","containsHead":true}],["/src/pages/platform-admin/settings.astro",{"propagation":"none","containsHead":true}],["/src/pages/platform-admin/users.astro",{"propagation":"none","containsHead":true}],["/src/pages/404.astro",{"propagation":"none","containsHead":true}],["/src/pages/contact.astro",{"propagation":"none","containsHead":true}],["/src/pages/faq.astro",{"propagation":"none","containsHead":true}],["/src/pages/features.astro",{"propagation":"none","containsHead":true}],["/src/pages/how-it-works.astro",{"propagation":"none","containsHead":true}],["/src/pages/index.astro",{"propagation":"none","containsHead":true}],["/src/pages/menu/[slug].astro",{"propagation":"none","containsHead":true}],["/src/pages/orders/[number].astro",{"propagation":"none","containsHead":true}],["/src/pages/orders/[number]/receipt.astro",{"propagation":"none","containsHead":true}],["/src/pages/pricing.astro",{"propagation":"none","containsHead":true}],["/src/pages/public-menu.astro",{"propagation":"none","containsHead":true}],["/src/pages/reviews.astro",{"propagation":"none","containsHead":true}]],"renderers":[],"clientDirectives":[["idle","(function(){let e=(e,t)=>{let n=async()=>{await(await e())()},r=typeof t.value==`object`?t.value:void 0,i={timeout:r==null?void 0:r.timeout};`requestIdleCallback`in window?window.requestIdleCallback(n,i):setTimeout(n,i.timeout||200)};(self.Astro||(self.Astro={})).idle=e,window.dispatchEvent(new Event(`astro:idle`))})();"],["load","(function(){let e=async e=>{await(await e())()};(self.Astro||(self.Astro={})).load=e,window.dispatchEvent(new Event(`astro:load`))})();"],["media","(function(){let e=(e,t)=>{let n=async()=>{await(await e())()};if(t.value){let e=matchMedia(t.value);e.matches?n():e.addEventListener(`change`,n,{once:!0})}};(self.Astro||(self.Astro={})).media=e,window.dispatchEvent(new Event(`astro:media`))})();"],["only","(function(){let e=async e=>{await(await e())()};(self.Astro||(self.Astro={})).only=e,window.dispatchEvent(new Event(`astro:only`))})();"],["visible","(function(){let e=(e,t,n)=>{let r=async()=>{await(await e())()},i=typeof t.value==`object`?t.value:void 0,a={rootMargin:i==null?void 0:i.rootMargin},o=new IntersectionObserver(e=>{for(let t of e)if(t.isIntersecting){o.disconnect(),r();break}},a);for(let e of n.children)o.observe(e)};(self.Astro||(self.Astro={})).visible=e,window.dispatchEvent(new Event(`astro:visible`))})();"]],"entryModules":{"\u0000virtual:astro:middleware":"virtual_astro_middleware.mjs","\u0000virtual:astro:server-island-manifest":"chunks/_virtual_astro_server-island-manifest_BhTW5IeR.mjs","\u0000virtual:astro:session-driver":"chunks/_virtual_astro_session-driver_HzKX7Wn1.mjs","\u0000virtual:astro:actions/noop-entrypoint":"chunks/noop-entrypoint_CxXy0p4B.mjs","@astrojs/node/server.js":"entry.mjs","\u0000virtual:astro:page:src/pages/404@_@astro":"chunks/404_CjQLZQVW.mjs","\u0000virtual:astro:page:src/pages/storage/[...path]@_@ts":"chunks/_.._Bzi8yYw5.mjs","\u0000virtual:astro:page:src/pages/t/[code]@_@astro":"chunks/_code__DMspMNRO.mjs","\u0000virtual:astro:page:src/pages/dashboard/products/[id]@_@astro":"chunks/_id__DCLHJXy0.mjs","\u0000virtual:astro:page:src/pages/orders/[number]@_@astro":"chunks/_number__PR4rntMd.mjs","\u0000virtual:astro:page:src/pages/dashboard/orders/[orderId]@_@astro":"chunks/_orderId__BiMR5N1y.mjs","\u0000virtual:astro:page:src/pages/menu/[slug]@_@astro":"chunks/_slug__HjCUkH8Z.mjs","\u0000virtual:astro:page:src/pages/order/[slug]@_@astro":"chunks/_slug__ubHXZRZa.mjs","\u0000virtual:astro:page:src/pages/accept-invitation@_@astro":"chunks/accept-invitation_DVvIsN2P.mjs","\u0000virtual:astro:page:src/pages/api/invitations/accept@_@ts":"chunks/accept_DCPNNdxZ.mjs","\u0000virtual:astro:page:src/pages/api/staff/action@_@ts":"chunks/action_BJEMVqhq.mjs","\u0000virtual:astro:page:src/pages/api/orders/action@_@ts":"chunks/action_BVJ30WG3.mjs","\u0000virtual:astro:page:src/pages/api/billing/action@_@ts":"chunks/action_BdHnDTOM.mjs","\u0000virtual:astro:page:src/pages/api/menu/action@_@ts":"chunks/action_CNL3UmMt.mjs","\u0000virtual:astro:page:src/pages/api/platform/action@_@ts":"chunks/action_C_qCn6hQ.mjs","\u0000virtual:astro:page:src/pages/api/table-bills/action@_@ts":"chunks/action_ClvoqQLN.mjs","\u0000virtual:astro:page:src/pages/api/settings/action@_@ts":"chunks/action_Csxls1qS.mjs","\u0000virtual:astro:page:src/pages/api/tables/action@_@ts":"chunks/action_DL-LUlSU.mjs","\u0000virtual:astro:page:src/pages/api/order/action@_@ts":"chunks/action_DuE10Dsv.mjs","\u0000virtual:astro:page:src/pages/platform-admin/audit-logs@_@astro":"chunks/audit-logs_Bwrhxk8l.mjs","\u0000virtual:astro:page:src/pages/api/realtime/auth@_@ts":"chunks/auth_wXrLAMun.mjs","\u0000virtual:astro:page:src/pages/api/auth/availability@_@ts":"chunks/availability_BIvog5dh.mjs","\u0000virtual:astro:page:src/pages/dashboard/bills@_@astro":"chunks/bills_BcrgC2C1.mjs","\u0000virtual:astro:page:src/pages/api/cart/bootstrap@_@ts":"chunks/bootstrap_CBfdDPpB.mjs","\u0000virtual:astro:page:src/pages/t/[code]/cart@_@astro":"chunks/cart_6xJBloWQ.mjs","\u0000virtual:astro:page:src/pages/order/[slug]/cart@_@astro":"chunks/cart_CPLeuFY-.mjs","\u0000virtual:astro:page:src/pages/dashboard/categories@_@astro":"chunks/categories_BjfZMa5Y.mjs","\u0000virtual:astro:page:src/pages/order/[slug]/checkout@_@astro":"chunks/checkout_CGVFWdQp.mjs","\u0000virtual:astro:page:src/pages/t/[code]/checkout@_@astro":"chunks/checkout_NJx3VxAN.mjs","\u0000virtual:astro:page:src/pages/contact@_@astro":"chunks/contact_Dnlbatck.mjs","\u0000virtual:astro:page:src/pages/faq@_@astro":"chunks/faq_kl9O7WEI.mjs","\u0000virtual:astro:page:src/pages/features@_@astro":"chunks/features_BrwT2pv-.mjs","\u0000virtual:astro:page:src/pages/forgot-password@_@astro":"chunks/forgot-password_CCCpEclH.mjs","\u0000virtual:astro:page:src/pages/api/auth/forgot-password@_@ts":"chunks/forgot-password_F2Kx3VFM.mjs","\u0000virtual:astro:page:src/pages/how-it-works@_@astro":"chunks/how-it-works_Df-jv4JN.mjs","\u0000virtual:astro:page:src/pages/index@_@astro":"chunks/index_BXSJdIEP.mjs","\u0000virtual:astro:page:src/pages/platform-admin/index@_@astro":"chunks/index_CTRnsdAR.mjs","\u0000virtual:astro:page:src/pages/dashboard/index@_@astro":"chunks/index_D3HGoHho.mjs","\u0000virtual:astro:page:src/pages/dashboard/kitchen@_@astro":"chunks/kitchen_W-kKJkgk.mjs","\u0000virtual:astro:page:src/pages/login@_@astro":"chunks/login_9p_iNNGX.mjs","\u0000virtual:astro:page:src/pages/api/auth/login@_@ts":"chunks/login_D8u9wd9J.mjs","\u0000virtual:astro:page:src/pages/api/auth/logout@_@ts":"chunks/logout_D657GyuS.mjs","\u0000virtual:astro:page:src/pages/api/auth/me@_@ts":"chunks/me_ZNv92Q-5.mjs","\u0000virtual:astro:page:src/pages/dashboard/menu@_@astro":"chunks/menu_BPx_jvjf.mjs","\u0000virtual:astro:page:src/pages/dashboard/products/new@_@astro":"chunks/new_OKZMP0NK.mjs","\u0000virtual:astro:page:node_modules/astro/dist/assets/endpoint/node@_@js":"chunks/node_CNtoUULe.mjs","\u0000virtual:astro:page:src/pages/api/platform/notifications@_@ts":"chunks/notifications_D--0To2v.mjs","\u0000virtual:astro:page:src/pages/api/dashboard/notifications@_@ts":"chunks/notifications_DotCiCkU.mjs","\u0000virtual:astro:page:src/pages/api/dashboard/orders-count@_@ts":"chunks/orders-count_Cydp1IOo.mjs","\u0000virtual:astro:page:src/pages/dashboard/orders@_@astro":"chunks/orders_BM6R--OG.mjs","\u0000virtual:astro:page:src/pages/platform-admin/payments@_@astro":"chunks/payments_CcguAEio.mjs","\u0000virtual:astro:page:src/pages/api/platform/payments@_@ts":"chunks/payments_CwrsvVQf.mjs","\u0000virtual:astro:page:src/pages/api/platform/plans@_@ts":"chunks/plans_BhjKpy2v.mjs","\u0000virtual:astro:page:src/pages/platform-admin/plans@_@astro":"chunks/plans_CREcmvpL.mjs","\u0000virtual:astro:page:src/pages/pricing@_@astro":"chunks/pricing_CoMhe4Aa.mjs","\u0000virtual:astro:page:src/pages/dashboard/products@_@astro":"chunks/products_CdjWaMPS.mjs","\u0000virtual:astro:page:src/pages/public-menu@_@astro":"chunks/public-menu_BhHXCv4B.mjs","\u0000virtual:astro:page:src/pages/api/public/tables/[code]/qr@_@ts":"chunks/qr_ClO_Yczf.mjs","\u0000virtual:astro:page:src/pages/orders/[number]/receipt@_@astro":"chunks/receipt_BWwPq-US.mjs","\u0000virtual:astro:page:src/pages/dashboard/bills/[billId]/receipt@_@astro":"chunks/receipt_Bb9rMvbz.mjs","\u0000virtual:astro:page:src/pages/register@_@astro":"chunks/register_BzkQj7M0.mjs","\u0000virtual:astro:page:src/pages/api/auth/register@_@ts":"chunks/register_DsaCsab2.mjs","\u0000virtual:astro:page:src/pages/dashboard/reports@_@astro":"chunks/reports_DKJzpN5t.mjs","\u0000virtual:astro:page:src/pages/reset-password@_@astro":"chunks/reset-password_BGx5zCti.mjs","\u0000virtual:astro:page:src/pages/api/auth/reset-password@_@ts":"chunks/reset-password_Cs-rfyc_.mjs","\u0000virtual:astro:page:src/pages/platform-admin/restaurants@_@astro":"chunks/restaurants_DzVpJUim.mjs","\u0000virtual:astro:page:src/pages/api/menu/reviews@_@ts":"chunks/reviews_BKcA-ovJ.mjs","\u0000virtual:astro:page:src/pages/reviews@_@astro":"chunks/reviews_B_nZvFwX.mjs","\u0000virtual:astro:page:src/pages/api/order/reviews@_@ts":"chunks/reviews_CL8wDEpw.mjs","\u0000virtual:astro:page:src/pages/dashboard/serving@_@astro":"chunks/serving_ijSZ_1sx.mjs","\u0000virtual:astro:page:src/pages/platform-admin/settings@_@astro":"chunks/settings_BvfJ_8gx.mjs","\u0000virtual:astro:page:src/pages/dashboard/settings@_@astro":"chunks/settings_Cn4GSqHs.mjs","\u0000virtual:astro:page:src/pages/api/platform/settings@_@ts":"chunks/settings_DNNSuFs6.mjs","/node_modules/astro/dist/assets/services/sharp.js":"chunks/sharp_ClPIpFkZ.mjs","\u0000virtual:astro:page:src/pages/api/auth/slug@_@ts":"chunks/slug_BSwDIPby.mjs","\u0000virtual:astro:page:src/pages/dashboard/staff@_@astro":"chunks/staff_B0BcAt5v.mjs","\u0000virtual:astro:page:src/pages/dashboard/subscription@_@astro":"chunks/subscription_Cd-geBde.mjs","\u0000virtual:astro:page:src/pages/dashboard/tables@_@astro":"chunks/tables_C99H-XIp.mjs","\u0000virtual:astro:page:src/pages/api/orders/tracking@_@ts":"chunks/tracking_BzYS_DDj.mjs","\u0000virtual:astro:page:src/pages/api/realtime/user-auth@_@ts":"chunks/user-auth_ByBd7v9l.mjs","\u0000virtual:astro:page:src/pages/platform-admin/users@_@astro":"chunks/users_CyhEyiO-.mjs","\u0000virtual:astro:page:src/pages/api/platform/users@_@ts":"chunks/users_hqpUzoPs.mjs","\u0000virtual:astro:page:src/pages/api/dashboard/workflow-updates@_@ts":"chunks/workflow-updates_DMFPTTrX.mjs","\u0000virtual:astro:page:src/pages/api/orders/workflow@_@ts":"chunks/workflow_DaRcCw1s.mjs","/src/components/ConfirmModal.astro?astro&type=script&index=0&lang.ts":"_astro/ConfirmModal.astro_astro_type_script_index_0_lang.DYfF2a_4.js","/src/components/DashboardShell.astro?astro&type=script&index=0&lang.ts":"_astro/DashboardShell.astro_astro_type_script_index_0_lang.C4fSgoTc.js","/src/components/FormField.astro?astro&type=script&index=0&lang.ts":"_astro/FormField.astro_astro_type_script_index_0_lang.C45jl6b_.js","/src/components/LanguageToggle.astro?astro&type=script&index=0&lang.ts":"_astro/LanguageToggle.astro_astro_type_script_index_0_lang.DOD2Dl-u.js","/src/layouts/Layout.astro?astro&type=script&index=0&lang.ts":"_astro/Layout.astro_astro_type_script_index_0_lang.CATPzWsk.js","/src/components/OrderingPage.astro?astro&type=script&index=0&lang.ts":"_astro/OrderingPage.astro_astro_type_script_index_0_lang.DKY7Z2tp.js","/src/components/PlatformShell.astro?astro&type=script&index=0&lang.ts":"_astro/PlatformShell.astro_astro_type_script_index_0_lang.BSd8pqNY.js","/src/components/ProductDrawer.astro?astro&type=script&index=0&lang.ts":"_astro/ProductDrawer.astro_astro_type_script_index_0_lang.DbOdqm-i.js","/src/components/ProductForm.astro?astro&type=script&index=0&lang.ts":"_astro/ProductForm.astro_astro_type_script_index_0_lang.DK_MyZoA.js","/src/components/ThemeToggle.astro?astro&type=script&index=0&lang.ts":"_astro/ThemeToggle.astro_astro_type_script_index_0_lang.TSPXmKSp.js","/src/components/WorkflowLiveUpdates.astro?astro&type=script&index=0&lang.ts":"_astro/WorkflowLiveUpdates.astro_astro_type_script_index_0_lang.4APdypiv.js","/src/pages/dashboard/orders/[orderId].astro?astro&type=script&index=0&lang.ts":"_astro/_orderId_.astro_astro_type_script_index_0_lang.B4IoHerV.js","/src/pages/accept-invitation.astro?astro&type=script&index=0&lang.ts":"_astro/accept-invitation.astro_astro_type_script_index_0_lang.C6loy0q4.js","/src/pages/dashboard/bills.astro?astro&type=script&index=0&lang.ts":"_astro/bills.astro_astro_type_script_index_0_lang.RhY8-GRi.js","/src/pages/forgot-password.astro?astro&type=script&index=0&lang.ts":"_astro/forgot-password.astro_astro_type_script_index_0_lang.CLkBB3L-.js","/src/pages/login.astro?astro&type=script&index=0&lang.ts":"_astro/login.astro_astro_type_script_index_0_lang.DVyOhzTM.js","/src/pages/dashboard/orders.astro?astro&type=script&index=0&lang.ts":"_astro/orders.astro_astro_type_script_index_0_lang.Hr1tNPy-.js","/src/pages/dashboard/products.astro?astro&type=script&index=0&lang.ts":"_astro/products.astro_astro_type_script_index_0_lang.Dv_U9uZa.js","/src/pages/orders/[number]/receipt.astro?astro&type=script&index=0&lang.ts":"_astro/receipt.astro_astro_type_script_index_0_lang.CYFs0_3p.js","/src/pages/dashboard/bills/[billId]/receipt.astro?astro&type=script&index=0&lang.ts":"_astro/receipt.astro_astro_type_script_index_0_lang.DXr8CEC5.js","/src/pages/register.astro?astro&type=script&index=0&lang.ts":"_astro/register.astro_astro_type_script_index_0_lang.BbXJvMUh.js","/src/pages/dashboard/reports.astro?astro&type=script&index=0&lang.ts":"_astro/reports.astro_astro_type_script_index_0_lang.CdofYhRg.js","/src/pages/reset-password.astro?astro&type=script&index=0&lang.ts":"_astro/reset-password.astro_astro_type_script_index_0_lang.B0q-WOVG.js","/src/pages/dashboard/settings.astro?astro&type=script&index=0&lang.ts":"_astro/settings.astro_astro_type_script_index_0_lang.BGA-2p8v.js","/src/pages/platform-admin/settings.astro?astro&type=script&index=0&lang.ts":"_astro/settings.astro_astro_type_script_index_0_lang.DPG1AsxW.js","/src/pages/dashboard/staff.astro?astro&type=script&index=0&lang.ts":"_astro/staff.astro_astro_type_script_index_0_lang.CThooTO5.js","/src/pages/dashboard/subscription.astro?astro&type=script&index=0&lang.ts":"_astro/subscription.astro_astro_type_script_index_0_lang.BfS6Tf1O.js","/node_modules/laravel-echo/dist/echo.js":"_astro/echo.BYkHm7A4.js","/node_modules/pusher-js/dist/web/pusher.js":"_astro/pusher.Bt3RgMYP.js","/src/lib/realtime-client.ts":"_astro/realtime-client.BL5Rs4Vq.js","astro:scripts/before-hydration.js":""},"inlinedScripts":[["/src/components/ConfirmModal.astro?astro&type=script&index=0&lang.ts","var e=document.querySelector(`[data-confirm-modal]`);if(e){let t=e.querySelector(`[data-confirm-title]`),n=e.querySelector(`[data-confirm-message]`),r=e.querySelector(`[data-confirm-cancel]`),i=e.querySelector(`[data-confirm-submit]`),a=null,o=null,s=null,c=(c,l)=>{a=c,o=l,s=document.activeElement instanceof HTMLElement?document.activeElement:null;let u=c.dataset.confirmTitle||`Are you sure?`,d=c.dataset.confirm||``,f=c.dataset.confirmLabel||`Confirm`,p=c.dataset.confirmTone===\"default\"?`default`:`danger`;if(t&&(t.textContent=u),n&&(n.textContent=d),i){let e=p===\"default\";i.textContent=f,i.classList.toggle(`bg-error`,!e),i.classList.toggle(`hover:bg-error-deep`,!e),i.classList.toggle(`text-white`,!e),i.classList.toggle(`bg-primary`,e),i.classList.toggle(`hover:bg-primary-hover`,e),i.classList.toggle(`text-on-primary`,e)}e.classList.remove(`hidden`),e.classList.add(`flex`),e.setAttribute(`aria-hidden`,`false`),document.body.style.overflow=`hidden`,requestAnimationFrame(()=>r?.focus())},l=(t=!0)=>{e.classList.add(`hidden`),e.classList.remove(`flex`),e.setAttribute(`aria-hidden`,`true`),document.body.style.overflow=``,a=null,o=null,t&&s?.focus(),s=null};document.addEventListener(`submit`,e=>{let t=e.target;if(!(t instanceof HTMLFormElement))return;if(t.dataset.confirmBypass===`true`){delete t.dataset.confirmBypass;return}if(!t.dataset.confirm)return;e.preventDefault();let n=e.submitter instanceof HTMLElement?e.submitter:null;c(t,n)}),r?.addEventListener(`click`,()=>l()),e.addEventListener(`click`,t=>{t.target===e&&l()}),e.addEventListener(`click`,e=>{let t=e.target;if(!(t instanceof HTMLElement)||!t.closest(`[data-confirm-submit]`))return;let n=a,r=o;l(!1),n&&(n.dataset.confirmBypass=`true`,n.requestSubmit(r instanceof HTMLButtonElement?r:void 0))}),document.addEventListener(`keydown`,t=>{if(e.classList.contains(`hidden`))return;if(t.key===`Escape`){t.preventDefault(),l();return}if(t.key!==`Tab`)return;let n=Array.from(e.querySelectorAll(`button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex=\"-1\"])`)).filter(e=>e.offsetParent!==null);if(n.length===0){t.preventDefault();return}let r=n[0],i=n[n.length-1];t.shiftKey&&document.activeElement===r?(t.preventDefault(),i.focus()):!t.shiftKey&&document.activeElement===i&&(t.preventDefault(),r.focus())})}"],["/src/components/FormField.astro?astro&type=script&index=0&lang.ts","document.addEventListener(`submit`,e=>{let t=e.target;if(t instanceof HTMLFormElement&&t.noValidate)for(let e of t.querySelectorAll(`input:not([type=\"hidden\"]), select, textarea`))e.checkValidity()||e.setAttribute(`aria-invalid`,`true`)},!0);var e=e=>{let t=e.target;(t instanceof HTMLInputElement||t instanceof HTMLSelectElement||t instanceof HTMLTextAreaElement)&&t.getAttribute(`aria-invalid`)===`true`&&t.checkValidity()&&t.removeAttribute(`aria-invalid`)};document.addEventListener(`input`,e,!0),document.addEventListener(`change`,e,!0);"],["/src/layouts/Layout.astro?astro&type=script&index=0&lang.ts","var e=new URL(window.location.href),t=!1;for(let n of[`error`,`notice`,`error_field`,`error_section`])e.searchParams.has(n)&&(e.searchParams.delete(n),t=!0);t&&window.history.replaceState(window.history.state,``,`${e.pathname}${e.search}${e.hash}`);var n=document.getElementById(`nav-progress`);n&&(n.style.width=`0%`,n.style.transition=`width 6s cubic-bezier(0.1, 0.7, 0.3, 1), opacity 200ms ease-out`,document.addEventListener(`click`,e=>{if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;let t=e.target?.closest(`a`);if(!t||t.target&&t.target!==`_self`||t.hasAttribute(`download`))return;let r=t.getAttribute(`href`),i;if(!(!r||r.startsWith(`#`)||r.startsWith(`mailto:`)||r.startsWith(`tel:`))){try{i=new URL(r,window.location.href)}catch{return}i.origin===window.location.origin&&(i.pathname!==window.location.pathname||i.search!==window.location.search)&&(n.style.transition=`none`,n.style.width=`0%`,n.style.opacity=`1`,requestAnimationFrame(()=>{n.style.transition=`width 6s cubic-bezier(0.1, 0.7, 0.3, 1), opacity 200ms ease-out`,n.style.width=`85%`}))}}),window.addEventListener(`pageshow`,()=>{n.style.transition=`none`,n.style.width=`0%`,n.style.opacity=`0`}));"],["/src/components/ThemeToggle.astro?astro&type=script&index=0&lang.ts","var e=document.querySelectorAll(`[data-theme-toggle]`),t=document.documentElement.lang===`bn`,n=n=>{let r=n===`dark`,i=t?r?`লাইট মোডে পরিবর্তন করুন`:`ডার্ক মোডে পরিবর্তন করুন`:`Switch to ${r?`light`:`dark`} mode`;document.documentElement.dataset.theme=n;for(let t of e)t.setAttribute(`aria-label`,i),t.setAttribute(`aria-pressed`,String(r)),t.title=i,t.querySelector(`[data-theme-icon=\"light\"]`)?.classList.toggle(`hidden`,r),t.querySelector(`[data-theme-icon=\"dark\"]`)?.classList.toggle(`hidden`,!r)};n(document.documentElement.dataset.theme===`dark`?`dark`:`light`);for(let t of e)t.addEventListener(`click`,()=>{let e=document.documentElement.dataset.theme===`dark`?`light`:`dark`;n(e);try{localStorage.setItem(`amarmenu-theme`,e)}catch(e){console.error(`Unable to save the theme preference.`,e)}});"],["/src/pages/dashboard/orders/[orderId].astro?astro&type=script&index=0&lang.ts","var e=new URL(window.location.href),t=!1;for(let n of[`error`,`notice`])e.searchParams.has(n)&&(e.searchParams.delete(n),t=!0);t&&window.history.replaceState({},``,`${e.pathname}${e.search}${e.hash}`);"],["/src/pages/accept-invitation.astro?astro&type=script&index=0&lang.ts","var e=document.getElementById(`accept-invitation-form`),t=document.getElementById(`accept-invitation-message`),n=document.getElementById(`accept-invitation-submit`);function r(e,n){t&&(t.textContent=e,t.classList.remove(`hidden`,`border-error/20`,`bg-error/5`,`text-error`,`border-success/20`,`bg-success-soft/40`,`text-success-deep`),n===`error`?(t.classList.add(`border-error/20`,`bg-error/5`,`text-error`),t.setAttribute(`role`,`alert`)):(t.classList.add(`border-success/20`,`bg-success-soft/40`,`text-success-deep`),t.setAttribute(`role`,`status`)))}e?.addEventListener(`submit`,async t=>{t.preventDefault();let i=new FormData(e);n&&(n.disabled=!0,n.textContent=e.dataset.busyText||``);try{let t=await fetch(`/api/invitations/accept`,{method:`POST`,headers:{\"Content-Type\":`application/json`},body:JSON.stringify({token:i.get(`token`)})}),n=await t.json().catch(()=>null);if(!t.ok){let t=String(n?.errors?.[0]?.message||e.dataset.genericError||``);r(n?.errors?.[0]?.code===`invalid_invitation`&&e.dataset.invalidText||t,`error`);return}r(e.dataset.successText||``,`success`),window.location.assign(`/dashboard`)}catch{r(e.dataset.genericError||``,`error`)}finally{n&&(n.disabled=!1,n.textContent=e.dataset.submitText||``)}});"],["/src/pages/dashboard/bills.astro?astro&type=script&index=0&lang.ts","var e=new URL(window.location.href),t=!1;for(let n of[`error`,`notice`,`error_field`])e.searchParams.has(n)&&(e.searchParams.delete(n),t=!0);t&&window.history.replaceState({},``,`${e.pathname}${e.search}${e.hash}`);"],["/src/pages/forgot-password.astro?astro&type=script&index=0&lang.ts","var e=document.getElementById(`forgot-form`),t=document.getElementById(`forgot-message`),n=document.getElementById(`forgot-submit`),r=document.documentElement.lang===`bn`;function i(e,n){t&&(t.textContent=e,t.classList.remove(`hidden`,`border-error/20`,`bg-error/5`,`text-error`,`border-success/20`,`bg-success-soft/40`,`text-success-deep`),n===`error`?t.classList.add(`border-error/20`,`bg-error/5`,`text-error`):t.classList.add(`border-success/20`,`bg-success-soft/40`,`text-success-deep`))}e?.addEventListener(`submit`,async a=>{a.preventDefault(),n&&(n.disabled=!0,n.textContent=r?`পাঠানো হচ্ছে...`:`Sending...`),t&&t.classList.add(`hidden`);let o=new FormData(e);try{let t=await fetch(`/api/auth/forgot-password`,{method:`POST`,headers:{\"Content-Type\":`application/json`},body:JSON.stringify({email:o.get(`email`)})}),n=await t.json().catch(()=>null);t.ok?(i(r?`এই ইমেইল দিয়ে অ্যাকাউন্ট থাকলে রিসেট লিংক পাঠানো হয়েছে।`:n?.data?.message||`If the email exists, a reset link has been sent.`,`success`),e.reset()):i(r?`রিসেট লিংক পাঠানো যায়নি। আবার চেষ্টা করুন।`:n?.errors?.[0]?.message||`Could not send the reset link. Please try again.`,`error`)}catch{i(r?`রিসেট লিংক পাঠানো যায়নি। আবার চেষ্টা করুন।`:`Could not send the reset link. Please try again.`,`error`)}finally{n&&(n.disabled=!1,n.textContent=r?`রিসেট লিংক পাঠান`:`Send reset link`)}});"],["/src/pages/login.astro?astro&type=script&index=0&lang.ts","var e=document.getElementById(`login-form`),t=document.getElementById(`login-error`),n=document.getElementById(`login-submit`),r=document.getElementById(`login-password`),i=document.getElementById(`toggle-password`),a=document.getElementById(`password-eye`),o=document.getElementById(`password-eye-off`),s=document.documentElement.lang===`bn`,c=s?`সাইন ইন`:`Sign in`,l=s?`সাইন ইন হচ্ছে...`:`Signing in...`;i?.addEventListener(`click`,()=>{if(!r)return;let e=r.type===`password`;r.type=e?`text`:`password`,i.setAttribute(`aria-label`,e?s?`পাসওয়ার্ড লুকান`:`Hide password`:s?`পাসওয়ার্ড দেখুন`:`Show password`),i.setAttribute(`aria-pressed`,String(e)),a?.classList.toggle(`hidden`,e),o?.classList.toggle(`hidden`,!e)}),e?.addEventListener(`submit`,async r=>{r.preventDefault(),n&&(n.disabled=!0,n.textContent=l),t&&t.classList.add(`hidden`);let i=new FormData(e),a=await fetch(`/api/auth/login`,{method:`POST`,headers:{\"Content-Type\":`application/json`},body:JSON.stringify({username:i.get(`username`),password:i.get(`password`)})}),o=await a.json().catch(()=>null);if(n&&(n.disabled=!1,n.textContent=c),!a.ok){t&&(t.textContent=o?.errors?.[0]?.message||(s?`লগ ইন করা যায়নি।`:`Login failed.`),t.classList.remove(`hidden`));return}let u=e.dataset.next||`/dashboard`;window.location.assign(u)});"],["/src/pages/dashboard/orders.astro?astro&type=script&index=0&lang.ts","var e=document.querySelector(`form[action=\"/dashboard/orders\"]`),t=document.getElementById(`order-status`),n=document.getElementById(`order-type`);t?.addEventListener(`change`,()=>e?.requestSubmit()),n?.addEventListener(`change`,()=>e?.requestSubmit());"],["/src/pages/dashboard/products.astro?astro&type=script&index=0&lang.ts","var e=document.documentElement.lang===`bn`,t=document.getElementById(`product-reviews-dialog`),n=t?.querySelector(`[data-review-close]`),r=t?.querySelector(`[data-review-product-name]`),i=t?.querySelector(`[data-review-status]`),a=t?.querySelector(`[data-review-list]`),o=t?.querySelector(`[data-review-pagination]`),s=document.getElementById(`review-labels`),c=null;function l(e){return s?.dataset[e]??``}function u(e,t=!1){i&&(i.textContent=e,i.setAttribute(`role`,t?`alert`:`status`))}function d(t,n,r){if(!a||!o)return;a.replaceChildren(),o.replaceChildren(),u(``),t.length===0&&u(l(`noReviews`));let i=e?`bn-BD`:`en-BD`;for(let e of t){let t=document.createElement(`li`);t.className=`rounded-sm border border-hairline bg-elevated px-3 py-3`;let n=document.createElement(`div`);n.className=`flex flex-wrap items-center justify-between gap-2`;let r=document.createElement(`strong`);r.className=`font-medium text-ink`,r.textContent=e.reviewer_name?.trim()||l(`anonymousGuest`);let o=document.createElement(`span`);if(o.className=`font-mono text-sm text-ink`,o.textContent=`${l(`rating`)}: ${Number(e.rating).toFixed(1)} / 5`,n.append(r,o),t.append(n),e.created_at){let n=document.createElement(`p`);n.className=`mt-1 text-xs text-mute`,n.textContent=new Intl.DateTimeFormat(i,{dateStyle:`medium`,timeStyle:`short`}).format(new Date(e.created_at)),t.append(n)}let s=document.createElement(`p`);s.className=`mt-2 whitespace-pre-wrap text-sm text-body`,s.textContent=e.comment?.trim()||l(`noComment`),t.append(s),a.append(t)}let s=(e,t)=>{if(!t)return;let n=document.createElement(`button`);n.type=`button`,n.className=`rounded-sm border border-hairline bg-elevated px-3 py-1.5 text-sm text-ink hover:bg-canvas`,n.textContent=e,n.addEventListener(`click`,()=>void f(r,t)),o.append(n)};s(l(`previous`),n.prev_cursor),s(l(`next`),n.next_cursor)}async function f(e,n=null){if(!t||!a||!o)return;c?.abort();let r=new AbortController;c=r,a.replaceChildren(),o.replaceChildren(),u(l(`loading`));let i=new URLSearchParams({restaurant:t.dataset.restaurantId??``,product:e});n&&i.set(`cursor`,n);try{let t=await fetch(`/api/menu/reviews?${i.toString()}`,{signal:r.signal}),n=await t.json();if(c!==r)return;if(!t.ok||!n.data||!n.meta){u(l(`loadError`),!0);return}d(n.data,n.meta,e)}catch{r.signal.aborted||u(l(`loadError`),!0)}finally{c===r&&(c=null)}}document.querySelectorAll(`[data-review-open]`).forEach(e=>{e.addEventListener(`click`,()=>{let n=e.dataset.productId??``;n&&t&&(r&&(r.textContent=e.dataset.productName??``),t.open||t.showModal(),f(n))})}),n?.addEventListener(`click`,()=>t?.close()),t?.addEventListener(`close`,()=>{c?.abort(),c=null});"],["/src/pages/orders/[number]/receipt.astro?astro&type=script&index=0&lang.ts","document.getElementById(`print-receipt`)?.addEventListener(`click`,()=>window.print());"],["/src/pages/dashboard/bills/[billId]/receipt.astro?astro&type=script&index=0&lang.ts","document.getElementById(`print-bill-receipt`)?.addEventListener(`click`,()=>window.print());"],["/src/pages/dashboard/reports.astro?astro&type=script&index=0&lang.ts","var e=document.getElementById(`export-csv`),t=document.getElementById(`report-csv`);e?.addEventListener(`click`,()=>{let e=t?.textContent?JSON.parse(t.textContent):``;if(!e)return;let n=new Blob([e],{type:`text/csv;charset=utf-8;`}),r=URL.createObjectURL(n),i=document.createElement(`a`);i.href=r,i.download=`amarmenu-financial-summary.csv`,i.click(),URL.revokeObjectURL(r)});"],["/src/pages/reset-password.astro?astro&type=script&index=0&lang.ts","var e=document.getElementById(`reset-form`),t=document.getElementById(`reset-message`),n=document.getElementById(`reset-submit`),r=document.getElementById(`reset-password`),i=document.getElementById(`reset-password-confirmation`),a=new Map;if(r){let e=document.getElementById(`reset-password-error`);e&&a.set(`password`,{input:r,error:e})}if(i){let e=document.getElementById(`reset-password-confirmation-error`);e&&a.set(`password_confirmation`,{input:i,error:e})}function o(e,t){let n=a.get(e);return n?(n.input.setAttribute(`aria-invalid`,`true`),n.error.textContent=t,n.error.classList.remove(`hidden`),!0):!1}function s(e,n){t&&(t.textContent=e,t.classList.remove(`hidden`,`border-error/20`,`bg-error/5`,`text-error`,`border-success/20`,`bg-success-soft/40`,`text-success-deep`),n===`error`?(t.classList.add(`border-error/20`,`bg-error/5`,`text-error`),t.setAttribute(`role`,`alert`)):(t.classList.add(`border-success/20`,`bg-success-soft/40`,`text-success-deep`),t.setAttribute(`role`,`status`)))}e?.addEventListener(`submit`,async c=>{if(c.preventDefault(),function(){for(let{input:e,error:t}of a.values())e.removeAttribute(`aria-invalid`),t.textContent=``,t.classList.add(`hidden`);t?.classList.add(`hidden`)}(),!r||!i)return;if(r.value.length<8){o(`password`,e.dataset.passwordTooShort||``);return}if(r.value!==i.value){o(`password_confirmation`,e.dataset.passwordMismatch||``);return}n&&(n.disabled=!0,n.textContent=e.dataset.busyText||``);let l=new FormData(e);try{let t=await fetch(`/api/auth/reset-password`,{method:`POST`,headers:{\"Content-Type\":`application/json`},body:JSON.stringify({token:l.get(`token`),email:l.get(`email`),password:l.get(`password`),password_confirmation:l.get(`password_confirmation`)})}),n=await t.json().catch(()=>null);if(t.ok)s(e.dataset.successText||``,`success`),e.reset();else{let t=n?.errors?.[0],a=String(t?.field||``),c=String(t?.message||e.dataset.genericError||``);o(a,c)||s(t?.code===`invalid_reset_token`&&e.dataset.invalidText||c,`error`),r.value=``,i.value=``}}catch{s(e.dataset.genericError||``,`error`)}finally{n&&(n.disabled=!1,n.textContent=e.dataset.submitText||``)}});"],["/src/pages/dashboard/settings.astro?astro&type=script&index=0&lang.ts","var e=new URL(window.location.href);(e.searchParams.has(`error`)||e.searchParams.has(`notice`))&&(e.searchParams.delete(`error`),e.searchParams.delete(`error_field`),e.searchParams.delete(`form`),e.searchParams.delete(`notice`),window.history.replaceState({},``,`${e.pathname}${e.search}${e.hash}`));var t=(e,t,n)=>{let r=document.querySelector(e),i=document.querySelector(t);if(!r||!i)return;let a=null;r.addEventListener(`change`,()=>{a&&URL.revokeObjectURL(a),a=null,i.replaceChildren();let e=r.files?.[0];if(!e)return;a=URL.createObjectURL(e);let t=document.createElement(`img`);t.src=a,t.alt=r.dataset.previewAlt??``,t.className=n,i.append(t)})};t(`[data-settings-logo]`,`[data-settings-logo-selected]`,`h-16 w-16 rounded-sm border border-hairline object-cover`),t(`[data-settings-cover]`,`[data-settings-cover-selected]`,`h-24 w-60 max-w-full rounded-sm border border-hairline object-cover`);"],["/src/pages/platform-admin/settings.astro?astro&type=script&index=0&lang.ts","function e(e,t){return t===`digits`?e.replace(/[^0-9]/g,``):e.replace(/[^a-z]/gi,``).toUpperCase()}document.querySelectorAll(`[data-input-filter]`).forEach(t=>{let n=t.dataset.inputFilter;(n===`digits`||n===`letters`)&&t.addEventListener(`input`,()=>{let r=t.selectionStart,i=r===null?null:e(t.value.slice(0,r),n),a=e(t.value,n);a!==t.value&&(t.value=a,i!==null&&t.setSelectionRange(i.length,i.length))})});var t=document.querySelector(`[name=\"payment_instructions\"]`),n=document.querySelector(`[data-payment-instructions-counter]`),r=document.querySelector(`[data-payment-instructions-warning]`),i=n?.dataset.template,a=()=>{if(!t||!n||!i)return;let e=function(e){let t=Array.from(e).length;return{count:t,exceeded:t>2e3}}(t.value);n.textContent=i.replace(`{count}`,String(e.count)),n.classList.toggle(`text-error`,e.exceeded),n.classList.toggle(`text-mute`,!e.exceeded),r&&(r.hidden=!e.exceeded)};t?.addEventListener(`input`,a),a();var o=document.querySelector(`[data-payment-settings]`);if(o){let e=o.querySelectorAll(`input:not([type=\"hidden\"])[name], textarea[name]`),t=o.querySelector(`button[type=\"submit\"], button:not([type])`),n=o.querySelector(`[data-payment-empty-hint]`),r=o.dataset.hasConfiguredAccounts===`true`,i=()=>{let i=Array.from(e).some(e=>e.value.trim()!==``),a=r||i;t&&(t.disabled=!a),n&&(n.hidden=a)};o.addEventListener(`input`,i),o.addEventListener(`change`,i),i()}"],["/src/pages/dashboard/staff.astro?astro&type=script&index=0&lang.ts","var e=new URL(window.location.href);for(let t of[`error`,`error_field`,`notice`,`draft`])e.searchParams.delete(t);e.href!==window.location.href&&window.history.replaceState({},``,e);"],["/src/pages/dashboard/subscription.astro?astro&type=script&index=0&lang.ts","var e=document.querySelector(`[data-billing-plan]`),t=document.querySelector(`[data-billing-amount]`);e&&t&&e.addEventListener(`change`,()=>{let n=e.selectedOptions[0]?.dataset.price;n&&(t.value=n)});var n=document.querySelector(`[data-payment-method]`),r=document.querySelectorAll(`[data-payment-details]`),i=()=>{n&&r.forEach(e=>{e.hidden=e.dataset.paymentDetails!==n.value})};n&&(n.addEventListener(`change`,i),i());var a=document.querySelector(`[data-subscription-payment-form]`),o=a?.querySelector(`[data-payment-submit]`),s=o?.querySelector(`[data-payment-submit-label]`),c=o?.querySelector(`[data-payment-submit-spinner]`);if(a&&o&&s&&c){let e=function(e,t,n){let r=!1,i=t.disabled;return e.addEventListener(`submit`,e=>{r?e.preventDefault():(r=!0,t.disabled=!0,n())}),()=>{r=!1,t.disabled=i}}(a,o,()=>{a.dataset.submitting=`true`,o.setAttribute(`aria-busy`,`true`),s.textContent=o.dataset.submittingLabel??s.textContent,c.classList.remove(`hidden`)});window.addEventListener(`pageshow`,t=>{t.persisted&&a.dataset.submitting===`true`&&(e(),delete a.dataset.submitting,o.removeAttribute(`aria-busy`),s.textContent=o.dataset.idleLabel??s.textContent,c.classList.add(`hidden`))})}"]],"assets":["/_astro/DashboardShell.astro_astro_type_script_index_0_lang.C4fSgoTc.js","/_astro/LanguageToggle.D7vTw4jQ.css","/_astro/LanguageToggle.astro_astro_type_script_index_0_lang.DOD2Dl-u.js","/_astro/OrderingPage.astro_astro_type_script_index_0_lang.DKY7Z2tp.js","/_astro/PlatformShell.astro_astro_type_script_index_0_lang.BSd8pqNY.js","/_astro/ProductDrawer.astro_astro_type_script_index_0_lang.DbOdqm-i.js","/_astro/ProductForm.astro_astro_type_script_index_0_lang.DK_MyZoA.js","/_astro/WorkflowLiveUpdates.astro_astro_type_script_index_0_lang.4APdypiv.js","/_astro/echo.BYkHm7A4.js","/_astro/geist-cyrillic-ext-wght-normal.DjL33-gN.woff2","/_astro/geist-cyrillic-wght-normal.BEAKL7Jp.woff2","/_astro/geist-latin-ext-wght-normal.DC-KSUi6.woff2","/_astro/geist-latin-wght-normal.BgDaEnEv.woff2","/_astro/geist-mono-cyrillic-ext-wght-normal.X_5orZeX.woff2","/_astro/geist-mono-cyrillic-wght-normal.DiZS0aHC.woff2","/_astro/geist-mono-latin-ext-wght-normal.Bwz-egvJ.woff2","/_astro/geist-mono-latin-wght-normal.XN7g48iV.woff2","/_astro/geist-mono-symbols2-wght-normal.CO5SzqOn.woff2","/_astro/geist-mono-vietnamese-wght-normal.DadHysG0.woff2","/_astro/geist-vietnamese-wght-normal.6IgcOCM7.woff2","/_astro/i18n.BwNmKq1w.js","/_astro/pusher.Bt3RgMYP.js","/_astro/realtime-client.BL5Rs4Vq.js","/_astro/register.astro_astro_type_script_index_0_lang.BbXJvMUh.js","/file.svg","/globe.svg","/next.svg","/vercel.svg","/window.svg"],"buildFormat":"directory","checkOrigin":true,"actionBodySizeLimit":1048576,"serverIslandBodySizeLimit":1048576,"allowedDomains":[],"key":"W7QTApZOLd+626WkFZr1cuJXRbD+cmgcDivebTC1kXs=","sessionConfig":{"driver":"unstorage/drivers/fs-lite","options":{"base":"node_modules/.astro/sessions"}},"image":{},"devToolbar":{"enabled":false,"debugInfoOutput":""},"logLevel":"info","shouldInjectCspMetaTags":false,"absoluteServerDir":"file:///app/dist/server/"}, void 0, import.meta.url);
var manifestRoutes = _manifest.routes;
var manifest = Object.assign(_manifest, {
	renderers,
	actions: () => import("./chunks/noop-entrypoint_CxXy0p4B.mjs"),
	middleware: () => import("./virtual_astro_middleware.mjs"),
	sessionDriver: () => import("./chunks/_virtual_astro_session-driver_HzKX7Wn1.mjs"),
	serverIslandMappings: () => import("./chunks/_virtual_astro_server-island-manifest_BhTW5IeR.mjs"),
	routes: manifestRoutes,
	pageMap
});
/**
* The ambient manifest: the explicitly registered one, else the virtual
* module's. Throws lazily when neither is available, so merely importing a
* module that uses this never fails — only actually handling a request does.
*/
function getAmbientManifest() {
	const manifest$1 = manifest;
	if (!manifest$1) throw new AstroError(NoManifestAvailable);
	return manifest$1;
}
// node_modules/astro/dist/core/app/render-options.js
/**
* Symbol used to attach `ResolvedRenderOptions` to a `Request` object so
* that they can flow through the `FetchHandler` signature (which only takes
* a request) into the request handler chain. This is an internal implementation
* detail between `BaseApp` and the default handler pipeline.
*/
var renderOptionsSymbol = Symbol.for("astro.renderOptions");
/**
* Reads `ResolvedRenderOptions` that were attached to a request via
* `renderOptionsSymbol`. Returns `undefined` if no options are attached.
*/
function getRenderOptions(request) {
	return Reflect.get(request, renderOptionsSymbol);
}
/**
* Attaches `ResolvedRenderOptions` to a request via `renderOptionsSymbol` so
* that downstream handlers can read them.
*/
function setRenderOptions(request, options) {
	Reflect.set(request, renderOptionsSymbol, options);
}
// node_modules/astro/dist/core/app/origin-check.js
/**
* Content types that can be passed when sending a request via a form
*
* https://developer.mozilla.org/en-US/docs/Web/API/HTMLFormElement/enctype
* @private
*/
var FORM_CONTENT_TYPES = [
	"application/x-www-form-urlencoded",
	"multipart/form-data",
	"text/plain"
];
var SAFE_METHODS = [
	"GET",
	"HEAD",
	"OPTIONS"
];
/**
* Determines whether a request should be rejected because it is a cross-site
* submission for a route rendered on demand.
*
* This encapsulates the shared logic used by both the origin-check middleware
* and the Astro Actions dispatch, so the check is applied consistently
* regardless of where the request is handled.
*
* @private
*/
function isForbiddenCrossOriginRequest(request, url, isPrerendered) {
	if (isPrerendered) return false;
	if (SAFE_METHODS.includes(request.method)) return false;
	const contentType = request.headers.get("content-type");
	if (contentType && !hasFormLikeHeader(contentType)) return false;
	switch (request.headers.get("sec-fetch-site")) {
		case "":
		case null: break;
		case "same-origin":
		case "none": return false;
		default: return true;
	}
	const origin = request.headers.get("origin");
	if (!origin) return false;
	return origin !== url.origin;
}
/**
* Builds the 403 response returned when a cross-site submission is rejected.
*
* @private
*/
function createCrossOriginForbiddenResponse(request) {
	return new Response(`Cross-site ${request.method} form submissions are forbidden`, { status: 403 });
}
/**
* Returns middleware that rejects cross-origin form submissions.
*
* @private
*/
function createOriginCheckMiddleware() {
	return defineMiddleware((context, next) => {
		const { request, url, isPrerendered } = context;
		if (isForbiddenCrossOriginRequest(request, url, isPrerendered)) return createCrossOriginForbiddenResponse(request);
		return next();
	});
}
function hasFormLikeHeader(contentType) {
	if (contentType) {
		for (const FORM_CONTENT_TYPE of FORM_CONTENT_TYPES) if (contentType.toLowerCase().includes(FORM_CONTENT_TYPE)) return true;
	}
	return false;
}
// node_modules/astro/dist/core/fetch/features.js
/**
* Bit flags for features that handler functions register as "used" when a
* custom `src/fetch.ts` fetch handler is in play. After the first request
* (dev) or at runtime (prod SSR), we compare against the manifest to warn
* about features the user configured but forgot to include in their custom
* fetch handler.
*/
var FetchFeatures = {
	redirects: 1,
	sessions: 2,
	actions: 4,
	middleware: 8,
	i18n: 16,
	cache: 32
};
/** All feature bits ORed together. Keep next to `FetchFeatures` so
*  new flags are hard to forget. */
var ALL_FETCH_FEATURES = FetchFeatures.redirects | FetchFeatures.sessions | FetchFeatures.actions | FetchFeatures.middleware | FetchFeatures.i18n | FetchFeatures.cache;
var usedFeatures = /* @__PURE__ */ new WeakMap();
/** ORs a feature bit into the manifest's used-features bitmask. */
function markFeatureUsed(manifest, feature) {
	const entry = usedFeatures.get(manifest);
	if (entry) entry.bits |= feature;
	else usedFeatures.set(manifest, { bits: feature });
}
/** The used-features bitmask for a manifest; `0` when nothing was marked. */
function getUsedFeatures(manifest) {
	return usedFeatures.get(manifest)?.bits ?? 0;
}
// node_modules/astro/dist/core/routing/invalid-encoding.js
/**
* Returns an empty `400 Bad Request` response when the request path was
* encoded too many times to fully decode, or is not valid percent-encoded
* UTF-8 (`state.invalidEncoding`), or `undefined` otherwise.
*
* Every entry point that routes the request or runs middleware calls this
* first, so composable pipelines reject the request the same way
* `handleRequest` does regardless of which handlers they include.
*/
function rejectInvalidEncoding(state) {
	if (state.invalidEncoding) return new Response(null, {
		status: 400,
		statusText: "Bad Request"
	});
}
// node_modules/astro/dist/actions/consts.js
var ACTION_QUERY_PARAMS = {
	actionName: "_action",
	actionPayload: "_astroActionPayload"
};
// node_modules/astro/dist/actions/runtime/client.js
var codeToStatusMap = {
	BAD_REQUEST: 400,
	UNAUTHORIZED: 401,
	PAYMENT_REQUIRED: 402,
	FORBIDDEN: 403,
	NOT_FOUND: 404,
	METHOD_NOT_ALLOWED: 405,
	NOT_ACCEPTABLE: 406,
	PROXY_AUTHENTICATION_REQUIRED: 407,
	REQUEST_TIMEOUT: 408,
	CONFLICT: 409,
	GONE: 410,
	LENGTH_REQUIRED: 411,
	PRECONDITION_FAILED: 412,
	CONTENT_TOO_LARGE: 413,
	URI_TOO_LONG: 414,
	UNSUPPORTED_MEDIA_TYPE: 415,
	RANGE_NOT_SATISFIABLE: 416,
	EXPECTATION_FAILED: 417,
	MISDIRECTED_REQUEST: 421,
	UNPROCESSABLE_CONTENT: 422,
	LOCKED: 423,
	FAILED_DEPENDENCY: 424,
	TOO_EARLY: 425,
	UPGRADE_REQUIRED: 426,
	PRECONDITION_REQUIRED: 428,
	TOO_MANY_REQUESTS: 429,
	REQUEST_HEADER_FIELDS_TOO_LARGE: 431,
	UNAVAILABLE_FOR_LEGAL_REASONS: 451,
	INTERNAL_SERVER_ERROR: 500,
	NOT_IMPLEMENTED: 501,
	BAD_GATEWAY: 502,
	SERVICE_UNAVAILABLE: 503,
	GATEWAY_TIMEOUT: 504,
	HTTP_VERSION_NOT_SUPPORTED: 505,
	VARIANT_ALSO_NEGOTIATES: 506,
	INSUFFICIENT_STORAGE: 507,
	LOOP_DETECTED: 508,
	NETWORK_AUTHENTICATION_REQUIRED: 511
};
var statusToCodeMap = Object.fromEntries(Object.entries(codeToStatusMap).map(([key, value]) => [value, key]));
var ActionError = class ActionError extends Error {
	type = "AstroActionError";
	code = "INTERNAL_SERVER_ERROR";
	status = 500;
	constructor(params) {
		super(params.message);
		this.code = params.code;
		this.status = ActionError.codeToStatus(params.code);
		if (params.stack) this.stack = params.stack;
	}
	static codeToStatus(code) {
		return codeToStatusMap[code];
	}
	static statusToCode(status) {
		return statusToCodeMap[status] ?? "INTERNAL_SERVER_ERROR";
	}
	static fromJson(body) {
		if (isInputError(body)) return new ActionInputError(body.issues);
		if (isActionError(body)) return new ActionError(body);
		return new ActionError({ code: "INTERNAL_SERVER_ERROR" });
	}
};
function isActionError(error) {
	return typeof error === "object" && error != null && "type" in error && error.type === "AstroActionError";
}
function isInputError(error) {
	return typeof error === "object" && error != null && "type" in error && error.type === "AstroActionInputError" && "issues" in error && Array.isArray(error.issues);
}
var ActionInputError = class extends ActionError {
	type = "AstroActionInputError";
	issues;
	fields;
	constructor(issues) {
		super({
			message: `Failed to validate: ${JSON.stringify(issues, null, 2)}`,
			code: "BAD_REQUEST"
		});
		this.issues = issues;
		this.fields = {};
		for (const issue of issues) if (issue.path.length > 0) {
			const key = issue.path[0].toString();
			this.fields[key] ??= [];
			this.fields[key]?.push(issue.message);
		}
	}
};
function deserializeActionResult(res) {
	if (res.type === "error") {
		let json;
		try {
			json = JSON.parse(res.body);
		} catch {
			return {
				data: void 0,
				error: new ActionError({
					message: res.body,
					code: "INTERNAL_SERVER_ERROR"
				})
			};
		}
		if (Object.assign({
			"ASSETS_PREFIX": void 0,
			"BASE_URL": "/",
			"DEV": false,
			"MODE": "production",
			"PROD": true,
			"SITE": void 0,
			"SSR": true
		}, {})?.PROD) return {
			error: ActionError.fromJson(json),
			data: void 0
		};
		else {
			const error = ActionError.fromJson(json);
			error.stack = actionResultErrorStack.get();
			return {
				error,
				data: void 0
			};
		}
	}
	if (res.type === "empty") return {
		data: void 0,
		error: void 0
	};
	return {
		data: parse(res.body, { URL: (href) => new URL(href) }),
		error: void 0
	};
}
var actionResultErrorStack = (function actionResultErrorStackFn() {
	let errorStack;
	return {
		set(stack) {
			errorStack = stack;
		},
		get() {
			return errorStack;
		}
	};
})();
function getActionQueryString(name) {
	return `?${new URLSearchParams({ [ACTION_QUERY_PARAMS.actionName]: name }).toString()}`;
}
var ENCODED_DOT = "%2E";
/**
* Encodes one key of an action path. Dots are encoded so that a key containing `.` is not
* read as a nested action. This is the only encoding the server accepts for an action path.
*/
function encodeActionPathKey(key) {
	return encodeURIComponent(key).replaceAll(".", ENCODED_DOT);
}
// node_modules/astro/dist/actions/utils.js
function hasActionPayload(locals) {
	return "_actionPayload" in locals;
}
function createGetActionResult(locals) {
	return (actionFn) => {
		if (!hasActionPayload(locals) || actionFn.toString() !== getActionQueryString(locals._actionPayload.actionName)) return;
		return deserializeActionResult(locals._actionPayload.actionResult);
	};
}
function createCallAction(context) {
	return (baseAction, input) => {
		Reflect.set(context, ACTION_API_CONTEXT_SYMBOL, true);
		return baseAction.bind(context)(input);
	};
}
// node_modules/astro/dist/core/cookies/cookies.js
var DELETED_EXPIRATION = /* @__PURE__ */ new Date(0);
var DELETED_VALUE = "deleted";
var responseSentSymbol = Symbol.for("astro.responseSent");
var identity = (value) => value;
var AstroCookie = class {
	value;
	constructor(value) {
		this.value = value;
	}
	json() {
		if (this.value === void 0) throw new Error(`Cannot convert undefined to an object.`);
		return JSON.parse(this.value);
	}
	number() {
		return Number(this.value);
	}
	boolean() {
		if (this.value === "false") return false;
		if (this.value === "0") return false;
		return Boolean(this.value);
	}
};
var AstroCookies = class {
	#request;
	#requestValues;
	#outgoing;
	#consumed;
	#logger;
	constructor(request, logger) {
		this.#request = request;
		this.#requestValues = null;
		this.#outgoing = null;
		this.#consumed = false;
		this.#logger = logger;
	}
	/**
	* Astro.cookies.delete(key) is used to delete a cookie. Using this method will result
	* in a Set-Cookie header added to the response.
	* @param key The cookie to delete
	* @param options Options related to this deletion, such as the path of the cookie.
	*/
	delete(key, options) {
		this.#ensureOutgoingMap().set(key, [
			DELETED_VALUE,
			stringifySetCookie({
				...options,
				name: key,
				value: DELETED_VALUE,
				expires: DELETED_EXPIRATION,
				maxAge: void 0
			}),
			false
		]);
	}
	/**
	* Astro.cookies.get(key) is used to get a cookie value. The cookie value is read from the
	* request. If you have set a cookie via Astro.cookies.set(key, value), the value will be taken
	* from that set call, overriding any values already part of the request.
	* @param key The cookie to get.
	* @returns An object containing the cookie value as well as convenience methods for converting its value.
	*/
	get(key, options = void 0) {
		if (this.#outgoing?.has(key)) {
			let [serializedValue, , isSetValue] = this.#outgoing.get(key);
			if (isSetValue) return new AstroCookie(serializedValue);
			else return;
		}
		const decode = options?.decode ?? decodeURIComponent;
		const values = this.#ensureParsed();
		if (key in values) {
			const value = values[key];
			if (value !== void 0) {
				let decodedValue;
				try {
					decodedValue = decode(value);
				} catch (_error) {
					decodedValue = value;
				}
				return new AstroCookie(decodedValue);
			}
		}
	}
	/**
	* Astro.cookies.has(key) returns a boolean indicating whether this cookie is either
	* part of the initial request or set via Astro.cookies.set(key)
	* @param key The cookie to check for.
	* @param _options This parameter is no longer used.
	* @returns
	*/
	has(key, _options) {
		if (this.#outgoing?.has(key)) {
			let [, , isSetValue] = this.#outgoing.get(key);
			return isSetValue;
		}
		return this.#ensureParsed()[key] !== void 0;
	}
	/**
	* Astro.cookies.set(key, value) is used to set a cookie's value. If provided
	* an object it will be stringified via JSON.stringify(value). Additionally you
	* can provide options customizing how this cookie will be set, such as setting httpOnly
	* in order to prevent the cookie from being read in client-side JavaScript.
	* @param key The name of the cookie to set.
	* @param value A value, either a string or other primitive or an object.
	* @param options Options for the cookie, such as the path and security settings.
	*/
	set(key, value, options) {
		if (this.#consumed) this.#logger.warn("SKIP_FORMAT", "Astro.cookies.set() was called after the cookies had already been sent to the browser.\nThis may have happened if this method was called in an imported component.\nPlease make sure that Astro.cookies.set() is only called in the frontmatter of the main page.");
		let serializedValue;
		if (typeof value === "string") serializedValue = value;
		else {
			let toStringValue = value.toString();
			if (toStringValue === Object.prototype.toString.call(value)) serializedValue = JSON.stringify(value);
			else serializedValue = toStringValue;
		}
		const { encode, ...attributes } = options ?? {};
		this.#ensureOutgoingMap().set(key, [
			serializedValue,
			stringifySetCookie({
				...attributes,
				name: key,
				value: serializedValue
			}, { encode }),
			true
		]);
		if (this.#request[responseSentSymbol]) throw new AstroError({ ...ResponseSentError });
	}
	/**
	* Merges a new AstroCookies instance into the current instance. Any new cookies
	* will be added to the current instance, overwriting any existing cookies with the same name.
	*/
	merge(cookies) {
		const outgoing = cookies.#outgoing;
		if (outgoing) for (const [key, value] of outgoing) this.#ensureOutgoingMap().set(key, value);
	}
	/**
	* Astro.cookies.header() returns an iterator for the cookies that have previously
	* been set by either Astro.cookies.set() or Astro.cookies.delete().
	* This method is primarily used by adapters to set the header on outgoing responses.
	* @returns
	*/
	*headers() {
		if (this.#outgoing == null) return;
		for (const [, value] of this.#outgoing) yield value[1];
	}
	/**
	* Marks the cookies as consumed and returns the header values.
	* After consumption, any subsequent `set()` calls will warn.
	*/
	consume() {
		this.#consumed = true;
		return this.headers();
	}
	/**
	* @deprecated Use the instance method `cookies.consume()` instead.
	* Kept for backward compatibility with adapters.
	*/
	static consume(cookies) {
		return cookies.consume();
	}
	#ensureParsed() {
		if (!this.#requestValues) this.#parse();
		if (!this.#requestValues) this.#requestValues = Object.create(null);
		return this.#requestValues;
	}
	#ensureOutgoingMap() {
		if (!this.#outgoing) this.#outgoing = /* @__PURE__ */ new Map();
		return this.#outgoing;
	}
	#parse() {
		const raw = this.#request.headers.get("cookie");
		if (!raw) return;
		this.#requestValues = parseCookie(raw, { decode: identity });
	}
};
// node_modules/astro/dist/core/cookies/response.js
var astroCookiesSymbol = Symbol.for("astro.cookies");
function attachCookiesToResponse(response, cookies) {
	Reflect.set(response, astroCookiesSymbol, cookies);
}
function getCookiesFromResponse(response) {
	let cookies = Reflect.get(response, astroCookiesSymbol);
	if (cookies != null) return cookies;
	else return;
}
function* getSetCookiesFromResponse(response) {
	const cookies = getCookiesFromResponse(response);
	if (!cookies) return [];
	for (const headerValue of cookies.consume()) yield headerValue;
	return [];
}
// node_modules/astro/dist/core/routing/pattern.js
function getPattern(segments, base, addTrailingSlash) {
	const pathname = segments.map((segment) => {
		if (segment.length === 1 && segment[0].spread) return "(?:\\/(.*?))?";
		else return "\\/" + segment.map((part) => {
			if (part.spread) return "(.*?)";
			else if (part.dynamic) return "([^/]+?)";
			else return part.content.normalize().replace(/\?/g, "%3F").replace(/#/g, "%23").replace(/%5B/g, "[").replace(/%5D/g, "]").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
		}).join("");
	}).join("");
	const trailing = addTrailingSlash && segments.length ? getTrailingSlashPattern(addTrailingSlash) : "$";
	let initial = "\\/";
	if (addTrailingSlash === "never" && base !== "/" && pathname !== "") initial = "";
	return new RegExp(`^${pathname || initial}${trailing}`);
}
function getTrailingSlashPattern(addTrailingSlash) {
	if (addTrailingSlash === "always") return "\\/$";
	if (addTrailingSlash === "never") return "$";
	return "\\/?$";
}
// node_modules/@astrojs/runtime/dist/internal/core/render/slots.js
function getFunctionExpression(slot) {
	if (!slot) return;
	const expressions = slot?.expressions?.filter((e) => isRenderInstruction(e) === false || isRenderTemplateResult(e));
	if (expressions?.length !== 1) return;
	const expression = expressions[0];
	if (isRenderTemplateResult(expression)) return getFunctionExpression(expression);
	return expression;
}
var Slots = class {
	#result;
	#slots;
	#logger;
	constructor(result, slots, logger) {
		this.#result = result;
		this.#slots = slots;
		this.#logger = logger;
		if (slots) for (const key of Object.keys(slots)) {
			if (this[key] !== void 0) throw new AstroError({
				...ReservedSlotName,
				message: ReservedSlotName.message(key)
			});
			Object.defineProperty(this, key, {
				get() {
					return true;
				},
				enumerable: true
			});
		}
	}
	has(name) {
		if (!this.#slots) return false;
		return Boolean(this.#slots[name]);
	}
	async render(name, args = []) {
		if (!this.#slots || !this.has(name)) return;
		const result = this.#result;
		if (!Array.isArray(args)) this.#logger.warn(null, `Expected second parameter to be an array, received a ${typeof args}. If you're trying to pass an array as a single argument and getting unexpected results, make sure you're passing your array as an item of an array. Ex: Astro.slots.render('default', [["Hello", "World"]])`);
		else if (args.length > 0) {
			const slotValue = this.#slots[name];
			const component = typeof slotValue === "function" ? await slotValue(result) : await slotValue;
			const expression = getFunctionExpression(component);
			if (expression) {
				const slot = async () => typeof expression === "function" ? expression(...args) : expression;
				return await renderSlotToString(result, slot).then((res) => {
					return res;
				});
			}
			if (typeof component === "function") return await renderJSX(result, component(...args)).then((res) => res instanceof SlotString ? chunkToString(result, res) : res != null ? String(res) : res);
		}
		const content = await renderSlotToString(result, this.#slots[name]);
		return chunkToString(result, content);
	}
};
// node_modules/astro/dist/core/csp/runtime.js
/**
* `existingDirective` is something like `img-src 'self'`. Same as `newDirective`.
*
* Returns `undefined` if no directive has been deduped
* @param existingDirective
* @param newDirective
*/
function deduplicateDirectiveValues(existingDirective, newDirective) {
	const [directiveName, ...existingValues] = existingDirective.split(/\s+/).filter(Boolean);
	const [newDirectiveName, ...newValues] = newDirective.split(/\s+/).filter(Boolean);
	if (directiveName !== newDirectiveName) return;
	return `${directiveName} ${Array.from(/* @__PURE__ */ new Set([...existingValues, ...newValues])).join(" ")}`;
}
function pushDirective(directives, newDirective) {
	if (directives.length === 0) return [newDirective];
	const finalDirectives = [];
	let matched = false;
	for (const directive of directives) {
		if (matched) {
			finalDirectives.push(directive);
			continue;
		}
		const result = deduplicateDirectiveValues(directive, newDirective);
		if (result) {
			finalDirectives.push(result);
			matched = true;
		} else finalDirectives.push(directive);
	}
	if (!matched) finalDirectives.push(newDirective);
	return finalDirectives;
}
// node_modules/astro/dist/i18n/fallback.js
/**
* Compute fallback route for failed responses.
* Pure function - no APIContext, no Response objects, no URL objects.
*
* This function determines whether a failed request should be redirected or rewritten
* to a fallback locale based on the i18n configuration.
*/
function computeFallbackRoute(options) {
	const { pathname, responseStatus, fallback, fallbackType, locales, defaultLocale, strategy } = options;
	if (responseStatus !== 404) return { type: "none" };
	if (!fallback || Object.keys(fallback).length === 0) return { type: "none" };
	const segments = pathname.split("/");
	const urlLocale = segments.find((segment) => {
		for (const locale of locales) if (typeof locale === "string") {
			if (locale === segment) return true;
		} else if (locale.path === segment) return true;
		return false;
	});
	if (!urlLocale) return { type: "none" };
	if (!Object.keys(fallback).includes(urlLocale)) return { type: "none" };
	const pathFallbackLocale = fallback[urlLocale];
	const localeIndex = segments.indexOf(urlLocale);
	let newPathname;
	if (pathFallbackLocale === defaultLocale && strategy === "pathname-prefix-other-locales") {
		segments.splice(localeIndex, 1);
		newPathname = segments.join("/") || "/";
	} else {
		segments[localeIndex] = pathFallbackLocale;
		newPathname = segments.join("/");
	}
	return {
		type: fallbackType,
		pathname: newPathname
	};
}
// node_modules/astro/dist/i18n/router.js
/**
* Router for i18n routing strategy decisions.
* Determines whether to continue, redirect, or return 404 based on pathname and locale.
*
* This is a pure class that returns decision objects (not HTTP Responses).
* The middleware layer is responsible for converting decisions to HTTP responses.
*/
var I18nRouter = class {
	#strategy;
	#defaultLocale;
	#locales;
	#base;
	#serverIslandRoutePrefix;
	#domains;
	constructor(options) {
		this.#strategy = options.strategy;
		this.#defaultLocale = options.defaultLocale;
		this.#locales = options.locales;
		this.#base = options.base === "/" ? "/" : removeTrailingForwardSlash$3(options.base || "");
		this.#serverIslandRoutePrefix = `${this.#base === "/" ? "" : this.#base}${options.serverIslandRoutePrefix ?? "/_server-islands/"}`;
		this.#domains = options.domains;
	}
	/**
	* Evaluate routing strategy for a pathname.
	* Returns decision object (not HTTP Response).
	*/
	match(pathname, context) {
		if (this.shouldSkipProcessing(pathname, context)) return { type: "continue" };
		switch (this.#strategy) {
			case "manual": return { type: "continue" };
			case "pathname-prefix-always": return this.matchPrefixAlways(pathname, context);
			case "domains-prefix-always":
				if (this.localeHasntDomain(context.currentLocale, context.currentDomain)) return { type: "continue" };
				return this.matchPrefixAlways(pathname, context);
			case "pathname-prefix-other-locales": return this.matchPrefixOtherLocales(pathname, context);
			case "domains-prefix-other-locales":
				if (this.localeHasntDomain(context.currentLocale, context.currentDomain)) return { type: "continue" };
				return this.matchPrefixOtherLocales(pathname, context);
			case "pathname-prefix-always-no-redirect": return this.matchPrefixAlwaysNoRedirect(pathname, context);
			case "domains-prefix-always-no-redirect":
				if (this.localeHasntDomain(context.currentLocale, context.currentDomain)) return { type: "continue" };
				return this.matchPrefixAlwaysNoRedirect(pathname, context);
			default: return { type: "continue" };
		}
	}
	/**
	* Check if i18n processing should be skipped for this request
	*/
	shouldSkipProcessing(pathname, context) {
		for (const page of STATUS_CODE_PAGES) if (pathname.includes(page)) return true;
		if (pathname.startsWith(this.#serverIslandRoutePrefix)) return true;
		if (context.isReroute) return true;
		if (context.routeType && context.routeType !== "page" && context.routeType !== "fallback") return true;
		return false;
	}
	/**
	* Strategy: pathname-prefix-always
	* All locales must have a prefix, including the default locale.
	*/
	matchPrefixAlways(pathname, context) {
		if (pathname === this.#base + "/" || pathname === this.#base) return {
			type: "redirect",
			location: `${this.#base === "/" ? "" : this.#base}/${this.#defaultLocale}`
		};
		if (!context.allowUnprefixedPath && !pathHasLocale(pathname, this.#locales)) return { type: "notFound" };
		return { type: "continue" };
	}
	/**
	* Strategy: pathname-prefix-other-locales
	* Default locale has no prefix, other locales must have a prefix.
	*/
	matchPrefixOtherLocales(pathname, _context) {
		let pathnameContainsDefaultLocale = false;
		for (const segment of pathname.split("/")) if (normalizeTheLocale(segment) === normalizeTheLocale(this.#defaultLocale)) {
			pathnameContainsDefaultLocale = true;
			break;
		}
		if (pathnameContainsDefaultLocale) return {
			type: "notFound",
			location: pathname.replace(`/${this.#defaultLocale}`, "")
		};
		return { type: "continue" };
	}
	/**
	* Strategy: pathname-prefix-always-no-redirect
	* Like prefix-always but allows root to serve instead of redirecting
	*/
	matchPrefixAlwaysNoRedirect(pathname, context) {
		if (pathname === this.#base + "/" || pathname === this.#base) return { type: "continue" };
		if (!context.allowUnprefixedPath && !pathHasLocale(pathname, this.#locales)) return { type: "notFound" };
		return { type: "continue" };
	}
	/**
	* Check if the current locale doesn't belong to the configured domain.
	* Used for domain-based routing strategies.
	*/
	localeHasntDomain(currentLocale, currentDomain) {
		if (!this.#domains || !currentDomain) return false;
		if (!currentLocale) return false;
		const localesForDomain = this.#domains[currentDomain];
		if (!localesForDomain) return true;
		return !localesForDomain.includes(currentLocale);
	}
};
// node_modules/astro/dist/core/i18n/handler.js
/**
* Pure compile from explicit values — used by `astro:i18n`'s manual-mode
* middleware wrapper (`src/i18n/middleware.ts`), which receives the values as
* arguments rather than reading a manifest.
*/
function compileI18n(i18n, base, trailingSlash, format, serverIslandRoutePrefix) {
	return {
		config: i18n,
		base,
		trailingSlash,
		format,
		router: new I18nRouter({
			strategy: i18n.strategy,
			defaultLocale: i18n.defaultLocale,
			locales: i18n.locales,
			base,
			serverIslandRoutePrefix,
			domains: i18n.domainLookupTable ? Object.keys(i18n.domainLookupTable).reduce((acc, domain) => {
				const locale = i18n.domainLookupTable[domain];
				if (!acc[domain]) acc[domain] = [];
				acc[domain].push(locale);
				return acc;
			}, {}) : void 0
		})
	};
}
var i18nMemo = createManifestMemo((manifest) => {
	const config = manifest.i18n;
	return config && config.strategy !== "manual" ? compileI18n(config, manifest.base, manifest.trailingSlash, manifest.buildFormat, manifest.serverIslandRoutePrefix) : null;
});
/**
* The compiled i18n post-processor for a manifest, or `null` when i18n is
* unset or the routing strategy is `manual`.
*/
function getI18n(manifest) {
	return i18nMemo.get(manifest);
}
/**
* Post-processes a rendered `Response` against the compiled i18n
* configuration, as an explicit step in `handleRequest` after the middleware
* chain returns. The manual-strategy public API (`astro:i18n.middleware(...)`)
* wraps this in a middleware-shaped closure.
*/
async function finalizeI18n(compiled, state, response) {
	markFeatureUsed(state.manifest, FetchFeatures.i18n);
	const i18n = compiled.config;
	if (state.skipErrorReroute && typeof i18n.fallback === "undefined") return response;
	if (state.responseRouteType !== "page" && state.responseRouteType !== "fallback") return response;
	const url = state.url;
	const currentLocale = state.computeCurrentLocale();
	const routeData = state.routeData;
	const isPrerendered = routeData.prerender;
	const routerContext = {
		currentLocale,
		currentDomain: url.hostname,
		routeType: state.responseRouteType,
		isReroute: false,
		allowUnprefixedPath: routeData.origin === "external" && !routeData.segments?.[0]?.some((part) => part.dynamic)
	};
	const routeDecision = compiled.router.match(url.pathname, routerContext);
	switch (routeDecision.type) {
		case "redirect": {
			let location = routeDecision.location;
			if (shouldAppendForwardSlash(compiled.trailingSlash, compiled.format)) location = appendForwardSlash(location);
			return new Response(null, {
				status: routeDecision.status ?? 302,
				headers: { Location: location }
			});
		}
		case "notFound": {
			if (isPrerendered) {
				const prerenderedRes = new Response(response.body, {
					status: 404,
					headers: response.headers
				});
				state.skipErrorReroute = true;
				if (routeDecision.location) prerenderedRes.headers.set("Location", routeDecision.location);
				return prerenderedRes;
			}
			const headers = new Headers();
			if (routeDecision.location) headers.set("Location", routeDecision.location);
			return new Response(null, {
				status: 404,
				headers
			});
		}
	}
	if (i18n.fallback && i18n.fallbackType) {
		const effectiveStatus = isMissingLocalePage(state, routeData, response) ? 404 : response.status;
		const fallbackDecision = computeFallbackRoute({
			pathname: url.pathname,
			responseStatus: effectiveStatus,
			currentLocale,
			fallback: i18n.fallback,
			fallbackType: i18n.fallbackType,
			locales: i18n.locales,
			defaultLocale: i18n.defaultLocale,
			strategy: i18n.strategy,
			base: compiled.base
		});
		switch (fallbackDecision.type) {
			case "redirect": return new Response(null, {
				status: 302,
				headers: { Location: fallbackDecision.pathname + url.search }
			});
			case "rewrite": try {
				return await state.rewrite(fallbackDecision.pathname + url.search);
			} catch {
				break;
			}
		}
	}
	return response;
}
/**
* Whether the render pipeline signals that the page does not exist in the
* requested locale. Two signals exist:
*
* - the fallback sentinel (`X-Astro-Route-Type: fallback`, status 500) for
*   routes of type `fallback`;
* - an on-demand page reached through one of its `fallbackRoutes`, which
*   renders with the `302` that `getDefaultStatusCode` assigns to such
*   matches and no `Location` (#18473; the status stopped being consumed
*   in #15704). A page that took over the response (an explicit redirect or
*   status) is not a missing page and is served as is.
*/
function isMissingLocalePage(state, routeData, response) {
	if (state.responseRouteType === "fallback") return true;
	return isFallbackRouteMatch(routeData, state.pathname) && response.status === 302 && !response.headers.has("Location");
}
// node_modules/astro/dist/i18n/index.js
/**
* Returns an array of only locales, by picking the `code`
* @param locales
*/
function getAllCodes(locales) {
	const result = [];
	for (const loopLocale of locales) if (typeof loopLocale === "string") result.push(loopLocale);
	else result.push(...loopLocale.codes);
	return result;
}
// node_modules/astro/dist/i18n/utils.js
/**
* Parses the value of the `Accept-Language` header:
*
* More info: https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Accept-Language
*
* Complex example: `fr-CH, fr;q=0.9, en;q=0.8, de;q=0.7, *;q=0.5`
*
*/
function parseLocale(header) {
	if (header === "*") return [{
		locale: header,
		qualityValue: void 0
	}];
	const result = [];
	const localeValues = header.split(",").map((str) => str.trim());
	for (const localeValue of localeValues) {
		const split = localeValue.split(";").map((str) => str.trim());
		const localeName = split[0];
		const qualityValue = split[1];
		if (!split) continue;
		if (qualityValue && qualityValue.startsWith("q=")) {
			const qualityValueAsFloat = Number.parseFloat(qualityValue.slice(2));
			if (Number.isNaN(qualityValueAsFloat) || qualityValueAsFloat > 1) result.push({
				locale: localeName,
				qualityValue: void 0
			});
			else result.push({
				locale: localeName,
				qualityValue: qualityValueAsFloat
			});
		} else result.push({
			locale: localeName,
			qualityValue: void 0
		});
	}
	return result;
}
function sortAndFilterLocales(browserLocaleList, locales) {
	const normalizedLocales = getAllCodes(locales).map(normalizeTheLocale);
	return browserLocaleList.filter((browserLocale) => {
		if (browserLocale.locale !== "*") return normalizedLocales.includes(normalizeTheLocale(browserLocale.locale));
		return true;
	}).sort((a, b) => {
		const qa = a.locale === "*" ? a.qualityValue ?? 0 : a.qualityValue ?? 1;
		return (b.locale === "*" ? b.qualityValue ?? 0 : b.qualityValue ?? 1) - qa;
	});
}
/**
* Set the current locale by parsing the value passed from the `Accept-Header`.
*
* If multiple locales are present in the header, they are sorted by their quality value and the highest is selected as current locale.
*
*/
function computePreferredLocale(request, locales) {
	const acceptHeader = request.headers.get("Accept-Language");
	let result = void 0;
	if (acceptHeader) {
		const firstResult = sortAndFilterLocales(parseLocale(acceptHeader), locales).at(0);
		if (firstResult && firstResult.locale !== "*") {
			outer: for (const currentLocale of locales) if (typeof currentLocale === "string") {
				if (normalizeTheLocale(currentLocale) === normalizeTheLocale(firstResult.locale)) {
					result = currentLocale;
					break;
				}
			} else for (const currentCode of currentLocale.codes) if (normalizeTheLocale(currentCode) === normalizeTheLocale(firstResult.locale)) {
				result = currentCode;
				break outer;
			}
		}
	}
	return result;
}
function computePreferredLocaleList(request, locales) {
	const acceptHeader = request.headers.get("Accept-Language");
	let result = [];
	if (acceptHeader) {
		const browserLocaleList = sortAndFilterLocales(parseLocale(acceptHeader), locales);
		if (browserLocaleList.length === 1 && browserLocaleList.at(0).locale === "*") return getAllCodes(locales);
		else if (browserLocaleList.length > 0) {
			for (const browserLocale of browserLocaleList) for (const loopLocale of locales) if (typeof loopLocale === "string") {
				if (normalizeTheLocale(loopLocale) === normalizeTheLocale(browserLocale.locale)) result.push(loopLocale);
			} else for (const code of loopLocale.codes) if (normalizeTheLocale(code) === normalizeTheLocale(browserLocale.locale)) result.push(code);
		}
	}
	return result;
}
function computeCurrentLocale(pathname, locales, defaultLocale) {
	for (const segment of pathname.split("/").map(normalizeThePath)) for (const locale of locales) if (typeof locale === "string") {
		if (!segment.includes(locale)) continue;
		if (normalizeTheLocale(locale) === normalizeTheLocale(segment)) return locale;
	} else if (locale.path === segment) return locale.codes.at(0);
	else for (const code of locale.codes) if (normalizeTheLocale(code) === normalizeTheLocale(segment)) return code;
	for (const locale of locales) if (typeof locale === "string") {
		if (locale === defaultLocale) return locale;
	} else if (locale.path === defaultLocale) return locale.codes.at(0);
}
/**
* Check if any of the route's resolved param values match a configured locale.
* This handles dynamic routes like `[locale]` or `[...path]` where the locale
* isn't in a static segment of the route pathname.
*/
function computeCurrentLocaleFromParams(params, locales) {
	const byNormalizedCode = /* @__PURE__ */ new Map();
	const byPath = /* @__PURE__ */ new Map();
	for (const locale of locales) if (typeof locale === "string") byNormalizedCode.set(normalizeTheLocale(locale), locale);
	else {
		byPath.set(locale.path, locale.codes[0]);
		for (const code of locale.codes) byNormalizedCode.set(normalizeTheLocale(code), code);
	}
	for (const value of Object.values(params)) {
		if (!value) continue;
		const pathMatch = byPath.get(value);
		if (pathMatch) return pathMatch;
		const codeMatch = byNormalizedCode.get(normalizeTheLocale(value));
		if (codeMatch) return codeMatch;
	}
}
// node_modules/astro/dist/core/app/prepare-response.js
/**
* Appends cookies written via `Astro.cookie.set()` to the `Set-Cookie` header
* and marks the response as sent.
*
* This is a pure function with no dependencies on the app; it is shared by
* `handleRequest` and the various error handlers.
*/
function prepareResponse(response, { addCookieHeader }) {
	if (addCookieHeader) for (const setCookieHeaderValue of getSetCookiesFromResponse(response)) response.headers.append("set-cookie", setCookieHeaderValue);
	Reflect.set(response, responseSentSymbol$1, true);
}
// node_modules/astro/dist/core/pages/handler.js
var EMPTY_SLOTS = Object.freeze({});
/**
* Handles dispatch of a matched route (endpoint / redirect / page / fallback)
* at the bottom of the middleware chain. This is a pure dispatch layer — it
* renders whatever route the `FetchState` currently points to without any
* rewrite logic. Rewrites are handled upstream: `executeRewrite()` for
* `Astro.rewrite()` and `handleMiddleware` for `next(payload)`.
*
* `handlePages` is the `next` callback that `handleMiddleware` invokes at
* the end of the middleware chain. Error handlers and the container also
* use it directly for the same dispatch behavior.
*/
async function handlePages(state, ctx) {
	const { logger, streaming } = state;
	state.resetResponseMetadata();
	let response;
	const componentInstance = await state.loadComponentInstance();
	switch (state.routeData.type) {
		case "endpoint":
			response = await renderEndpoint(componentInstance, ctx, state.routeData.prerender, logger, state);
			break;
		case "page": {
			const props = await state.getProps();
			const actionApiContext = state.getActionAPIContext();
			const result = await state.createResult(componentInstance, actionApiContext);
			try {
				response = await renderPage(result, componentInstance?.default, props, state.slots ?? EMPTY_SLOTS, streaming, state.routeData);
			} catch (e) {
				result.cancelled = true;
				throw e;
			}
			state.responseRouteType = "page";
			if (isRoute404(state.routeData.route) || isRoute500(state.routeData.route)) state.skipErrorReroute = true;
			break;
		}
		case "redirect": return new Response(null, {
			status: 404,
			headers: { [ASTRO_ERROR_HEADER]: "true" }
		});
		case "fallback":
			state.responseRouteType = "fallback";
			return new Response(null, { status: 500 });
	}
	const responseCookies = getCookiesFromResponse(response);
	if (responseCookies) state.cookies.merge(responseCookies);
	state.response = response;
	return response;
}
// node_modules/astro/dist/core/routing/match.js
/** Find matching route from pathname */
function matchRoute$1(pathname, manifest) {
	if (isRoute404(pathname)) {
		const errorRoute = manifest.routes.find((route) => isRoute404(route.route));
		if (errorRoute) return errorRoute;
	}
	if (isRoute500(pathname)) {
		const errorRoute = manifest.routes.find((route) => isRoute500(route.route));
		if (errorRoute) return errorRoute;
	}
	return manifest.routes.find((route) => {
		return route.pattern.test(pathname) || route.fallbackRoutes.some((fallbackRoute) => fallbackRoute.pattern.test(pathname));
	});
}
/**
* Determines if the given route matches a 404 or 500 error page.
*
* @param {RouteData} route - The route data to check.
* @returns {boolean} `true` if the route matches a 404 or 500 error page; otherwise, `false`.
*/
function isRoute404or500(route) {
	return isRoute404(route.route) || isRoute500(route.route);
}
/**
* Determines if a given route is associated with the server island component.
*
* @param {RouteData} route - The route data object to evaluate.
* @return {boolean} Returns true if the route's component is the server island component; otherwise, false.
*/
function isRouteServerIsland(route) {
	return route.component === SERVER_ISLAND_COMPONENT;
}
// node_modules/astro/dist/core/routing/astro-designed-error-pages.js
function ensure404Route(manifest) {
	if (!manifest.routes.some((route) => isRoute404(route.route))) manifest.routes.push(DEFAULT_404_ROUTE);
	return manifest;
}
// node_modules/astro/dist/core/routing/priority.js
/**
* Comparator for sorting routes in resolution order.
*
* The routes are sorted in by the following rules in order, following the first rule that
* applies:
* - More specific routes are sorted before less specific routes. Here, "specific" means
*   the number of segments in the route, so a parent route is always sorted after its children.
*   For example, `/foo/bar` is sorted before `/foo`.
*   Index routes, originating from a file named `index.astro`, are considered to have one more
*   segment than the URL they represent.
* - Static routes are sorted before dynamic routes.
*   For example, `/foo/bar` is sorted before `/foo/[bar]`.
* - Dynamic routes with single parameters are sorted before dynamic routes with rest parameters.
*   For example, `/foo/[bar]` is sorted before `/foo/[...bar]`.
* - Prerendered routes are sorted before non-prerendered routes.
* - Endpoints are sorted before pages.
*   For example, a file `/foo.ts` is sorted before `/bar.astro`.
* - If both routes are equal regarding all previous conditions, they are sorted alphabetically.
*   For example, `/bar` is sorted before `/foo`.
*   The definition of "alphabetically" is dependent on the default locale of the running system.
*/
function routeComparator(a, b) {
	const commonLength = Math.min(a.segments.length, b.segments.length);
	for (let index = 0; index < commonLength; index++) {
		const aSegment = a.segments[index];
		const bSegment = b.segments[index];
		const aIsStatic = aSegment.every((part) => !part.dynamic && !part.spread);
		const bIsStatic = bSegment.every((part) => !part.dynamic && !part.spread);
		if (aIsStatic && bIsStatic) {
			const aContent = aSegment.map((part) => part.content).join("");
			const bContent = bSegment.map((part) => part.content).join("");
			if (aContent !== bContent) return aContent.localeCompare(bContent);
		}
		if (aIsStatic !== bIsStatic) return aIsStatic ? -1 : 1;
		const aAllDynamic = aSegment.every((part) => part.dynamic);
		if (aAllDynamic !== bSegment.every((part) => part.dynamic)) return aAllDynamic ? 1 : -1;
		const aHasSpread = aSegment.some((part) => part.spread);
		if (aHasSpread !== bSegment.some((part) => part.spread)) return aHasSpread ? 1 : -1;
	}
	const aLength = a.segments.length;
	const bLength = b.segments.length;
	if (aLength !== bLength) {
		const aEndsInRest = a.segments.at(-1)?.some((part) => part.spread);
		const bEndsInRest = b.segments.at(-1)?.some((part) => part.spread);
		if (aEndsInRest !== bEndsInRest && Math.abs(aLength - bLength) === 1) {
			if (aLength > bLength && aEndsInRest) return 1;
			if (bLength > aLength && bEndsInRest) return -1;
		}
		return aLength > bLength ? -1 : 1;
	}
	if (a.type === "endpoint" !== (b.type === "endpoint")) return a.type === "endpoint" ? -1 : 1;
	return a.route.localeCompare(b.route);
}
// node_modules/astro/dist/core/routing/router.js
/**
* Matches request pathnames against a route list with base and trailing slash rules.
*/
var Router = class {
	#routes;
	#base;
	#baseWithoutTrailingSlash;
	#buildFormat;
	#trailingSlash;
	constructor(routes, options) {
		this.#routes = [...routes].sort(routeComparator);
		this.#base = normalizeBase(options.base);
		this.#baseWithoutTrailingSlash = (0, path_exports.removeTrailingForwardSlash)(this.#base);
		this.#buildFormat = options.buildFormat;
		this.#trailingSlash = options.trailingSlash;
	}
	/**
	* Match an input pathname against the route list.
	* If allowWithoutBase is true, a non-base-prefixed path is still considered.
	*/
	match(inputPathname, { allowWithoutBase = false } = {}) {
		const normalized = getRedirectForPathname(inputPathname);
		if (normalized.redirect) return {
			type: "redirect",
			location: normalized.redirect,
			status: 301
		};
		if (this.#base !== "/") {
			const baseWithSlash = `${this.#baseWithoutTrailingSlash}/`;
			if (this.#trailingSlash === "always" && (normalized.pathname === this.#baseWithoutTrailingSlash || normalized.pathname === this.#base)) return {
				type: "redirect",
				location: baseWithSlash,
				status: 301
			};
			if (this.#trailingSlash === "never" && normalized.pathname === baseWithSlash) return {
				type: "redirect",
				location: this.#baseWithoutTrailingSlash,
				status: 301
			};
		}
		const baseResult = stripBase(normalized.pathname, this.#base, this.#baseWithoutTrailingSlash, this.#trailingSlash);
		if (!baseResult) {
			if (!allowWithoutBase) return {
				type: "none",
				reason: "outside-base"
			};
		}
		let pathname = baseResult ?? normalized.pathname;
		if (this.#buildFormat === "file") pathname = normalizeFileFormatPathname(pathname);
		const route = this.#routes.find((candidate) => {
			if (candidate.pattern.test(pathname)) return true;
			return candidate.fallbackRoutes.some((fallbackRoute) => fallbackRoute.pattern.test(pathname));
		});
		if (!route) return {
			type: "none",
			reason: "no-match"
		};
		return {
			type: "match",
			route,
			params: getParams(route, pathname),
			pathname
		};
	}
	/**
	* Returns all routes that match the given pathname, in priority order.
	* Used when the first match (e.g. a prerendered route) cannot serve
	* the request and subsequent matches need to be tried.
	*/
	matchAll(inputPathname, { allowWithoutBase = false } = {}) {
		const normalized = getRedirectForPathname(inputPathname);
		if (normalized.redirect) return [];
		const baseResult = stripBase(normalized.pathname, this.#base, this.#baseWithoutTrailingSlash, this.#trailingSlash);
		if (!baseResult && !allowWithoutBase) return [];
		let pathname = baseResult ?? normalized.pathname;
		if (this.#buildFormat === "file") pathname = normalizeFileFormatPathname(pathname);
		return this.#routes.filter((candidate) => {
			if (candidate.pattern.test(pathname)) return true;
			return candidate.fallbackRoutes.some((fallbackRoute) => fallbackRoute.pattern.test(pathname));
		});
	}
};
/**
* Normalize a base path to a leading-slash form.
*/
function normalizeBase(base) {
	if (!base) return "/";
	if (base === "/") return base;
	return (0, path_exports.prependForwardSlash)(base);
}
/**
* Provide a redirect target for pathnames that need correction.
* - Ensures a leading slash.
* - Collapses multiple leading slashes into a single slash redirect.
*/
function getRedirectForPathname(pathname) {
	let value = (0, path_exports.prependForwardSlash)(pathname);
	if (value.startsWith("//")) return {
		pathname: value,
		redirect: `/${value.replace(/^\/+/, "")}`
	};
	return { pathname: value };
}
/**
* Strip the configured base from the pathname and account for trailing slash policies.
* Returns null if the pathname is outside the base or should be redirected elsewhere.
*/
function stripBase(pathname, base, baseWithoutTrailingSlash, trailingSlash) {
	if (base === "/") return pathname;
	const baseWithSlash = `${baseWithoutTrailingSlash}/`;
	if (pathname === baseWithoutTrailingSlash || pathname === base) return trailingSlash === "always" ? null : "/";
	if (pathname === baseWithSlash) return trailingSlash === "never" ? null : "/";
	if (pathname.startsWith(baseWithSlash)) return pathname.slice(baseWithoutTrailingSlash.length);
	return null;
}
/**
* Normalize file-format pathnames by removing .html and /index.html suffixes.
*/
function normalizeFileFormatPathname(pathname) {
	if (pathname.endsWith("/index.html")) {
		const trimmed = pathname.slice(0, -11);
		return trimmed === "" ? "/" : trimmed;
	}
	if (pathname.endsWith(".html")) {
		const trimmed = pathname.slice(0, -5);
		return trimmed === "" ? "/" : trimmed;
	}
	return pathname;
}
// node_modules/astro/dist/core/routing/route-table.js
function compileRouteTable(manifest, routes) {
	const routesList = ensure404Route({ routes });
	const router = new Router(routesList.routes, {
		base: manifest.base,
		trailingSlash: manifest.trailingSlash,
		buildFormat: manifest.buildFormat
	});
	return {
		routes: routesList.routes,
		router
	};
}
var routeTables = createManifestMemo((manifest) => compileRouteTable(manifest, (manifest.routes ?? []).map((route) => route.routeData)));
/**
* The route table for a manifest: the derived route list (with the default
* 404 ensured) and the compiled router. All route reads — matching, rewrites,
* custom-404 fallbacks, `manifestData` accessors — go through this single
* entry so dev HMR updates are visible to every consumer at once.
*/
function getRouteTable(manifest) {
	return routeTables.get(manifest);
}
/**
* Atomically replaces the route table for a manifest (dev `astro:routes-updated`).
* Runs `ensure404Route` on the new list, compiles a fresh `Router`, and swaps
* the memo entry in one step, so no consumer can observe a half-updated table.
*/
function updateRouteTable(manifest, routes) {
	routeTables.set(manifest, compileRouteTable(manifest, [...routes]));
}
/**
* Low-level route matching against the manifest routes. Returns the matched
* `RouteData` or `undefined`. Does not filter prerendered routes or check
* public assets — use the app-level match for that.
*/
function matchRoute(manifest, pathname) {
	const match = getRouteTable(manifest).router.match(pathname, { allowWithoutBase: true });
	if (match.type !== "match") return void 0;
	return match.route;
}
/**
* Returns all routes matching the given pathname, in priority order. Used when
* the first match cannot serve the request (e.g. a prerendered dynamic route
* that doesn't cover this specific path) and the caller needs to try
* subsequent matches.
*/
function matchAllRoutes(manifest, pathname) {
	return getRouteTable(manifest).router.matchAll(pathname, { allowWithoutBase: true });
}
// node_modules/astro/dist/core/cache/provider.js
var cacheProviderMemo = createAsyncManifestMemo(async (manifest) => {
	if (manifest.cacheProvider) {
		const factory = (await manifest.cacheProvider())?.default || null;
		return factory ? factory(manifest.cacheConfig?.options) : null;
	}
	return null;
});
/** Resolves the cache provider from the manifest, `null` when none. */
function getCacheProvider(manifest) {
	return cacheProviderMemo.get(manifest);
}
// node_modules/astro/dist/core/cache/runtime/utils.js
/**
* Generate default cache response headers from CacheOptions.
* Used when the provider doesn't supply its own `setHeaders()`.
*/
function defaultSetHeaders(options) {
	const headers = new Headers();
	const directives = [];
	if (options.maxAge !== void 0) directives.push(`max-age=${options.maxAge}`);
	if (options.swr !== void 0) directives.push(`stale-while-revalidate=${options.swr}`);
	if (directives.length > 0) headers.set("CDN-Cache-Control", directives.join(", "));
	if (options.tags && options.tags.length > 0) headers.set("Cache-Tag", options.tags.join(", "));
	if (options.lastModified) headers.set("Last-Modified", options.lastModified.toUTCString());
	if (options.etag) headers.set("ETag", options.etag);
	return headers;
}
function isLiveDataEntry(value) {
	return value != null && typeof value === "object" && "id" in value && "data" in value && "cacheHint" in value;
}
// node_modules/astro/dist/core/cache/runtime/cache.js
var APPLY_HEADERS = Symbol.for("astro:cache:apply");
var IS_ACTIVE = Symbol.for("astro:cache:active");
var AstroCache = class {
	#options = {};
	#tags = /* @__PURE__ */ new Set();
	#disabled = false;
	#provider;
	enabled = true;
	constructor(provider) {
		this.#provider = provider;
	}
	set(input) {
		if (input === false) {
			this.#disabled = true;
			this.#tags.clear();
			this.#options = {};
			return;
		}
		this.#disabled = false;
		let options;
		if (isLiveDataEntry(input)) {
			if (!input.cacheHint) return;
			options = input.cacheHint;
		} else options = input;
		if ("maxAge" in options && options.maxAge !== void 0) this.#options.maxAge = options.maxAge;
		if ("swr" in options && options.swr !== void 0) this.#options.swr = options.swr;
		if ("etag" in options && options.etag !== void 0) this.#options.etag = options.etag;
		if (options.lastModified !== void 0) {
			if (!this.#options.lastModified || options.lastModified > this.#options.lastModified) this.#options.lastModified = options.lastModified;
		}
		if (options.tags) for (const tag of options.tags) this.#tags.add(tag);
	}
	get tags() {
		return [...this.#tags];
	}
	/**
	* Get the current cache options (read-only snapshot).
	* Includes all accumulated options: maxAge, swr, tags, etag, lastModified.
	*/
	get options() {
		return {
			...this.#options,
			tags: this.tags
		};
	}
	async invalidate(input) {
		if (!this.#provider) throw new AstroError(CacheNotEnabled);
		let options;
		if (isLiveDataEntry(input)) options = { tags: input.cacheHint?.tags ?? [] };
		else options = input;
		return this.#provider.invalidate(options);
	}
	/** @internal */
	[APPLY_HEADERS](response, request) {
		if (this.#disabled) return;
		const finalOptions = {
			...this.#options,
			tags: this.tags
		};
		if (finalOptions.maxAge === void 0 && !finalOptions.tags?.length) return;
		const headers = this.#provider?.setHeaders?.(finalOptions, request) ?? defaultSetHeaders(finalOptions);
		for (const [key, value] of headers) response.headers.set(key, value);
		if (!response.headers.has("Cache-Control") && !response.headers.has("Expires") && (response.headers.has("Last-Modified") || response.headers.has("ETag"))) response.headers.set("Cache-Control", "no-cache");
	}
	/** @internal */
	get [IS_ACTIVE]() {
		return !this.#disabled && (this.#options.maxAge !== void 0 || this.#tags.size > 0);
	}
};
/**
* Apply cache headers to a response.
*/
function applyCacheHeaders(cache, response, request) {
	if (APPLY_HEADERS in cache) cache[APPLY_HEADERS](response, request);
}
// node_modules/astro/dist/core/cache/runtime/noop.js
/**
* A no-op cache implementation used in dev mode when cache is configured.
* The API is available so user code doesn't need conditional checks,
* but nothing is actually cached.
*/
var EMPTY_OPTIONS = Object.freeze({ tags: [] });
var NoopAstroCache = class {
	enabled = false;
	set() {}
	get tags() {
		return [];
	}
	get options() {
		return EMPTY_OPTIONS;
	}
	async invalidate() {}
};
var hasWarned = false;
/**
* A no-op cache used when cache is not configured.
* Logs a warning on first use instead of throwing, so libraries
* can call cache methods without needing try/catch.
* `invalidate()` still throws since it implies the caller
* expects purging to actually work.
*/
var DisabledAstroCache = class {
	enabled = false;
	#logger;
	constructor(logger) {
		this.#logger = logger;
	}
	#warn() {
		if (!hasWarned) {
			hasWarned = true;
			this.#logger?.warn("cache", "`cache.set()` was called but caching is not enabled. Configure a cache provider in your Astro config under `cache` to enable caching.");
		}
	}
	set() {
		this.#warn();
	}
	get tags() {
		return [];
	}
	get options() {
		return EMPTY_OPTIONS;
	}
	async invalidate() {
		throw new AstroError(CacheNotEnabled);
	}
};
// node_modules/astro/dist/core/routing/parts.js
var ROUTE_DYNAMIC_SPLIT = /\[(.+?\(.+?\)|.+?)\]/;
var ROUTE_SPREAD = /^\.{3}.+$/;
function getParts(part, file) {
	const result = [];
	part.split(ROUTE_DYNAMIC_SPLIT).map((str, i) => {
		if (!str) return;
		const dynamic = i % 2 === 1;
		const [, content] = dynamic ? /([^(]+)$/.exec(str) || [null, null] : [null, str];
		if (!content || dynamic && !/^(?:\.\.\.)?[\w$]+$/.test(content)) throw new Error(`Invalid route ${file} — parameter name must match /^[a-zA-Z0-9_$]+$/`);
		result.push({
			content,
			dynamic,
			spread: dynamic && ROUTE_SPREAD.test(content)
		});
	});
	return result;
}
// node_modules/astro/dist/core/cache/runtime/route-matching.js
/**
* Compile config-level cache route patterns into RegExps.
* The result is memoized on the pipeline — this function is only called once,
* on the first request that needs route matching.
* Returns compiled patterns sorted by Astro's standard route priority (most specific first).
*/
function compileCacheRoutes(routes, base, trailingSlash) {
	const compiled = Object.entries(routes).map(([path, options]) => {
		const segments = removeLeadingForwardSlash(path).split("/").filter(Boolean).map((s) => getParts(s, path));
		return {
			pattern: getPattern(segments, base, trailingSlash),
			options,
			segments,
			route: path
		};
	});
	compiled.sort((a, b) => routeComparator({
		segments: a.segments,
		route: a.route,
		type: "page"
	}, {
		segments: b.segments,
		route: b.route,
		type: "page"
	}));
	return compiled;
}
/**
* Called per-request to find the first matching cache rule for a given pathname.
*/
function matchCacheRoute(pathname, compiledRoutes) {
	for (const route of compiledRoutes) if (route.pattern.test(pathname)) return route.options;
	return null;
}
// node_modules/astro/dist/core/cache/handler.js
var CACHE_KEY = "cache";
/**
* Registers a cache provider on the given `FetchState`. When
* `state.resolve('cache')` is first called, the appropriate cache
* implementation is created (disabled, noop for dev, or real).
*
* Returns synchronously when cache is not configured or in dev mode.
*/
function provideCache(state) {
	const manifest = state.manifest;
	if (!manifest.cacheConfig) {
		state.provide(CACHE_KEY, { create: () => new DisabledAstroCache(state.logger) });
		return;
	}
	if (getEnvironment(manifest).runtimeMode === "development") {
		state.provide(CACHE_KEY, { create: () => new NoopAstroCache() });
		return;
	}
	return provideCacheAsync(state, manifest);
}
async function provideCacheAsync(state, manifest) {
	const cacheProvider = await getCacheProvider(manifest);
	state.provide(CACHE_KEY, { create() {
		const cache = new AstroCache(cacheProvider);
		if (manifest.cacheConfig?.routes) {
			const matched = matchCacheRoute(state.pathname, getCompiledCacheRoutes(manifest));
			if (matched) cache.set(matched);
		}
		return cache;
	} });
}
/**
* Wraps a render callback with cache provider logic. Handles both
* runtime caching (onRequest) and CDN-based providers (headers only).
*
* - When a cache provider with `onRequest` is configured, the callback
*   is wrapped so the provider can serve from cache or fall through.
* - When only CDN headers are needed, the callback runs directly and
*   cache headers are applied to the response.
* - When no cache provider is configured, the callback runs as-is.
*
* Cache headers (`CDN-Cache-Control`, `Cache-Tag`) are stripped from
* the final response after the runtime provider has read them.
*/
async function handleCache(state, next) {
	markFeatureUsed(state.manifest, FetchFeatures.cache);
	if (!state.manifest.cacheProvider) return next();
	const cache = state.resolve(CACHE_KEY);
	const cacheProvider = await getCacheProvider(state.manifest);
	if (cacheProvider?.onRequest) {
		const response = await cacheProvider.onRequest({
			request: state.request,
			url: new URL(state.request.url),
			waitUntil: state.renderOptions.waitUntil,
			logger: {
				info(msg) {
					state.logger.info("cache", msg);
				},
				warn(msg) {
					state.logger.warn("cache", msg);
				},
				error(msg) {
					state.logger.error("cache", msg);
				}
			}
		}, async () => {
			const res = await next();
			applyCacheHeaders(cache, res, state.request);
			return res;
		});
		response.headers.delete("CDN-Cache-Control");
		response.headers.delete("Cache-Tag");
		return response;
	}
	const response = await next();
	applyCacheHeaders(cache, response, state.request);
	return response;
}
var compiledCacheRoutesMemo = createManifestMemo((manifest) => manifest.cacheConfig?.routes ? compileCacheRoutes(manifest.cacheConfig.routes, manifest.base, manifest.trailingSlash) : []);
/**
* Config-level cache routes compiled from `manifest.cacheConfig`, derived
* lazily on the first cache-seeded request.
*/
function getCompiledCacheRoutes(manifest) {
	return compiledCacheRoutesMemo.get(manifest);
}
// node_modules/astro/dist/core/session/driver.js
var sessionDriverMemo = createAsyncManifestMemo(async (manifest) => {
	if (manifest.sessionDriver) return (await manifest.sessionDriver())?.default || null;
	return null;
});
/** Resolves the session driver factory from the manifest, `null` when none. */
function getSessionDriver(manifest) {
	return sessionDriverMemo.get(manifest);
}
// node_modules/astro/dist/core/session/runtime.js
var PERSIST_SYMBOL = Symbol();
var DEFAULT_COOKIE_NAME = "astro-session";
var VALID_COOKIE_REGEX = /^[\w-]+$/;
var UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
var unflatten = (parsed, _) => {
	return unflatten$1(parsed, { URL: (href) => new URL(href) });
};
var stringify = (data, _) => {
	return stringify$1(data, { URL: (val) => val instanceof URL && val.href });
};
var AstroSession = class AstroSession {
	#cookies;
	#config;
	#cookieConfig;
	#cookieName;
	#storage;
	#data;
	#sessionID;
	#toDestroy = /* @__PURE__ */ new Set();
	#toDelete = /* @__PURE__ */ new Set();
	#dirty = false;
	#cookieSet = false;
	#sessionIDFromCookie = false;
	#partial = true;
	#logger;
	#driverFactory;
	static #sharedStorage = /* @__PURE__ */ new Map();
	constructor({ cookies, config, runtimeMode, driverFactory, mockStorage, logger }) {
		this.#logger = logger;
		if (!config) throw new AstroError({
			...SessionStorageInitError,
			message: SessionStorageInitError.message("No driver was defined in the session configuration and the adapter did not provide a default driver.")
		});
		this.#cookies = cookies;
		this.#driverFactory = driverFactory;
		const { cookie: cookieConfig = DEFAULT_COOKIE_NAME, ...configRest } = config;
		let cookieConfigObject;
		if (typeof cookieConfig === "object") {
			const { name = DEFAULT_COOKIE_NAME, ...rest } = cookieConfig;
			this.#cookieName = name;
			cookieConfigObject = rest;
		} else this.#cookieName = cookieConfig || DEFAULT_COOKIE_NAME;
		this.#cookieConfig = {
			sameSite: "lax",
			secure: runtimeMode === "production",
			path: "/",
			...cookieConfigObject,
			httpOnly: true
		};
		this.#config = configRest;
		if (mockStorage) this.#storage = mockStorage;
	}
	/**
	* Gets a session value. Returns `undefined` if the session or value does not exist.
	*/
	async get(key) {
		return (await this.#ensureData()).get(key)?.data;
	}
	/**
	* Checks if a session value exists.
	*/
	async has(key) {
		return (await this.#ensureData()).has(key);
	}
	/**
	* Gets all session values.
	*/
	async keys() {
		return (await this.#ensureData()).keys();
	}
	/**
	* Gets all session values.
	*/
	async values() {
		return [...(await this.#ensureData()).values()].map((entry) => entry.data);
	}
	/**
	* Gets all session entries.
	*/
	async entries() {
		return [...(await this.#ensureData()).entries()].map(([key, entry]) => [key, entry.data]);
	}
	/**
	* Deletes a session value.
	*/
	delete(key) {
		this.#data ??= /* @__PURE__ */ new Map();
		this.#data.delete(key);
		if (this.#partial) this.#toDelete.add(key);
		this.#dirty = true;
	}
	/**
	* Sets a session value. The session is created if it does not exist.
	*/
	set(key, value, { ttl } = {}) {
		if (!key) throw new AstroError({
			...SessionStorageSaveError,
			message: "The session key was not provided."
		});
		let cloned;
		try {
			cloned = unflatten(JSON.parse(stringify(value)));
		} catch (err) {
			throw new AstroError({
				...SessionStorageSaveError,
				message: `The session data for ${key} could not be serialized.`,
				hint: "See the devalue library for all supported types: https://github.com/rich-harris/devalue"
			}, { cause: err });
		}
		if (!this.#cookieSet) {
			this.#setCookie();
			this.#cookieSet = true;
		}
		this.#data ??= /* @__PURE__ */ new Map();
		const lifetime = ttl ?? this.#config.ttl;
		const expires = typeof lifetime === "number" ? Date.now() + lifetime * 1e3 : lifetime;
		this.#data.set(key, {
			data: cloned,
			expires
		});
		this.#dirty = true;
	}
	/**
	* Destroys the session, clearing the cookie and storage if it exists.
	*/
	destroy() {
		const cookieValue = this.#cookies.get(this.#cookieName)?.value;
		const sessionId = this.#sessionID ?? (cookieValue && UUID_REGEX.test(cookieValue) ? cookieValue : void 0);
		if (sessionId) this.#toDestroy.add(sessionId);
		this.#cookies.delete(this.#cookieName, this.#cookieConfig);
		this.#sessionID = void 0;
		this.#data = void 0;
		this.#cookieSet = false;
		this.#dirty = true;
	}
	/**
	* Regenerates the session, creating a new session ID. The existing session data is preserved.
	*/
	async regenerate() {
		let data = /* @__PURE__ */ new Map();
		try {
			data = await this.#ensureData();
		} catch (err) {
			this.#logger.error("session", `Failed to load session data during regeneration: ${err}`);
			this.#partial = false;
		}
		const oldSessionId = this.#sessionID;
		this.#sessionID = crypto.randomUUID();
		this.#sessionIDFromCookie = false;
		this.#data = data;
		this.#dirty = true;
		await this.#setCookie();
		if (oldSessionId && this.#storage) this.#storage.removeItem(oldSessionId).catch((err) => {
			this.#logger.error("session", `Failed to remove old session ${oldSessionId}: ${err}`);
		});
	}
	async [PERSIST_SYMBOL]() {
		if (!this.#dirty && !this.#toDestroy.size) return;
		const storage = await this.#ensureStorage();
		if (this.#dirty && this.#data) {
			const data = await this.#ensureData();
			this.#toDelete.forEach((key) => data.delete(key));
			const key = this.#ensureSessionID();
			let serialized;
			try {
				serialized = stringify(data);
			} catch (err) {
				throw new AstroError({
					...SessionStorageSaveError,
					message: SessionStorageSaveError.message("The session data could not be serialized.", this.#config.driver)
				}, { cause: err });
			}
			await storage.setItem(key, serialized);
			this.#dirty = false;
		}
		if (this.#toDestroy.size > 0) {
			const cleanupPromises = [...this.#toDestroy].map((sessionId) => storage.removeItem(sessionId).catch((err) => {
				this.#logger.error("session", `Failed to remove session ${sessionId}: ${err}`);
			}));
			await Promise.all(cleanupPromises);
			this.#toDestroy.clear();
		}
	}
	get sessionID() {
		return this.#sessionID;
	}
	/**
	* Loads a session from storage with the given ID, and replaces the current session.
	* Any changes made to the current session will be lost.
	* This is not normally needed, as the session is automatically loaded using the cookie.
	* However it can be used to restore a session where the ID has been recorded somewhere
	* else (e.g. in a database).
	*/
	async load(sessionID) {
		this.#sessionID = sessionID;
		this.#data = void 0;
		await this.#setCookie();
		await this.#ensureData();
	}
	/**
	* Sets the session cookie.
	*/
	async #setCookie() {
		if (!VALID_COOKIE_REGEX.test(this.#cookieName)) throw new AstroError({
			...SessionStorageSaveError,
			message: "Invalid cookie name. Cookie names can only contain letters, numbers, and dashes."
		});
		const value = this.#ensureSessionID();
		this.#cookies.set(this.#cookieName, value, this.#cookieConfig);
	}
	/**
	* Attempts to load the session data from storage, or creates a new data object if none exists.
	* If there is existing partial data, it will be merged into the new data object.
	*/
	async #ensureData() {
		if (this.#data && !this.#partial) return this.#data;
		this.#data ??= /* @__PURE__ */ new Map();
		if (!this.#sessionID && !this.#cookies.get(this.#cookieName)?.value) {
			this.#partial = false;
			return this.#data;
		}
		const raw = await (await this.#ensureStorage()).get(this.#ensureSessionID());
		if (!raw) {
			if (this.#sessionIDFromCookie) {
				this.#sessionID = crypto.randomUUID();
				this.#sessionIDFromCookie = false;
				if (this.#cookieSet) await this.#setCookie();
			}
			return this.#data;
		}
		try {
			const storedMap = unflatten(raw);
			if (!(storedMap instanceof Map)) {
				this.destroy();
				throw new AstroError({
					...SessionStorageInitError,
					message: SessionStorageInitError.message("The session data was an invalid type.", this.#config.driver)
				});
			}
			const now = Date.now();
			for (const [key, value] of storedMap) {
				const expired = typeof value.expires === "number" && value.expires < now;
				if (!this.#data.has(key) && !this.#toDelete.has(key) && !expired) this.#data.set(key, value);
			}
			this.#partial = false;
			return this.#data;
		} catch (err) {
			this.destroy();
			if (err instanceof AstroError) throw err;
			throw new AstroError({
				...SessionStorageInitError,
				message: SessionStorageInitError.message("The session data could not be parsed.", this.#config.driver)
			}, { cause: err });
		}
	}
	/**
	* Returns the session ID, generating a new one if it does not exist.
	*/
	#ensureSessionID() {
		if (!this.#sessionID) {
			const cookieValue = this.#cookies.get(this.#cookieName)?.value;
			if (cookieValue && UUID_REGEX.test(cookieValue)) {
				this.#sessionID = cookieValue;
				this.#sessionIDFromCookie = true;
			} else this.#sessionID = crypto.randomUUID();
		}
		return this.#sessionID;
	}
	/**
	* Ensures the storage is initialized.
	* This is called automatically when a storage operation is needed.
	*/
	async #ensureStorage() {
		if (this.#storage) return this.#storage;
		if (AstroSession.#sharedStorage.has(this.#config.driver)) {
			this.#storage = AstroSession.#sharedStorage.get(this.#config.driver);
			return this.#storage;
		}
		if (!this.#driverFactory) throw new AstroError({
			...SessionStorageInitError,
			message: SessionStorageInitError.message("Astro could not load the driver correctly. Does it exist?", this.#config.driver)
		});
		const driver = this.#driverFactory;
		try {
			this.#storage = createStorage({ driver: {
				...driver(this.#config.options),
				hasItem() {
					return false;
				},
				getKeys() {
					return [];
				}
			} });
			AstroSession.#sharedStorage.set(this.#config.driver, this.#storage);
			return this.#storage;
		} catch (err) {
			throw new AstroError({
				...SessionStorageInitError,
				message: SessionStorageInitError.message("Unknown error", this.#config.driver)
			}, { cause: err });
		}
	}
};
// node_modules/astro/dist/core/session/handler.js
var SESSION_KEY = "session";
/**
* Registers a session provider on the given `FetchState`. When
* `state.resolve('session')` is first called, the `AstroSession` is
* created lazily. When `state.finalizeAll()` runs, any mutations are
* persisted.
*
* No-op (returns synchronously) if sessions are not configured on the
* manifest, avoiding promise allocation on the hot path.
*/
function provideSession(state) {
	markFeatureUsed(state.manifest, FetchFeatures.sessions);
	const config = state.manifest.sessionConfig;
	if (!config) return;
	return provideSessionAsync(state, config);
}
async function provideSessionAsync(state, config) {
	const driverFactory = await getSessionDriver(state.manifest);
	if (!driverFactory) return;
	state.provide(SESSION_KEY, {
		create() {
			return new AstroSession({
				cookies: state.cookies,
				config,
				runtimeMode: getEnvironment(state.manifest).runtimeMode,
				driverFactory,
				mockStorage: null,
				logger: state.logger
			});
		},
		finalize(session) {
			return session[PERSIST_SYMBOL]();
		}
	});
}
// node_modules/astro/dist/core/app/validate-headers.js
/**
* Parses a potentially comma-separated multi-value header (as produced by
* proxy chains) and returns the first value, trimmed of whitespace.
* Returns `undefined` when the header is absent or empty.
*/
function getFirstForwardedValue(multiValueHeader) {
	return multiValueHeader?.toString().split(",").map((e) => e.trim())[0];
}
/**
* A host is a hostname (DNS name or IPv4 address) with an optional port. Anything else,
* such as userinfo (`user@`), path, query or fragment characters, whitespace or
* percent-encoding, is not a valid `Host`/`X-Forwarded-Host` value.
*/
var HOST_RE = /^[\w-]+(?:\.[\w-]+)*(?::\d{1,5})?$/;
/**
* Returns the host only if it is a plain `hostname[:port]`, otherwise `undefined`.
*/
function sanitizeHost(host) {
	if (!host) return void 0;
	if (!HOST_RE.test(host)) return void 0;
	return host;
}
/**
* Parses a `Host`/`X-Forwarded-Host` value into its hostname and port. Returns
* `undefined` for anything that isn't a plain `hostname[:port]`.
*/
function parseHost(host) {
	const sanitized = sanitizeHost(host);
	if (!sanitized) return void 0;
	const [hostname, port] = sanitized.split(":");
	const urlString = `http://${sanitized}`;
	if (!URL.canParse(urlString)) return void 0;
	const url = new URL(urlString);
	if (url.username !== "" || url.password !== "" || url.hostname !== hostname.toLowerCase()) return;
	return {
		host: sanitized,
		hostname: url.hostname,
		port
	};
}
/**
* Whether a single entry allows this protocol, hostname and port together, using the same
* rules as image `remotePatterns` (see `matchOrigin`).
*
* - `port` is the port of the host (e.g. from `example.com:8080`).
* - `forwardedPort` is the `X-Forwarded-Port` value. It is only allowed by an entry that
*   lists it explicitly.
*/
function matchesEntry(entry, protocol, host, forwardedPort) {
	const url = {
		protocol: `${protocol}:`,
		hostname: host.hostname,
		port: host.port ?? ""
	};
	if (forwardedPort !== void 0) return Boolean(entry.port) && matchOrigin({
		...url,
		port: forwardedPort
	}, entry);
	return matchOrigin(url, entry);
}
function matchesAnyEntry(allowedDomains, protocol, host, forwardedPort) {
	return allowedDomains.some((entry) => matchesEntry(entry, protocol, host, forwardedPort));
}
/**
* Validate a host against allowedDomains.
* Returns the host only if it matches an allowed pattern; otherwise, undefined.
* This prevents SSRF attacks by ensuring the Host header is trusted.
*/
function validateHost(host, protocol, allowedDomains) {
	if (!allowedDomains || allowedDomains.length === 0) return void 0;
	const parsed = parseHost(host);
	if (!parsed) return void 0;
	return matchesAnyEntry(allowedDomains, protocol, parsed) ? parsed.host : void 0;
}
/** A protocol value such as `https`, without the trailing colon. */
var PROTOCOL_RE = /^[a-z][a-z0-9+.-]*$/i;
/**
* Validate forwarded headers (proto, host, port) against allowedDomains.
*
* Protocol, host and port are validated together against each entry, never one at a time:
* - The forwarded host is accepted if an entry allows it with the forwarded protocol, or
*   with `fallback.protocol` (the protocol the server would otherwise use).
* - The forwarded protocol is accepted only if an entry for the host in use (the accepted
*   forwarded host, or else `fallback.host`) allows it. If no entry matches that host, the
*   forwarded protocol is not trusted.
* - The forwarded port is accepted only if the entry for the host in use lists it.
*
* Returns the values to apply. Values that aren't returned must not be applied.
*
* @param fallback What the server would use without forwarded headers: the protocol of the
*   connection or platform request, and the `Host` header or request URL host.
*/
function validateForwardedHeaders(forwardedProtocol, forwardedHost, forwardedPort, allowedDomains, fallback) {
	if (!allowedDomains || allowedDomains.length === 0) return {};
	const protocol = forwardedProtocol && PROTOCOL_RE.test(forwardedProtocol) ? forwardedProtocol.toLowerCase() : void 0;
	const port = forwardedPort && /^\d{1,5}$/.test(forwardedPort) ? forwardedPort : void 0;
	const protocols = protocol ? [protocol, fallback.protocol] : [fallback.protocol];
	/**
	* Finds the first protocol that an entry allows for this host, and whether the forwarded
	* port is allowed with it. A forwarded port that isn't listed for the host is dropped
	* rather than rejecting the host.
	*/
	const resolve = (host, candidates) => {
		for (const candidate of candidates) {
			if (port !== void 0 && matchesAnyEntry(allowedDomains, candidate, host, port)) return {
				protocol: candidate,
				port
			};
			if (matchesAnyEntry(allowedDomains, candidate, host)) return {
				protocol: candidate,
				port: void 0
			};
		}
	};
	const result = {};
	const parsedForwardedHost = parseHost(forwardedHost);
	const forwardedMatch = parsedForwardedHost && resolve(parsedForwardedHost, protocols);
	if (parsedForwardedHost && forwardedMatch) {
		result.host = parsedForwardedHost.host;
		if (protocol !== void 0 && forwardedMatch.protocol === protocol) result.protocol = protocol;
		if (forwardedMatch.port !== void 0) result.port = forwardedMatch.port;
		return result;
	}
	const parsedFallbackHost = parseHost(fallback.host);
	const fallbackMatch = parsedFallbackHost && resolve(parsedFallbackHost, protocols);
	if (fallbackMatch) {
		if (protocol !== void 0 && fallbackMatch.protocol === protocol) result.protocol = protocol;
		if (fallbackMatch.port !== void 0) result.port = fallbackMatch.port;
	}
	return result;
}
// node_modules/astro/dist/core/output-filename.js
function getOutputFilename(buildFormat, name, routeData) {
	if (routeData.type === "endpoint") return name;
	if (name === "/" || name === "") return name === "" ? "index.html" : "/index.html";
	if (buildFormat === "file" || STATUS_CODE_PAGES.has(name)) return `${(0, path_exports.removeTrailingForwardSlash)(name || "index")}.html`;
	if (buildFormat === "preserve" && !routeData.isIndex) return `${(0, path_exports.removeTrailingForwardSlash)(name || "index")}.html`;
	return `${(0, path_exports.removeTrailingForwardSlash)(name)}/index.html`;
}
// node_modules/astro/dist/core/errors/default-handler.js
/**
* The default error strategy used in production SSR. Attempts to render the
* matching error route (404.astro / 500.astro), falling back to a plain
* response with the given status. Handles prerendered error pages via
* `prerenderedErrorPageFetch`.
*
* @param streaming Whether to stream the rendered error page. When `undefined`,
*   the environment default (`defaultStreaming`) applies.
*/
async function renderDefaultError(manifest, request, { status, response: originalResponse, skipMiddleware = false, error, pathname, ...resolvedRenderOptions }, streaming) {
	const resolvedPathname = pathname ?? new FetchState(manifest, request).pathname;
	const routeTable = getRouteTable(manifest);
	const errorRouteData = matchRoute$1(getErrorRoutePath(resolvedPathname, status, routeTable.routes, manifest.i18n?.locales, manifest.trailingSlash === "always"), routeTable);
	const url = new URL(request.url);
	if (errorRouteData) {
		if (errorRouteData.prerender) {
			const allowedDomains = manifest.allowedDomains;
			const safeOrigin = validateHost(url.host, url.protocol.replace(":", ""), allowedDomains) ? url.origin : `${url.protocol}//localhost`;
			const statusURL = new URL(`${removeTrailingForwardSlash$3(manifest.base)}${getOutputFilename(manifest.buildFormat, errorRouteData.route, errorRouteData)}`, safeOrigin);
			if (statusURL.toString() !== request.url && resolvedRenderOptions.prerenderedErrorPageFetch) try {
				const newResponse = mergeResponses(await resolvedRenderOptions.prerenderedErrorPageFetch(statusURL.toString()), originalResponse, {
					status,
					removeContentEncodingHeaders: true
				});
				prepareResponse(newResponse, resolvedRenderOptions);
				return newResponse;
			} catch {
				const response = mergeResponses(new Response(null, { status }), originalResponse);
				prepareResponse(response, resolvedRenderOptions);
				return response;
			}
		}
		const mod = await getEnvironment(manifest).getComponentByRoute(manifest, errorRouteData);
		const errorState = new FetchState(manifest, request);
		if (streaming !== void 0) errorState.streaming = streaming;
		errorState.skipMiddleware = skipMiddleware;
		errorState.clientAddress = resolvedRenderOptions.clientAddress;
		errorState.routeData = errorRouteData;
		errorState.pathname = resolvedPathname;
		errorState.status = status;
		errorState.componentInstance = mod;
		errorState.locals = resolvedRenderOptions.locals ?? {};
		errorState.initialProps = { error };
		try {
			await provideSession(errorState);
			await provideCache(errorState);
			const response = await handleMiddleware(errorState, handlePages);
			if (rewroteToEmptyErrorResponse(skipMiddleware, errorRouteData, errorState.routeData, response)) return renderDefaultError(manifest, request, {
				...resolvedRenderOptions,
				status,
				error,
				response: originalResponse,
				skipMiddleware: true,
				pathname: resolvedPathname
			}, streaming);
			const newResponse = mergeResponses(response, originalResponse);
			prepareResponse(newResponse, resolvedRenderOptions);
			return newResponse;
		} catch {
			if (skipMiddleware === false) return renderDefaultError(manifest, request, {
				...resolvedRenderOptions,
				status,
				error,
				response: originalResponse,
				skipMiddleware: true,
				pathname: resolvedPathname
			}, streaming);
		} finally {
			await errorState.finalizeAll();
		}
	}
	const response = mergeResponses(new Response(null, { status }), originalResponse);
	prepareResponse(response, resolvedRenderOptions);
	return response;
}
function mergeResponses(newResponse, originalResponse, override) {
	let newResponseHeaders = newResponse.headers;
	if (override?.removeContentEncodingHeaders) {
		newResponseHeaders = new Headers(newResponseHeaders);
		newResponseHeaders.delete("Content-Encoding");
		newResponseHeaders.delete("Content-Length");
	}
	if (!originalResponse) {
		if (override !== void 0) return new Response(newResponse.body, {
			status: override.status,
			statusText: newResponse.statusText,
			headers: newResponseHeaders
		});
		return newResponse;
	}
	const status = override?.status ? override.status : originalResponse.status === 200 ? newResponse.status : originalResponse.status;
	try {
		originalResponse.headers.delete("Content-type");
		originalResponse.headers.delete("Content-Length");
		originalResponse.headers.delete("Transfer-Encoding");
	} catch {}
	const newHeaders = new Headers();
	const seen = /* @__PURE__ */ new Set();
	for (const [name, value] of originalResponse.headers) {
		newHeaders.append(name, value);
		seen.add(name.toLowerCase());
	}
	for (const [name, value] of newResponseHeaders) {
		const lower = name.toLowerCase();
		if (!seen.has(lower) || lower === "set-cookie") newHeaders.append(name, value);
	}
	const mergedResponse = new Response(newResponse.body, {
		status,
		statusText: status === 200 ? newResponse.statusText : originalResponse.statusText,
		headers: newHeaders
	});
	const originalCookies = getCookiesFromResponse(originalResponse);
	const newCookies = getCookiesFromResponse(newResponse);
	if (originalCookies) {
		if (newCookies) originalCookies.merge(newCookies);
		attachCookiesToResponse(mergedResponse, originalCookies);
	} else if (newCookies) attachCookiesToResponse(mergedResponse, newCookies);
	return mergedResponse;
}
// node_modules/astro/dist/core/errors/build-handler.js
/**
* The error strategy used during static build / prerendering.
*
* - For 500 errors, returns the original response if present, otherwise
*   throws so the build surfaces the underlying error to the developer.
* - For other errors (e.g. 404), delegates to `renderDefaultError` with
*   `prerenderedErrorPageFetch` cleared (the build pipeline can't fetch
*   prerendered pages the way production SSR can).
*/
async function renderBuildError(manifest, request, options) {
	if (options.status === 500) {
		if (options.response) return options.response;
		throw options.error;
	}
	return renderDefaultError(manifest, request, {
		...options,
		prerenderedErrorPageFetch: void 0
	});
}
// node_modules/astro/dist/core/errors/dev-handler.js
/**
* The dev-server error strategy. Renders custom 404/500 routes if the user
* has them, otherwise throws so Vite's dev overlay is shown. Shared between
* the Vite dev server and the non-runnable dev pipeline; only
* `shouldInjectCspMetaTags` differs between them (carried by the
* environment record's `injectCspMetaTagsOnErrorPages` static).
*/
async function renderDevError(manifest, request, { skipMiddleware = false, error, status, response: _response, pathname, ...resolvedRenderOptions }, { shouldInjectCspMetaTags }) {
	if (isAstroError(error) && [MiddlewareNoDataOrNextCalled.name, MiddlewareNotAResponse.name].includes(error.name)) throw error;
	const resolvedPathname = pathname ?? new FetchState(manifest, request).pathname;
	const renderRoute = async (routeData) => {
		try {
			const preloadedComponent = await getEnvironment(manifest).getComponentByRoute(manifest, routeData);
			const errorState = new FetchState(manifest, request);
			errorState.skipMiddleware = skipMiddleware;
			errorState.clientAddress = resolvedRenderOptions.clientAddress;
			errorState.shouldInjectCspMetaTags = shouldInjectCspMetaTags ? !!manifest.csp : false;
			errorState.routeData = routeData;
			errorState.pathname = resolvedPathname;
			errorState.status = status;
			errorState.componentInstance = preloadedComponent;
			errorState.locals = resolvedRenderOptions.locals ?? {};
			errorState.initialProps = { error };
			await provideCache(errorState);
			const response = await handleMiddleware(errorState, handlePages);
			if (rewroteToEmptyErrorResponse(skipMiddleware, routeData, errorState.routeData, response)) return renderDevError(manifest, request, {
				...resolvedRenderOptions,
				status,
				error,
				skipMiddleware: true,
				pathname: resolvedPathname
			}, { shouldInjectCspMetaTags });
			if (error) getLogger(manifest).error("router", error.stack || error.message);
			return response;
		} catch (_err) {
			if (skipMiddleware === false) return renderDevError(manifest, request, {
				...resolvedRenderOptions,
				status: 500,
				skipMiddleware: true,
				error: _err,
				pathname: resolvedPathname
			}, { shouldInjectCspMetaTags });
			throw _err;
		}
	};
	if (status === 404) {
		const custom404 = getCustom404Route(getRouteTable(manifest));
		if (custom404) return renderRoute(custom404);
	}
	const custom500 = getCustom500Route(getRouteTable(manifest));
	if (!custom500) throw error;
	else return renderRoute(custom500);
}
// node_modules/astro/dist/core/errors/handler.js
/**
* Renders the error page (404.astro / 500.astro or a plain response) for a
* request, dispatching to the strategy the manifest's environment selects:
* production/container default, dev (overlay + custom error routes, with or
* without CSP meta-tag injection), or build (500s throw so the build fails).
*
* @param streaming The app's streaming flag for the production default
*   strategy. When `undefined`, the environment default applies.
*/
function renderErrorPage(manifest, request, options, streaming) {
	const env = getEnvironment(manifest);
	switch (env.errorStrategy) {
		case "dev": return renderDevError(manifest, request, options, { shouldInjectCspMetaTags: env.injectCspMetaTagsOnErrorPages });
		case "build": return renderBuildError(manifest, request, options);
		case "default": return renderDefaultError(manifest, request, options, streaming);
	}
}
/**
* Dispatches an internal error render for a request flowing through the
* handler chain: through the facade's late-bound `renderError` hook when the
* state was built by `BaseApp.render`'s fast path (preserving instance
* overrides/reassignments, e.g. cloudflare's prerender-error propagation),
* else through the environment's strategy via {@link renderErrorPage}.
*/
function renderErrorFromState(state, request, options) {
	if (state.renderError) return state.renderError(request, options);
	return renderErrorPage(state.manifest, request, options);
}
/**
* Whether a middleware rewrite (`ctx.rewrite()` / `next(payload)`) issued while
* rendering the error page dead-ended in another empty reroutable (404/500)
* response. The rewrite swaps the state's routeData away from the error route,
* so returning that render as-is would produce a blank page; the error handler
* should instead retry rendering the error page without middleware.
*
* @param skipMiddleware Whether middleware was already skipped for this render.
* @param errorRouteData The error route matched before middleware ran.
* @param renderedRouteData The route data on the state after middleware ran.
* @param response The response produced by the middleware-driven render.
*/
function rewroteToEmptyErrorResponse(skipMiddleware, errorRouteData, renderedRouteData, response) {
	return skipMiddleware === false && renderedRouteData !== errorRouteData && response.body === null && REROUTABLE_STATUS_CODES.includes(response.status);
}
// node_modules/astro/dist/core/middleware/callMiddleware.js
/**
* Utility function that is in charge of calling the middleware.
*
* It accepts a `R` generic, which usually is the `Response` returned.
* It is a generic because endpoints can return a different payload.
*
* When calling a middleware, we provide a `next` function, this function might or
* might not be called.
*
* A middleware, to behave correctly, can:
* - return a `Response`;
* - call `next`;
*
* Failing doing so will result an error. A middleware can call `next` and do not return a
* response. A middleware cannot call `next` and return a new `Response` from scratch (maybe with a redirect).
*
* ```js
* const onRequest = async (context, next) => {
*   const response = await next(context);
*   return response;
* }
* ```
*
* ```js
* const onRequest = async (context, next) => {
*   context.locals = "foo";
*   next();
* }
* ```
*
* @param onRequest The function called which accepts a `context` and a `resolve` function
* @param apiContext The API context
* @param responseFunction A callback function that should return a promise with the response
*/
async function callMiddleware(onRequest, apiContext, responseFunction) {
	let nextCalled = false;
	let responseFunctionPromise = void 0;
	const next = async (payload) => {
		nextCalled = true;
		responseFunctionPromise = responseFunction(apiContext, payload);
		return responseFunctionPromise;
	};
	const middlewarePromise = onRequest(apiContext, next);
	return await Promise.resolve(middlewarePromise).then(async (value) => {
		if (nextCalled) {
			/**
			* Then we check if a value is returned. If so, we need to return the value returned by the
			* middleware.
			* e.g.
			* ```js
			* 	const response = await next();
			* 	const new Response(null, { status: 500, headers: response.headers });
			* ```
			*/
			if (typeof value !== "undefined") {
				if (value instanceof Response === false) throw new AstroError(MiddlewareNotAResponse);
				return value;
			} else 
			/**
			* Here we handle the case where `next` was called and returned nothing.
			*/
			if (responseFunctionPromise) return responseFunctionPromise;
			else throw new AstroError(MiddlewareNotAResponse);
		} else if (typeof value === "undefined")
 /**
		* There might be cases where `next` isn't called and the middleware **must** return
		* something.
		*
		* If not thing is returned, then we raise an Astro error.
		*/
		throw new AstroError(MiddlewareNoDataOrNextCalled);
		else if (value instanceof Response === false) throw new AstroError(MiddlewareNotAResponse);
		else return value;
	});
}
// node_modules/astro/dist/core/middleware/load.js
var resolvedMiddleware = /* @__PURE__ */ new WeakMap();
var middlewareMemo = createAsyncManifestMemo(async (manifest) => {
	let handler;
	if (manifest.middleware) {
		const internalMiddlewares = [(await manifest.middleware()).onRequest ?? NOOP_MIDDLEWARE_FN];
		if (manifest.checkOrigin) internalMiddlewares.unshift(createOriginCheckMiddleware());
		handler = sequence(...internalMiddlewares);
	} else handler = NOOP_MIDDLEWARE_FN;
	resolvedMiddleware.set(manifest, handler);
	return handler;
});
/**
* Resolves the middleware from the manifest and returns the `onRequest`
* function (prefixed with the origin-check middleware when configured). If
* `onRequest` isn't there, it returns a no-op function.
*/
function getMiddleware(manifest) {
	return middlewareMemo.get(manifest);
}
// node_modules/astro/dist/core/middleware/astro-middleware.js
/**
* Runs Astro's middleware chain (origin check + user `onRequest`) for a
* single render, reading the composed middleware from the manifest and
* per-request data (componentInstance, slots, props, API contexts) off the
* supplied `FetchState`. The actual route dispatch (endpoint / redirect /
* page / fallback) is supplied by the caller as `renderRouteCallback` —
* typically `handlePages`.
*/
async function handleMiddleware(state, renderRouteCallback) {
	markFeatureUsed(state.manifest, FetchFeatures.middleware);
	await state.getProps();
	const apiContext = state.getAPIContext();
	state.counter++;
	if (state.counter === 4) return new Response("Loop Detected", {
		status: 508,
		statusText: "Astro detected a loop where you tried to call the rewriting logic more than four times."
	});
	const next = async (ctx, payload) => {
		if (payload) {
			state.logger.debug("router", "Called rewriting to:", payload);
			applyRewriteToState(state, payload, await getEnvironment(state.manifest).tryRewrite(state.manifest, payload, state.request));
		}
		return renderRouteCallback(state, ctx);
	};
	let response;
	if (state.skipMiddleware) response = await next(apiContext);
	else {
		const middleware = await getMiddleware(state.manifest);
		response = await callMiddleware(sequence(middleware), apiContext, next);
	}
	attachCookiesToResponse(response, state.cookies);
	state.response = response;
	return response;
}
// node_modules/astro/dist/core/util/normalized-url.js
/**
* Creates a normalized URL from a request URL string.
* Decodes and validates the pathname, collapses duplicate slashes.
*/
function createNormalizedUrl(requestUrl) {
	return normalizeUrl(new URL(requestUrl));
}
/**
* Assigns `url.pathname` only when the value differs.
* The setter re-parses the whole URL, so a no-op write is still expensive.
*/
function setPathname(url, pathname) {
	if (url.pathname !== pathname) url.pathname = pathname;
}
/**
* Normalizes an already-parsed URL in place: decodes and validates the
* pathname, collapses duplicate slashes. Returns the same URL object.
*
* Collapse runs after the decode is written back: the pathname setter
* rewrites `\` to `/`, so a decoded backslash only becomes `//` once assigned.
*/
function normalizeUrl(url) {
	try {
		setPathname(url, validateAndDecodePathname(url.pathname));
	} catch {
		try {
			setPathname(url, decodeURI(url.pathname));
		} catch {}
	}
	setPathname(url, collapseDuplicateSlashes(url.pathname));
	return url;
}
// node_modules/astro/dist/core/rewrites/handler.js
/**
* Validates and applies a rewrite target to the given `FetchState`.
*
* - Validates that SSR→prerender rewrites are not attempted (except
*   for i18n fallback routes).
* - Mutates `state` to reflect the new route: request, URL, cookies,
*   params, pathname, component instance, etc.
* - Invalidates cached API contexts so they're re-derived from the
*   new route.
*
* Called by both `executeRewrite()` (user-triggered `Astro.rewrite`)
* and `handleMiddleware` (middleware `next(payload)`).
*/
function applyRewriteToState(state, payload, { routeData, componentInstance, newUrl, pathname }, { mergeCookies = false } = {}) {
	const oldPathname = state.pathname;
	const isI18nFallback = routeData.fallbackRoutes && routeData.fallbackRoutes.length > 0;
	if (state.manifest.serverLike && !state.routeData.prerender && routeData.prerender && !isI18nFallback) throw new AstroError({
		...ForbiddenRewrite,
		message: ForbiddenRewrite.message(state.pathname, pathname, routeData.component),
		hint: ForbiddenRewrite.hint(routeData.component)
	});
	state.routeData = routeData;
	state.componentInstance = componentInstance;
	if (payload instanceof Request) state.request = payload;
	else state.request = copyRequest(newUrl, state.request, routeData.prerender, state.logger, state.routeData.route);
	state.url = createNormalizedUrl(state.request.url);
	if (mergeCookies) {
		const newCookies = new AstroCookies(state.request, state.logger);
		if (state.cookies) newCookies.merge(state.cookies);
		state.cookies = newCookies;
	}
	state.params = getParams(routeData, pathname);
	state.pathname = pathname;
	state.isRewriting = true;
	state.status = 200;
	setOriginPathname(state.request, oldPathname, state.manifest.trailingSlash, state.manifest.buildFormat);
	state.invalidateContexts();
}
/**
* Executes a user-triggered rewrite (`Astro.rewrite(...)` /
* `ctx.rewrite(...)`) against a `FetchState`. Resolves the rewrite
* target via the environment's `tryRewrite`, validates it, mutates the
* `FetchState` to reflect the new route, and re-runs the middleware
* and page dispatch to produce the new response.
*/
async function executeRewrite(state, payload) {
	state.logger.debug("router", "Calling rewrite: ", payload);
	applyRewriteToState(state, payload, await getEnvironment(state.manifest).tryRewrite(state.manifest, payload, state.request), { mergeCookies: true });
	state.resetRenderResult();
	return handleMiddleware(state, handlePages);
}
// node_modules/astro/dist/core/i18n/domain.js
/**
* For domain-based i18n routing strategies, derives the locale-prefixed
* pathname from the request's `Host` header rather than its URL. For example,
* a request for `/foo` served from `https://example.fr` resolves to `/fr/foo`.
*
* Returns `undefined` when the strategy isn't domain-based or the host isn't
* mapped to a locale — in which case normal pathname routing applies.
*
*/
function computePathnameFromDomain(request, url, i18n, base, trailingSlash, allowedDomains, logger, pathnameFromRequest) {
	let pathname = void 0;
	if (i18n && (i18n.strategy === "domains-prefix-always" || i18n.strategy === "domains-prefix-other-locales" || i18n.strategy === "domains-prefix-always-no-redirect")) {
		const requestHost = request.headers.get("Host") ?? void 0;
		const validated = validateForwardedHeaders(getFirstForwardedValue(request.headers.get("X-Forwarded-Proto") ?? void 0), getFirstForwardedValue(request.headers.get("X-Forwarded-Host") ?? void 0), getFirstForwardedValue(request.headers.get("X-Forwarded-Port") ?? void 0), allowedDomains, {
			protocol: url.protocol.slice(0, -1),
			host: requestHost ?? url.host
		});
		const protocol = validated.protocol ? `${validated.protocol}:` : url.protocol;
		const validatedRequestHost = allowedDomains?.length ? validateHost(requestHost, protocol.slice(0, -1), allowedDomains) : requestHost;
		const host = validated.host ?? validatedRequestHost;
		if (host && protocol) try {
			let locale;
			const hostAsUrl = new URL(`${protocol}//${host}`);
			if (hostAsUrl.username || hostAsUrl.password) return;
			hostAsUrl.port = "";
			for (const [domainKey, localeValue] of Object.entries(i18n.domainLookupTable)) {
				const domainKeyAsUrl = new URL(domainKey);
				if (hostAsUrl.host === domainKeyAsUrl.host && hostAsUrl.protocol === domainKeyAsUrl.protocol) {
					locale = localeValue;
					break;
				}
			}
			if (locale) {
				const requestPathname = pathnameFromRequest ?? stripRequestBase(url.pathname, base);
				pathname = prependForwardSlash$2(joinPaths(normalizeTheLocale(locale), requestPathname));
				if (trailingSlash === "always") pathname = appendForwardSlash(pathname);
				else if (trailingSlash === "never") pathname = removeTrailingForwardSlash$3(pathname);
				else if (url.pathname.endsWith("/")) pathname = appendForwardSlash(pathname);
			}
		} catch (e) {
			logger.error("router", `Astro tried to parse ${protocol}//${host} as an URL, but it threw a parsing error. Check the X-Forwarded-Host and X-Forwarded-Proto headers.`);
			logger.error("router", `Error: ${e}`);
		}
	}
	return pathname;
}
// node_modules/astro/dist/core/manifest/derived.js
var sites = createManifestMemo((manifest) => manifest.site ? new URL(manifest.site) : void 0);
/** The manifest's `site` as a `URL` (used for `Astro.site`). */
function getSite(manifest) {
	return sites.get(manifest);
}
// node_modules/astro/dist/core/server-islands/mappings.js
/**
* The server-island mappings for a manifest. Deliberately NOT memoized: the
* manifest thunk is a module import, which is cheap.
*/
async function getServerIslands(manifest) {
	if (manifest.serverIslandMappings) return manifest.serverIslandMappings();
	return {
		serverIslandMap: /* @__PURE__ */ new Map(),
		serverIslandNameMap: /* @__PURE__ */ new Map()
	};
}
// node_modules/astro/dist/core/fetch/fetch-state.js
var slotValuesSymbol = Symbol("astro.slotValues");
/** Captures the body of each `<script>` element in an HTML string. */
var INLINE_SCRIPT_RE = /<script\b[^>]*>([\s\S]*?)<\/script>/g;
/**
* Retrieves the `FetchState` stashed on an `APIContext` by
* `FetchState.getAPIContext()`. Throws if not found — this indicates
* the context was not created through Astro's request pipeline.
*/
function getFetchStateFromAPIContext(context) {
	const state = context[fetchStateSymbol];
	if (!state) throw new Error("FetchState not found on APIContext. This is an internal error — the context was not created through Astro's request pipeline.");
	return state;
}
/**
* External `<link href>` / `<script src>` entries are stored with empty
* `children`. Hashing that empty string puts the SHA of `''` in CSP and
* disables `'unsafe-inline'` for that directive.
*/
function isInlineCspHeadContent(element) {
	if (!element.children) return false;
	const props = element.props ?? {};
	return props.href == null && props.src == null;
}
/**
* Holds per-request state as it flows through the handler pipeline.
*
* **This class is user-facing** via `astro/fetch` and `astro/hono`.
* The {@link AstroFetchState} interface defines the stable public
* surface. Members not on that interface are internal and
* may change without notice.
*
* Performance note: fields on this class are plain properties — ES
* private fields (`#foo`) have a non-zero per-access cost in V8
* which is measurable on the hot render path, so `#` is used only
* for rarely-accessed memoized caches and Maps.
*/
var FetchState = class {
	/** The manifest — the single ambient source of static, build-time data. */
	manifest;
	/** The manifest's identity-stable logger, captured once at construction. */
	logger;
	/**
	* Whether page renders stream. From the facade hooks on the fast path,
	* else the environment's default.
	*/
	streaming;
	/**
	* Internal facade hook: late-bound `app.renderError` dispatch. Undefined on
	* bare and custom-handler paths — those fall through to the environment's
	* error strategy (`renderErrorPage`).
	*/
	renderError;
	/**
	* Internal facade hook: late-bound `app.logThisRequest` dispatch. Undefined
	* on bare and custom-handler paths — those fall through to the
	* environment's `logRequest` behavior.
	*/
	logRequest;
	/**
	* The request to render. Mutated during rewrites so subsequent renders
	* see the rewritten URL.
	*/
	request;
	routeData;
	/**
	* The pathname to use for routing and rendering. Starts out as the raw,
	* base-stripped, decoded pathname from the request. May be further
	* normalized by `handleRequest` after routeData is known (in dev, when
	* the matched route has no `.html` extension, `.html` / `/index.html`
	* suffixes are stripped).
	*/
	pathname;
	/** Resolved render options (addCookieHeader, clientAddress, locals, etc.). */
	renderOptions;
	/** When the request started, used to log duration. */
	timeStart;
	/**
	* The route's loaded component module. Set before middleware runs; may
	* be swapped during in-flight rewrites from inside the middleware chain.
	*/
	componentInstance;
	/**
	* Slot overrides supplied by the container API. `undefined` for HTTP
	* requests — `PagesHandler` coalesces to `{}` on read so we don't
	* allocate an empty object per request.
	*/
	slots;
	/**
	* The `Response` produced by handlers, if any. Set after page
	* rendering or middleware completes.
	*/
	response;
	/** Explicitly assigned status; `undefined` until a caller sets one. */
	#status;
	/**
	* Default HTTP status for the rendered response. Callers override
	* before rendering runs (e.g. `handleRequest` sets this from
	* `BaseApp.getDefaultStatusCode`; error handlers set `404` / `500`).
	* Reads `200` until assigned.
	*/
	get status() {
		return this.#status ?? 200;
	}
	set status(value) {
		this.#status = value;
	}
	/**
	* Sets `status` from the matched route (see `getDefaultStatusCode`)
	* unless a caller already assigned one.
	*/
	applyDefaultStatus() {
		if (this.#status === void 0 && this.routeData) this.#status = getDefaultStatusCode(this.manifest, this.routeData, this.pathname);
	}
	/** Whether user middleware should be skipped for this request. */
	skipMiddleware = false;
	/**
	* Set to `true` when the request path was encoded too many times to fully
	* decode, or is not valid percent-encoded UTF-8 (see
	* {@link validateAndDecodePathname}). These requests are rejected with a
	* `400` before middleware or routing run.
	*/
	invalidEncoding = false;
	/** A flag that tells the render content if the rewriting was triggered. */
	isRewriting = false;
	/** A safety net in case of loops (rewrite counter). */
	counter = 0;
	/** Cookies for this request. Created lazily on first access. */
	cookies;
	/** Route params derived from routeData + pathname. Computed lazily. */
	#params;
	get params() {
		if (!this.#params && this.routeData) this.#params = getParams(this.routeData, this.pathname);
		return this.#params;
	}
	set params(value) {
		this.#params = value;
	}
	/** Normalized URL for this request. */
	url;
	/** Client address for this request. */
	clientAddress;
	/** Whether this is a partial render (container API). */
	partial;
	/** Internal metadata about the current response route type. */
	responseRouteType;
	/** Internal flag to prevent rerouting this response to an error page. */
	skipErrorReroute = false;
	/** Whether to inject CSP meta tags. */
	shouldInjectCspMetaTags;
	/** Request-scoped locals object, shared with user middleware. */
	locals = {};
	/**
	* Memoized `props` (see `getProps`). `null` means "not yet computed"
	* — using `null` (rather than `undefined`) keeps the hidden class
	* stable and distinct from a valid-but-empty result.
	*/
	props = null;
	/** Memoized `ActionAPIContext` (see `getActionAPIContext`). */
	actionApiContext = null;
	/** Memoized `APIContext` (see `getAPIContext`). */
	apiContext = null;
	/** Registered context providers keyed by name. Lazy-initialized on first provide(). */
	#providers;
	/** Cached values from resolved providers. Lazy-initialized on first resolve(). */
	#providersResolvedValues;
	/** Cached promise for lazy component instance loading. */
	#componentInstancePromise;
	/** SSR result for the current page render. */
	result;
	/**
	* CSP operations called before the SSR result exists (e.g. from middleware before
	* `next()`). They are replayed on every result created by `createResult`.
	*/
	#pendingCspOperations = [];
	/** Initial props (from container/error handler). */
	initialProps = {};
	/** Memoized Astro page partial. */
	#astroPagePartial;
	/**
	* Locale-prefixed pathname derived from the Host header for domain-based
	* i18n routing (e.g. `/en/boats/1/foo`), or `undefined` when the request
	* isn't served from a locale-mapped domain. When set, `this.pathname` is
	* derived from it so locale/param resolution match the route pattern.
	*/
	#domainPathname;
	/** Memoized current locale. */
	#currentLocale;
	/** Memoized preferred locale. */
	#preferredLocale;
	/** Memoized preferred locale list. */
	#preferredLocaleList;
	constructor(manifest, request, options, hooks) {
		this.manifest = manifest;
		this.logger = getLogger(manifest);
		this.streaming = hooks?.streaming ?? getEnvironment(manifest).defaultStreaming(manifest);
		this.renderError = hooks?.renderError;
		this.logRequest = hooks?.logRequest;
		this.request = request;
		options ??= getRenderOptions(request);
		this.routeData = options?.routeData;
		const self = this;
		this.renderOptions = {
			...options ?? {
				addCookieHeader: false,
				clientAddress: void 0,
				prerenderedErrorPageFetch: fetch,
				routeData: void 0,
				waitUntil: void 0
			},
			get locals() {
				return self.locals;
			}
		};
		this.componentInstance = void 0;
		this.slots = void 0;
		const url = new URL(request.url);
		const publicPathname = this.#normalizePathname(url.pathname);
		const pathname = this.#computePathname(publicPathname);
		setPathname(url, publicPathname);
		setPathname(url, collapseDuplicateSlashes(url.pathname));
		const domainPathname = computePathnameFromDomain(request, url, manifest.i18n, manifest.base, manifest.trailingSlash, manifest.allowedDomains, this.logger, pathname);
		if (domainPathname) {
			this.#domainPathname = domainPathname;
			this.pathname = domainPathname;
		} else this.pathname = pathname;
		this.timeStart = performance.now();
		this.clientAddress = options?.clientAddress;
		this.locals = options?.locals ?? {};
		this.url = url;
		this.cookies = new AstroCookies(request, this.logger);
		if (manifest.allowedDomains && manifest.allowedDomains.length > 0 && !this.routeData?.prerender) this.#applyForwardedHeaders();
		if (!Reflect.get(this.request, originPathnameSymbol)) setOriginPathname(this.request, this.pathname, manifest.trailingSlash, manifest.buildFormat);
		this.#resolveRouteData();
	}
	/**
	* Triggers a rewrite. Delegates to the rewrites handler module.
	*/
	rewrite(payload) {
		return executeRewrite(this, payload);
	}
	/**
	* Creates the SSR result for the current page render.
	*/
	async createResult(mod, ctx) {
		const manifest = this.manifest;
		const env = getEnvironment(manifest);
		const { clientDirectives, inlinedScripts, compressHTML } = manifest;
		const renderers = env.getRenderers(manifest);
		const resolve = (specifier) => env.resolve(manifest, specifier);
		const routeData = this.routeData;
		const { links, scripts, styles } = await env.headElements(manifest, routeData);
		const extraStyleHashes = [];
		const extraScriptHashes = [];
		const shouldInjectCspMetaTags = this.shouldInjectCspMetaTags ?? manifest.shouldInjectCspMetaTags;
		const cspAlgorithm = manifest.csp?.algorithm ?? "SHA-256";
		if (shouldInjectCspMetaTags) {
			for (const style of styles) {
				if (!isInlineCspHeadContent(style)) continue;
				extraStyleHashes.push(await generateCspDigest(style.children, cspAlgorithm));
			}
			for (const script of scripts) {
				if (!isInlineCspHeadContent(script)) continue;
				extraScriptHashes.push(await generateCspDigest(script.children, cspAlgorithm));
			}
			for (const renderer of renderers) {
				const hydrationScript = renderer.ssr.renderHydrationScript?.();
				if (!hydrationScript) continue;
				for (const [, content] of hydrationScript.matchAll(INLINE_SCRIPT_RE)) if (content) extraScriptHashes.push(await generateCspDigest(content, cspAlgorithm));
			}
		}
		const componentMetadata = await env.componentMetadata(manifest, routeData) ?? manifest.componentMetadata;
		const headers = new Headers({ "Content-Type": "text/html" });
		const partial = typeof this.partial === "boolean" ? this.partial : Boolean(mod.partial);
		const actionResult = hasActionPayload(this.locals) ? deserializeActionResult(this.locals._actionPayload.actionResult) : void 0;
		const status = this.status;
		const response = {
			status: actionResult?.error ? actionResult?.error.status : status,
			statusText: actionResult?.error ? actionResult?.error.type : "OK",
			get headers() {
				return headers;
			},
			set headers(_) {
				throw new AstroError(AstroResponseHeadersReassigned);
			}
		};
		const state = this;
		const result = {
			base: manifest.base,
			serverIslandRoutePrefix: manifest.serverIslandRoutePrefix,
			userAssetsBase: manifest.userAssetsBase,
			cancelled: false,
			clientDirectives,
			inlinedScripts,
			componentMetadata,
			compressHTML,
			cookies: this.cookies,
			createAstro: (props, slots) => state.createAstro(result, props, slots, ctx),
			links,
			params: this.params,
			partial,
			pathname: this.pathname,
			logger: env.logsStreamErrors ? astroToRuntimeLogger(this.logger) : void 0,
			renderers,
			resolve,
			response,
			request: this.request,
			scripts,
			styles,
			actionResult,
			async getServerIslandNameMap() {
				return (await getServerIslands(manifest)).serverIslandNameMap ?? /* @__PURE__ */ new Map();
			},
			key: manifest.key,
			trailingSlash: manifest.trailingSlash,
			_metadata: {
				hasHydrationScript: false,
				rendererSpecificHydrationScripts: /* @__PURE__ */ new Set(),
				hasRenderedHead: false,
				renderedScripts: /* @__PURE__ */ new Set(),
				hasDirectives: /* @__PURE__ */ new Set(),
				hasRenderedServerIslandRuntime: false,
				headInTree: false,
				extraHead: [],
				extraStyleHashes,
				extraScriptHashes,
				propagators: /* @__PURE__ */ new Set(),
				routeHasPropagation: false,
				pendingSlotEvaluations: [],
				templateDepth: 0
			},
			cspDestination: manifest.csp?.cspDestination ?? (routeData.prerender ? "meta" : "header"),
			shouldInjectCspMetaTags,
			cspAlgorithm,
			directives: manifest.csp?.directives ? [...manifest.csp.directives] : [],
			scriptHashes: manifest.csp?.scriptHashes ? [...manifest.csp.scriptHashes] : [],
			scriptResources: manifest.csp?.scriptResources ? [...manifest.csp.scriptResources] : [],
			styleHashes: manifest.csp?.styleHashes ? [...manifest.csp.styleHashes] : [],
			styleResources: manifest.csp?.styleResources ? [...manifest.csp.styleResources] : [],
			isStrictDynamic: manifest.csp?.isStrictDynamic ?? false,
			scriptDirective: {
				resources: manifest.csp?.scriptDirective ? [...manifest.csp.scriptDirective.resources] : [],
				hashes: manifest.csp?.scriptDirective ? [...manifest.csp.scriptDirective.hashes] : [],
				strictDynamic: manifest.csp?.scriptDirective?.strictDynamic ?? false
			},
			styleDirective: {
				resources: manifest.csp?.styleDirective ? [...manifest.csp.styleDirective.resources] : [],
				hashes: manifest.csp?.styleDirective ? [...manifest.csp.styleDirective.hashes] : []
			},
			speculationRulesContent: manifest.csp?.speculationRulesContent,
			importMapContent: manifest.csp?.importMapContent,
			internalFetchHeaders: manifest.internalFetchHeaders
		};
		for (const operation of this.#pendingCspOperations) operation(result);
		this.result = result;
		return result;
	}
	/**
	* Creates the Astro global object for a component render.
	*/
	createAstro(result, props, slotValues, apiContext) {
		let astroPagePartial;
		if (this.isRewriting) this.#astroPagePartial = this.createAstroPagePartial(result, apiContext);
		this.#astroPagePartial ??= this.createAstroPagePartial(result, apiContext);
		astroPagePartial = this.#astroPagePartial;
		const Astro = Object.create(astroPagePartial);
		Astro.props = props;
		Astro.self = null;
		Astro[slotValuesSymbol] = slotValues;
		return Astro;
	}
	/**
	* Creates the Astro page-level partial (prototype for Astro global).
	*/
	createAstroPagePartial(result, apiContext) {
		const state = this;
		const { cookies, locals, params, logger, url } = this;
		const { response } = result;
		const redirect = (path, status = 302) => {
			if (state.request[responseSentSymbol$1]) throw new AstroError({ ...ResponseSentError });
			return new Response(null, {
				status,
				headers: { Location: path }
			});
		};
		const rewrite = async (reroutePayload) => {
			return await state.rewrite(reroutePayload);
		};
		const callAction = createCallAction(apiContext);
		const partial = {
			generator: ASTRO_GENERATOR,
			routePattern: this.routeData.route,
			isPrerendered: this.routeData.prerender,
			cookies,
			get slots() {
				const slotsByAstro = result._metadata.slotsByAstro ??= /* @__PURE__ */ new WeakMap();
				let slots = slotsByAstro.get(this);
				if (slots === void 0) {
					slots = new Slots(result, this[slotValuesSymbol] ?? null, logger);
					slotsByAstro.set(this, slots);
				}
				return slots;
			},
			get clientAddress() {
				return state.getClientAddress();
			},
			get currentLocale() {
				return state.computeCurrentLocale();
			},
			params,
			get preferredLocale() {
				return state.computePreferredLocale();
			},
			get preferredLocaleList() {
				return state.computePreferredLocaleList();
			},
			locals,
			redirect,
			rewrite,
			request: this.request,
			response,
			site: getSite(this.manifest),
			getActionResult: createGetActionResult(locals),
			get callAction() {
				return callAction;
			},
			url,
			get originPathname() {
				return getOriginPathname(state.request);
			},
			get csp() {
				return state.getCsp();
			},
			get logger() {
				return astroToRuntimeLogger(logger);
			}
		};
		this.defineProviderGetters(partial);
		return partial;
	}
	getClientAddress() {
		const { clientAddress } = this;
		const routeData = this.routeData;
		if (routeData.prerender) throw new AstroError({
			...PrerenderClientAddressNotAvailable,
			message: PrerenderClientAddressNotAvailable.message(routeData.component)
		});
		if (clientAddress) return clientAddress;
		if (this.manifest.adapterName) throw new AstroError({
			...ClientAddressNotAvailable,
			message: ClientAddressNotAvailable.message(this.manifest.adapterName)
		});
		throw new AstroError(StaticClientAddressNotAvailable);
	}
	getCookies() {
		return this.cookies;
	}
	getCsp() {
		const state = this;
		if (!this.manifest.csp) {
			if (getEnvironment(this.manifest).runtimeMode === "production") this.logger.warn("csp", `context.csp was used when rendering the route ${colors.green(state.routeData.route)}, but CSP was not configured. For more information, see https://docs.astro.build/en/reference/configuration-reference/#securitycsp`);
			return;
		}
		const warnedFallback = /* @__PURE__ */ new Set();
		const warnFallback = (result, family, kind) => {
			if (kind === "default") return;
			const defaultResources = (family === "script" ? result.scriptDirective : result.styleDirective).resources.map(normalizeCspResourceEntry).filter((entry) => entry.kind === "default").map((entry) => entry.resource);
			if (defaultResources.length === 0) return;
			const key = `${family}:${kind}`;
			if (warnedFallback.has(key)) return;
			warnedFallback.add(key);
			const general = `${family}-src`;
			const specific = `${general}-${kind === "element" ? "elem" : "attr"}`;
			state.logger.warn("csp", `A resource was added to \`${specific}\`, but \`${general}\` also defines custom resources (${defaultResources.join(" ")}). Because \`${specific}\` overrides \`${general}\` for its scope (browsers do not fall back), those resources will not apply there. Add them to \`${specific}\` as well if needed.`);
		};
		const apply = (operation) => {
			if (state.result) operation(state.result);
			else state.#pendingCspOperations.push(operation);
		};
		return {
			insertDirective(payload) {
				apply((result) => {
					result.directives = pushDirective(result.directives, payload);
				});
			},
			insertScriptResource(payload) {
				apply((result) => {
					warnFallback(result, "script", normalizeCspResourceEntry(payload).kind);
					result.scriptDirective.resources.push(payload);
				});
			},
			insertStyleResource(payload) {
				apply((result) => {
					warnFallback(result, "style", normalizeCspResourceEntry(payload).kind);
					result.styleDirective.resources.push(payload);
				});
			},
			insertStyleHash(payload) {
				apply((result) => result.styleDirective.hashes.push(payload));
			},
			insertScriptHash(payload) {
				apply((result) => result.scriptDirective.hashes.push(payload));
			}
		};
	}
	computeCurrentLocale() {
		const { url, manifest: { i18n }, routeData } = this;
		if (!i18n || !routeData) return;
		const { defaultLocale, locales, strategy } = i18n;
		const fallbackTo = strategy === "pathname-prefix-other-locales" || strategy === "domains-prefix-other-locales" ? defaultLocale : void 0;
		if (this.#currentLocale) return this.#currentLocale;
		let computedLocale;
		if (isRouteServerIsland(routeData)) {
			let referer = this.request.headers.get("referer");
			if (referer) {
				if (URL.canParse(referer)) referer = new URL(referer).pathname;
				computedLocale = computeCurrentLocale(referer, locales, defaultLocale);
			}
		} else {
			let pathname = routeData.pathname;
			if (this.#domainPathname) pathname = this.pathname;
			else if (url && !routeData.pattern.test(url.pathname)) {
				for (const fallbackRoute of routeData.fallbackRoutes) if (fallbackRoute.pattern.test(url.pathname)) {
					pathname = fallbackRoute.pathname;
					break;
				}
			}
			pathname = pathname && !isRoute404or500(routeData) ? pathname : url.pathname ?? this.pathname;
			computedLocale = computeCurrentLocale(pathname, locales, defaultLocale);
			if (routeData.params.length > 0) {
				const localeFromParams = computeCurrentLocaleFromParams(this.params, locales);
				if (localeFromParams) computedLocale = localeFromParams;
			}
		}
		this.#currentLocale = computedLocale ?? fallbackTo;
		return this.#currentLocale;
	}
	computePreferredLocale() {
		const { manifest: { i18n }, request } = this;
		if (!i18n) return;
		return this.#preferredLocale ??= computePreferredLocale(request, i18n.locales);
	}
	computePreferredLocaleList() {
		const { manifest: { i18n }, request } = this;
		if (!i18n) return;
		return this.#preferredLocaleList ??= computePreferredLocaleList(request, i18n.locales);
	}
	/**
	* Lazily loads the route's component module. Returns the cached
	* instance if already loaded. The promise is cached so concurrent
	* callers share the same load.
	*/
	async loadComponentInstance() {
		if (this.componentInstance) return this.componentInstance;
		if (this.#componentInstancePromise) return this.#componentInstancePromise;
		this.#componentInstancePromise = getEnvironment(this.manifest).getComponentByRoute(this.manifest, this.routeData).then((mod) => {
			this.componentInstance = mod;
			return mod;
		});
		return this.#componentInstancePromise;
	}
	/**
	* Registers a context provider under the given key. Handlers call
	* this to contribute values to the request context (e.g. sessions).
	* The `create` factory is called lazily on the first `resolve(key)`.
	*/
	provide(key, provider) {
		(this.#providers ??= /* @__PURE__ */ new Map()).set(key, provider);
	}
	/**
	* Lazily resolves a provider registered under `key`. Calls
	* `provider.create()` on first access and caches the result.
	* Returns `undefined` if no provider was registered for the key.
	*/
	resolve(key) {
		if (this.#providersResolvedValues?.has(key)) return this.#providersResolvedValues.get(key);
		const provider = this.#providers?.get(key);
		if (!provider) return void 0;
		const value = provider.create();
		(this.#providersResolvedValues ??= /* @__PURE__ */ new Map()).set(key, value);
		return value;
	}
	/**
	* Runs all registered `finalize` callbacks. Should be called after
	* the response is produced, typically in a `finally` block.
	*
	* Returns synchronously (no promise allocation) when nothing needs
	* finalizing — important for the hot path where sessions are not used.
	*/
	finalizeAll() {
		if (!this.#providersResolvedValues || this.#providersResolvedValues.size === 0) return;
		let chain;
		for (const [key, provider] of this.#providers) if (provider.finalize && this.#providersResolvedValues.has(key)) {
			const result = provider.finalize(this.#providersResolvedValues.get(key));
			if (result) chain = chain ? chain.then(() => result) : result;
		}
		return chain;
	}
	/**
	* Adds lazy getters to `target` for each registered provider key.
	* Used by context creation (APIContext, Astro global) so that
	* provider values like `session` and `cache` appear as properties
	* without hard-coding the keys.
	*
	* Always defines a `session` getter (returning `undefined` when no
	* provider is registered) so `ctx.session` / `Astro.session` is a
	* present property regardless of whether the sessions handler was
	* included in the pipeline.
	*/
	defineProviderGetters(target) {
		const state = this;
		if (this.#providers) for (const key of this.#providers.keys()) Object.defineProperty(target, key, {
			get: () => state.resolve(key),
			enumerable: true,
			configurable: true
		});
		if (!this.#providers?.has("session")) {
			let warned = false;
			Object.defineProperty(target, "session", {
				get() {
					if (!warned) {
						warned = true;
						state.logger.warn("session", "`Astro.session` was accessed but no session storage is configured. Either configure the storage manually or use an adapter that provides session storage. For more information, see https://docs.astro.build/en/guides/sessions/");
					}
				},
				enumerable: true,
				configurable: true
			});
		}
	}
	/**
	* Resolves the route to use for this request and stores it on
	* `this.routeData`. If the adapter (or the dev server) provided a
	* `routeData` via render options it's already set and this is a
	* no-op. Otherwise we use the app's synchronous route matcher and
	* fall back to a `404.astro` route so middleware can still run.
	*
	* Called eagerly from the constructor so individual handlers
	* (actions, pages, middleware, etc.) always see a resolved route
	* without the caller needing an extra setup step.
	*
	* Once routeData is known, finalizes `this.pathname`: in dev, if the
	* matched route has no `.html` extension, strip `.html` / `/index.html`
	* suffixes so the rendering pipeline sees the canonical pathname.
	*/
	/**
	* Strip `.html` / `/index.html` suffixes from the pathname so the
	* rendering pipeline sees the canonical route path. Only applies to
	* page routes where `.html` is framework-injected. Endpoint routes
	* preserve `.html` because any such suffix is user-provided (e.g.
	* from `getStaticPaths` params). Skipped when the matched route
	* itself has an `.html` extension in its definition.
	*/
	#stripHtmlExtension() {
		if (this.routeData && this.routeData.type === "page" && !routeHasHtmlExtension(this.routeData)) {
			const original = this.pathname;
			this.pathname = this.pathname.replace(/\/index\.html$/, "/").replace(/\.html$/, "");
			if (this.manifest.trailingSlash === "always" && this.pathname !== "" && !this.pathname.endsWith("/")) this.pathname += "/";
			if (this.pathname !== original && this.routeData.pattern.test(original) && !this.routeData.pattern.test(this.pathname)) this.pathname = original;
		}
	}
	#resolveRouteData() {
		if (this.routeData) {
			this.#stripHtmlExtension();
			return;
		}
		const matched = matchRoute(this.manifest, this.pathname);
		if (matched && matched.prerender && this.manifest.serverLike) {
			if (matched.params.length > 0) {
				const allMatches = matchAllRoutes(this.manifest, this.pathname);
				this.routeData = allMatches.find((r) => !r.prerender);
			} else this.routeData = void 0;
		} else this.routeData = matched;
		this.logger.debug("router", "Astro matched the following route for " + this.request.url);
		this.logger.debug("router", "RouteData:\n" + this.routeData);
		if (!this.routeData) {
			const custom404 = getCustom404Route(getRouteTable(this.manifest));
			if (custom404 && !custom404.prerender) this.routeData = custom404;
		}
		if (!this.routeData) {
			this.logger.debug("router", "Astro hasn't found routes that match " + this.request.url);
			this.logger.debug("router", "Here's the available routes:\n", getRouteTable(this.manifest));
			return;
		}
		this.#stripHtmlExtension();
	}
	/**
	* Strips the manifest's base from a normalized request pathname and prepends
	* a forward slash.
	*
	* Mirrors `BaseApp.removeBase`: the router matches against this stripped path
	* while middleware reads the un-stripped `context.url.pathname`, so both must
	* strip the base identically.
	*/
	#computePathname(normalizedPathname) {
		return prependForwardSlash$2(stripRequestBase(normalizedPathname, this.manifest.base));
	}
	/**
	* Decodes and normalizes the public request pathname before deriving the
	* separate pathname used for route matching.
	*/
	#normalizePathname(pathname) {
		try {
			pathname = validateAndDecodePathname(pathname);
		} catch {
			this.invalidEncoding = true;
		}
		return collapseDuplicateSlashes(pathname);
	}
	/**
	* Reads X-Forwarded-Proto, X-Forwarded-Host, and X-Forwarded-Port
	* from the request headers, validates them against the manifest's
	* `allowedDomains`, and updates `this.url` accordingly. Also resolves
	* `clientAddress` from X-Forwarded-For when the host is trusted.
	*
	* Only called when `allowedDomains` is configured — without it,
	* forwarded headers are never trusted.
	*/
	#applyForwardedHeaders() {
		const headers = this.request.headers;
		const allowedDomains = this.manifest.allowedDomains;
		const validated = validateForwardedHeaders(getFirstForwardedValue(headers.get("x-forwarded-proto") ?? void 0), getFirstForwardedValue(headers.get("x-forwarded-host") ?? void 0), getFirstForwardedValue(headers.get("x-forwarded-port") ?? void 0), allowedDomains, {
			protocol: this.url.protocol.slice(0, -1),
			host: this.url.host
		});
		if (!validated.protocol && !validated.host && !validated.port) return;
		if (validated.protocol) this.url.protocol = validated.protocol + ":";
		if (validated.host) {
			const forwardedUrl = new URL(`${this.url.protocol}//${validated.host}`);
			this.url.hostname = forwardedUrl.hostname;
			this.url.port = forwardedUrl.port;
		}
		if (validated.port) this.url.port = validated.port;
		if (validated.host !== void 0 && !this.clientAddress) {
			const forwardedFor = getFirstForwardedValue(this.request.headers.get("x-forwarded-for") ?? void 0);
			if (forwardedFor) this.clientAddress = forwardedFor;
		}
		this.request = new Request(this.url, this.request);
	}
	/**
	* Returns the resolved `props` for this render, computing them lazily
	* from the route + component module on first access. If the
	* `initialProps` already carries user-supplied props (e.g. the
	* container API) those are used verbatim.
	*/
	async getProps() {
		if (this.props !== null) return this.props;
		if (Object.keys(this.initialProps).length > 0) {
			this.props = this.initialProps;
			return this.props;
		}
		const mod = await this.loadComponentInstance();
		this.props = await getProps({
			mod,
			routeData: this.routeData,
			routeCache: getRouteCache(this.manifest),
			pathname: this.pathname,
			logger: this.logger,
			serverLike: this.manifest.serverLike,
			base: this.manifest.base,
			trailingSlash: this.manifest.trailingSlash
		});
		return this.props;
	}
	/**
	* Returns the `ActionAPIContext` for this render, creating it lazily.
	* Used by middleware, actions, and page dispatch.
	*/
	getActionAPIContext() {
		if (this.actionApiContext !== null) return this.actionApiContext;
		const state = this;
		const ctx = {
			get cookies() {
				return state.cookies;
			},
			routePattern: this.routeData.route,
			isPrerendered: this.routeData.prerender,
			get clientAddress() {
				return state.getClientAddress();
			},
			get currentLocale() {
				return state.computeCurrentLocale();
			},
			generator: ASTRO_GENERATOR,
			get locals() {
				return state.locals;
			},
			set locals(_) {
				throw new AstroError(LocalsReassigned);
			},
			params: this.params,
			get preferredLocale() {
				return state.computePreferredLocale();
			},
			get preferredLocaleList() {
				return state.computePreferredLocaleList();
			},
			request: this.request,
			site: getSite(this.manifest),
			url: this.url,
			get originPathname() {
				return getOriginPathname(state.request);
			},
			get csp() {
				return state.getCsp();
			},
			get logger() {
				return astroToRuntimeLogger(state.logger);
			}
		};
		this.defineProviderGetters(ctx);
		this.actionApiContext = ctx;
		return this.actionApiContext;
	}
	/**
	* Returns the `APIContext` for this render, creating it lazily from
	* the memoized props + action context.
	*
	* Called before `getProps()` has resolved, the context carries
	* `props: null` and is not memoized; the next call after `getProps()`
	* fills in `props` on the same object. Callers that read `props`
	* must await `getProps()` first.
	*/
	getAPIContext() {
		if (this.apiContext !== null) return this.apiContext;
		const actionApiContext = this.getActionAPIContext();
		const state = this;
		const redirect = (path, status = 302) => new Response(null, {
			status,
			headers: { Location: path }
		});
		const rewrite = async (reroutePayload) => {
			return await state.rewrite(reroutePayload);
		};
		actionApiContext[fetchStateSymbol] = this;
		const apiContext = Object.assign(actionApiContext, {
			props: this.props,
			redirect,
			rewrite,
			getActionResult: createGetActionResult(actionApiContext.locals),
			callAction: createCallAction(actionApiContext)
		});
		if (this.props !== null) this.apiContext = apiContext;
		return apiContext;
	}
	/**
	* Invalidates the cached `APIContext` so the next `getAPIContext()`
	* call re-derives it from the (possibly mutated) state. Used
	* after an in-flight rewrite swaps the route / request / params.
	*/
	invalidateContexts() {
		this.props = null;
		this.actionApiContext = null;
		this.apiContext = null;
	}
	/**
	* Drops the current SSR result and any queued CSP operations. Used when
	* a user-triggered rewrite re-runs middleware, so the second pass queues
	* its `context.csp` calls against the render of the new route.
	*/
	resetRenderResult() {
		this.result = void 0;
		this.#pendingCspOperations = [];
	}
	resetResponseMetadata() {
		this.responseRouteType = void 0;
		this.skipErrorReroute = false;
	}
};
// node_modules/astro/dist/actions/noop-actions.js
var NOOP_ACTIONS_MOD = { server: {} };
// node_modules/astro/dist/actions/load.js
var actionsMemo = createAsyncManifestMemo(async (manifest) => manifest.actions ? await manifest.actions() : NOOP_ACTIONS_MOD);
/** Resolves the actions module from the manifest (a no-op module when none). */
function getActions(manifest) {
	return actionsMemo.get(manifest);
}
/**
* Looks up a single action handler by its dot-separated path.
*
* Each key of `path` must be encoded exactly as {@link encodeActionPathKey} encodes it.
*
* @throws {AstroError} `ActionNotFoundError` when no action exists at `path`, or when `path`
*   is not in that exact encoding.
* @throws {URIError} when a key is not valid percent-encoding.
*/
async function getAction(manifest, path) {
	const pathKeys = path.split(".").map((key) => decodeURIComponent(key));
	if (pathKeys.map(encodeActionPathKey).join(".") !== path) throw new AstroError({
		...ActionNotFoundError,
		message: ActionNotFoundError.message(path)
	});
	let { server } = await getActions(manifest);
	if (!server || !(typeof server === "object")) throw new TypeError(`Expected \`server\` export in actions file to be an object. Received ${typeof server}.`);
	for (const key of pathKeys) {
		if (typeof server === "function") throw new AstroError({
			...ActionNotFoundError,
			message: ActionNotFoundError.message(pathKeys.join("."))
		});
		if (FORBIDDEN_PATH_KEYS.has(key)) throw new AstroError({
			...ActionNotFoundError,
			message: ActionNotFoundError.message(pathKeys.join("."))
		});
		if (!Object.hasOwn(server, key)) throw new AstroError({
			...ActionNotFoundError,
			message: ActionNotFoundError.message(pathKeys.join("."))
		});
		server = server[key];
	}
	if (typeof server !== "function") throw new TypeError(`Expected handler for action ${pathKeys.join(".")} to be a function. Received ${typeof server}.`);
	return server;
}
// node_modules/astro/dist/actions/runtime/server.js
/**
* Access information about Action requests from middleware.
*/
function getActionContext(context) {
	const callerInfo = getCallerInfo(context);
	const actionResultAlreadySet = Boolean(context.locals._actionPayload);
	let action = void 0;
	if (callerInfo && context.request.method === "POST" && !actionResultAlreadySet) {
		const { manifest } = getFetchStateFromAPIContext(context);
		const actionName = shouldAppendForwardSlash(manifest.trailingSlash, manifest.buildFormat) ? (0, path_exports.removeTrailingForwardSlash)(callerInfo.name) : callerInfo.name;
		action = {
			calledFrom: callerInfo.from,
			name: actionName,
			handler: async () => {
				let baseAction;
				try {
					baseAction = await getAction(manifest, actionName);
				} catch (error) {
					if (error instanceof Error && "name" in error && typeof error.name === "string" && error.name === ActionNotFoundError.name) return {
						data: void 0,
						error: new ActionError({ code: "NOT_FOUND" })
					};
					if (error instanceof URIError) return {
						data: void 0,
						error: new ActionError({ code: "NOT_FOUND" })
					};
					throw error;
				}
				const bodySizeLimit = manifest.actionBodySizeLimit;
				let input;
				try {
					input = await parseRequestBody(context.request, bodySizeLimit);
				} catch (e) {
					if (e instanceof ActionError) return {
						data: void 0,
						error: e
					};
					if (e instanceof TypeError) return {
						data: void 0,
						error: new ActionError({ code: "UNSUPPORTED_MEDIA_TYPE" })
					};
					if (e instanceof SyntaxError) return {
						data: void 0,
						error: new ActionError({
							code: "BAD_REQUEST",
							message: "Invalid JSON request body"
						})
					};
					throw e;
				}
				const omitKeys = [
					"props",
					"getActionResult",
					"callAction",
					"redirect"
				];
				const actionAPIContext = Object.create(Object.getPrototypeOf(context), Object.fromEntries(Object.entries(Object.getOwnPropertyDescriptors(context)).filter(([key]) => !omitKeys.includes(key))));
				Reflect.set(actionAPIContext, ACTION_API_CONTEXT_SYMBOL, true);
				return baseAction.bind(actionAPIContext)(input);
			}
		};
	}
	function setActionResult(actionName, actionResult) {
		context.locals._actionPayload = {
			actionResult,
			actionName
		};
	}
	return {
		action,
		setActionResult,
		serializeActionResult,
		deserializeActionResult
	};
}
function getCallerInfo(ctx) {
	if (ctx.routePattern === "/_actions/[...path]") return {
		from: "rpc",
		name: new URL(ctx.request.url).pathname.replace(/^.*\/_actions\//, "")
	};
	const queryParam = ctx.url.searchParams.get(ACTION_QUERY_PARAMS.actionName);
	if (queryParam) return {
		from: "form",
		name: queryParam
	};
}
async function parseRequestBody(request, bodySizeLimit) {
	const contentType = request.headers.get("content-type");
	const contentLengthHeader = request.headers.get("content-length");
	const contentLength = contentLengthHeader ? Number.parseInt(contentLengthHeader, 10) : void 0;
	const hasContentLength = typeof contentLength === "number" && Number.isFinite(contentLength);
	if (!contentType) return void 0;
	if (hasContentLength && contentLength > bodySizeLimit) throw new ActionError({
		code: "CONTENT_TOO_LARGE",
		message: `Request body exceeds ${bodySizeLimit} bytes`
	});
	try {
		if (hasContentType(contentType, formContentTypes)) {
			if (!hasContentLength) {
				const body = await readBodyWithLimit(request.clone(), bodySizeLimit);
				return await new Request(request.url, {
					method: request.method,
					headers: request.headers,
					body: toArrayBuffer(body)
				}).formData();
			}
			return await request.clone().formData();
		}
		if (hasContentType(contentType, ["application/json"])) {
			if (contentLength === 0) return void 0;
			if (!hasContentLength) {
				const body = await readBodyWithLimit(request.clone(), bodySizeLimit);
				if (body.byteLength === 0) return void 0;
				return JSON.parse(new TextDecoder().decode(body));
			}
			return await request.clone().json();
		}
	} catch (e) {
		if (e instanceof BodySizeLimitError) throw new ActionError({
			code: "CONTENT_TOO_LARGE",
			message: `Request body exceeds ${bodySizeLimit} bytes`
		});
		throw e;
	}
	throw new TypeError("Unsupported content type");
}
var ACTION_API_CONTEXT_SYMBOL = Symbol.for("astro.actionAPIContext");
var formContentTypes = ["application/x-www-form-urlencoded", "multipart/form-data"];
function hasContentType(contentType, expected) {
	const type = contentType.split(";")[0].toLowerCase();
	return expected.some((t) => type === t);
}
function serializeActionResult(res) {
	if (res.error) {
		if (Object.assign({
			"ASSETS_PREFIX": void 0,
			"BASE_URL": "/",
			"DEV": false,
			"MODE": "production",
			"PROD": true,
			"SITE": void 0,
			"SSR": true
		}, {})?.DEV) actionResultErrorStack.set(res.error.stack);
		let body;
		if (res.error instanceof ActionInputError) body = {
			type: res.error.type,
			issues: res.error.issues,
			fields: res.error.fields
		};
		else body = {
			...res.error,
			message: res.error.message
		};
		return {
			type: "error",
			status: res.error.status,
			contentType: "application/json",
			body: JSON.stringify(body)
		};
	}
	if (res.data === void 0) return {
		type: "empty",
		status: 204
	};
	let body;
	try {
		body = stringify$1(res.data, { URL: (value) => value instanceof URL && value.href });
	} catch (e) {
		let hint = ActionsReturnedInvalidDataError.hint;
		if (res.data instanceof Response) hint = REDIRECT_STATUS_CODES.includes(res.data.status) ? "If you need to redirect when the action succeeds, trigger a redirect where the action is called. See the Actions guide for server and client redirect examples: https://docs.astro.build/en/guides/actions." : "If you need to return a Response object, try using a server endpoint instead. See https://docs.astro.build/en/guides/endpoints/#server-endpoints-api-routes";
		throw new AstroError({
			...ActionsReturnedInvalidDataError,
			message: ActionsReturnedInvalidDataError.message(String(e)),
			hint
		});
	}
	return {
		type: "data",
		status: 200,
		contentType: "application/json+devalue",
		body
	};
}
function toArrayBuffer(buffer) {
	const copy = new Uint8Array(buffer.byteLength);
	copy.set(buffer);
	return copy.buffer;
}
// node_modules/astro/dist/actions/handler.js
/**
* Handles Astro Action requests in both modes:
*
* - **RPC**: POST requests to `/_actions/<name>` (originating from the
*   generated JS client). Runs the action and returns the serialized result
*   as the response, so the caller can short-circuit rendering.
* - **Form**: POST requests with `?_action=<name>` targeting a page route
*   (originating from an HTML `<form action={actions.foo}>`). Runs the
*   action, stashes the result into `locals._actionPayload`, and returns
*   `undefined` so the caller continues to render the page.
*
* Non-action requests are a no-op (`undefined`).
*
* This handler is invoked at the bottom of the middleware chain, before
* page dispatch. That placement preserves the existing behavior where
* user middleware sees action requests and response finalization (cookies,
* sessions, etc.) runs around the action response.
*
* Expects the APIContext that is already being used by the render pipeline.
* Returns a `Response` when the action fully handles the request (RPC),
* or `undefined` when the caller should continue processing the request
* (form actions or non-action requests).
*/
function handleAction(apiContext, state) {
	markFeatureUsed(state.manifest, FetchFeatures.actions);
	const invalidEncodingResponse = rejectInvalidEncoding(state);
	if (invalidEncodingResponse) return Promise.resolve(invalidEncodingResponse);
	if (apiContext.isPrerendered) return;
	const { action, setActionResult } = getActionContext(apiContext);
	if (!action) return;
	if (state.manifest.checkOrigin && isForbiddenCrossOriginRequest(apiContext.request, apiContext.url, apiContext.isPrerendered)) return Promise.resolve(createCrossOriginForbiddenResponse(apiContext.request));
	return executeAction(action, setActionResult);
}
async function executeAction(action, setActionResult) {
	const serialized = serializeActionResult(await action.handler());
	if (action.calledFrom === "rpc") {
		if (serialized.type === "empty") return new Response(null, { status: serialized.status });
		return new Response(serialized.body, {
			status: serialized.status,
			headers: { "Content-Type": serialized.contentType }
		});
	}
	setActionResult(action.name, serialized);
}
// node_modules/astro/dist/core/routing/3xx.js
/**
* Generates a minimal HTML redirect page used for SSR redirects.
*/
function redirectTemplate({ status, absoluteLocation, relativeLocation, from }) {
	const delay = status === 302 ? 2 : 0;
	const rel = escape(String(relativeLocation));
	return `<!doctype html>
<title>Redirecting to: ${rel}</title>
<meta http-equiv="refresh" content="${delay};url=${rel}">
<meta name="robots" content="noindex">
<link rel="canonical" href="${escape(String(absoluteLocation))}">
<body>
	<a href="${rel}">Redirecting ${from ? `from <code>${escape(from)}</code> ` : ""}to <code>${rel}</code></a>
</body>`;
}
// node_modules/astro/dist/core/routing/trailing-slash-handler.js
/**
* Handles trailing-slash normalization for incoming requests. If the
* request's pathname does not match the manifest's configured
* `trailingSlash` policy, a redirect `Response` is returned. Otherwise,
* returns `undefined` so the caller can continue processing the request.
* Paths encoded too many times to decode get a 400 instead of a redirect.
*/
function handleTrailingSlash(state) {
	const invalidEncodingResponse = rejectInvalidEncoding(state);
	if (invalidEncodingResponse) return invalidEncodingResponse;
	const url = new URL(state.request.url);
	const redirect = redirectTrailingSlash(state.manifest.trailingSlash, url.pathname);
	if (redirect === url.pathname) return;
	const addCookieHeader = state.renderOptions.addCookieHeader;
	const status = state.request.method === "GET" ? 301 : 308;
	const location = redirect + url.search;
	const response = new Response(redirectTemplate({
		status,
		relativeLocation: location,
		absoluteLocation: location,
		from: state.request.url
	}), {
		status,
		headers: { location }
	});
	prepareResponse(response, { addCookieHeader });
	return response;
}
function redirectTrailingSlash(trailingSlash, pathname) {
	if (pathname === "/" || isInternalPath(pathname)) return pathname;
	const path = collapseDuplicateTrailingSlashes(pathname, trailingSlash !== "never");
	if (path !== pathname) return path;
	if (trailingSlash === "ignore") return pathname;
	if (trailingSlash === "always" && !hasFileExtension(pathname)) return appendForwardSlash(pathname);
	if (trailingSlash === "never") return removeTrailingForwardSlash$3(pathname);
	return pathname;
}
// node_modules/astro/dist/core/errors/not-found.js
/**
* Renders the 404 error page when no route matched the request, or returns
* `undefined` when a route matched. Returns an empty `400` when the request
* path is over-encoded.
*
* `FetchState` only falls back to an SSR `404.astro`, so this renders a
* prerendered (or absent) custom 404 page: through
* `renderOptions.prerenderedErrorPageFetch` in production, or by rendering
* the page source in dev.
*/
function handleNotFound(state) {
	const invalidEncodingResponse = rejectInvalidEncoding(state);
	if (invalidEncodingResponse) return Promise.resolve(invalidEncodingResponse);
	if (state.routeData) return;
	return renderErrorFromState(state, state.request, {
		...state.renderOptions,
		status: 404,
		pathname: state.pathname
	});
}
// node_modules/astro/dist/core/redirects/render.js
function isExternalURL(url) {
	return url.startsWith("http://") || url.startsWith("https://") || url.startsWith("//");
}
function redirectIsExternal(redirect) {
	if (typeof redirect === "string") return isExternalURL(redirect);
	else return isExternalURL(redirect.destination);
}
/**
* Computes the HTTP status code for a redirect response.
*
* - If the route has a `redirectRoute` and an explicit numeric status, that status is used.
* - Otherwise: GET → 301, non-GET (e.g. POST) → 308.
*/
function computeRedirectStatus(method, redirect, redirectRoute) {
	return redirectRoute && typeof redirect === "object" ? redirect.status : method === "GET" ? 301 : 308;
}
/**
* Resolves the final redirect target URL by substituting dynamic params into
* the redirect string (e.g. `/[slug]/page` → `/hello/page`).
*
* When `redirectRoute` is provided its route generator is used; otherwise params
* are substituted manually into the string redirect target.
*/
function resolveRedirectTarget(params, redirect, redirectRoute, trailingSlash) {
	if (typeof redirectRoute !== "undefined") return getRouteGenerator(redirectRoute.segments, trailingSlash)(params) || redirectRoute?.pathname || "/";
	else if (typeof redirect === "string") {
		if (redirectIsExternal(redirect)) return redirect;
		else {
			let target = redirect;
			for (const param of Object.keys(params)) {
				const paramValue = params[param];
				target = target.replace(`[${param}]`, () => paramValue).replace(`[...${param}]`, () => paramValue);
			}
			return target;
		}
	} else if (typeof redirect === "undefined") return "/";
	return redirect.destination;
}
async function renderRedirect(state) {
	markFeatureUsed(state.manifest, FetchFeatures.redirects);
	const { redirect, redirectRoute } = state.routeData;
	const status = computeRedirectStatus(state.request.method, redirect, redirectRoute);
	const headers = { location: encodeURI(resolveRedirectTarget(state.params, redirect, redirectRoute, state.manifest.trailingSlash)) };
	if (redirect && redirectIsExternal(redirect)) {
		if (typeof redirect === "string") return Response.redirect(redirect, status);
		else return Response.redirect(redirect.destination, status);
	}
	return new Response(null, {
		status,
		headers
	});
}
// node_modules/astro/dist/core/routing/redirect-page.js
/** The delay Astro's built-in redirect page uses for `status`. */
function redirectDelayFor(status) {
	return status === 302 ? 2 : 0;
}
/**
* Renders the project's `src/pages/3xx.astro` as the body of a redirect,
* returning its HTML.
*
* Returns `undefined` when the project has no `3xx.astro`, or when rendering it
* fails — the caller falls back to Astro's built-in redirect page so a broken
* custom page degrades to a working redirect instead of failing the build.
*
* Middleware is skipped: it already ran for the request that produced the
* redirect, and re-running it around a template render would let a middleware
* that redirects recurse.
*/
async function renderRedirectPage(manifest, request, props) {
	const route = getRouteTable(manifest).routes.find((candidate) => isRoute3xx(candidate.route));
	if (!route) return;
	const state = new FetchState(manifest, request);
	try {
		state.skipMiddleware = true;
		state.routeData = route;
		state.pathname = route.route;
		state.status = 200;
		state.componentInstance = await getEnvironment(manifest).getComponentByRoute(manifest, route);
		state.initialProps = { ...props };
		return await (await handleMiddleware(state, handlePages)).text();
	} catch (err) {
		state.logger.error("redirects", `Failed to render \`src/pages/3xx.astro\` for the redirect from \`${props.from}\` to \`${props.to}\`. Falling back to the built-in redirect page.\n${err instanceof Error ? err.stack ?? err.message : String(err)}`);
		return;
	} finally {
		try {
			const finalize = state.finalizeAll();
			if (finalize) await finalize;
		} catch (err) {
			state.logger.error("redirects", `Failed to finalize the \`src/pages/3xx.astro\` render for the redirect from \`${props.from}\` to \`${props.to}\`.\n${err instanceof Error ? err.stack ?? err.message : String(err)}`);
		}
	}
}
// node_modules/astro/dist/core/routing/handler.js
/**
* Dispatches request logging: through the facade's late-bound
* `logThisRequest` hook when the state was built by `BaseApp.render`'s fast
* path (preserving subclass overrides), else through the environment's
* `logRequest` behavior (dev request lines; prod/build/container no-op).
*/
function logRequestFromState(state, payload) {
	if (state.logRequest) state.logRequest(payload);
	else getEnvironment(state.manifest).logRequest(state.manifest, payload);
}
/**
* Runs actions then pages — the callback at the bottom of the middleware
* chain. A module-level function so passing it by reference costs zero
* per-request allocation.
*/
function actionsAndPages(state, ctx) {
	if (!state.skipMiddleware) {
		const actionResult = handleAction(ctx, state);
		if (actionResult) return actionResult.then((response) => response ?? handlePages(state, ctx));
	}
	return handlePages(state, ctx);
}
/**
* Swaps a bodiless redirect response for one carrying the project's rendered
* `src/pages/3xx.astro`.
*
* Only the build environment opts in (see `RenderEnvironment.rendersRedirectPage`):
* a static site has no `Location` header to follow, so the HTML body is the
* redirect. Responses that already carry a body — the trailing-slash
* normalizer's, or a page that rendered its own — are left alone.
*/
async function withRedirectPageBody(state, response) {
	const status = response.status;
	if (status < 300 || status >= 400 || response.body !== null) return response;
	if (!getEnvironment(state.manifest).rendersRedirectPage()) return response;
	const to = response.headers.get("location");
	if (!to) return response;
	const html = await renderRedirectPage(state.manifest, state.request, {
		from: state.pathname,
		to,
		status,
		delay: redirectDelayFor(status)
	});
	if (html === void 0) return response;
	const headers = new Headers(response.headers);
	if (!headers.has("content-type")) headers.set("content-type", "text/html");
	return new Response(html, {
		status,
		statusText: response.statusText,
		headers
	});
}
/**
* The composite "batteries-included" handler that wires up every request
* feature internally; `astro(state)` (astro/fetch) delegates here, as does
* `BaseApp.render`'s default-handler fast path.
*/
async function handleRequest(state) {
	await getResolvedLogger(state.manifest);
	markFeatureUsed(state.manifest, ALL_FETCH_FEATURES);
	const invalidEncodingResponse = rejectInvalidEncoding(state);
	if (invalidEncodingResponse) return invalidEncodingResponse;
	const trailingSlashRedirect = handleTrailingSlash(state);
	if (trailingSlashRedirect) return trailingSlashRedirect;
	const notFoundResponse = handleNotFound(state);
	if (notFoundResponse) return notFoundResponse;
	return render(state);
}
/**
* Renders a response for the given `FetchState`. Assumes trailing-slash
* redirects and routeData resolution have already run.
*
* User-triggered rewrites (`Astro.rewrite` / `ctx.rewrite`) go through
* `executeRewrite` on the current `FetchState` — they mutate the existing
* state in place and re-run middleware + page dispatch.
*/
async function render(state) {
	const routeData = state.routeData;
	const pathname = state.pathname;
	const request = state.request;
	const { addCookieHeader } = state.renderOptions;
	state.status = getDefaultStatusCode(state.manifest, routeData, pathname);
	let response;
	let finalizeError;
	try {
		const sessionP = state.manifest.sessionConfig ? provideSession(state) : void 0;
		const cacheP = provideCache(state);
		if (sessionP || cacheP) await Promise.all([sessionP, cacheP]);
		markFeatureUsed(state.manifest, FetchFeatures.sessions);
		if (routeData.type === "redirect") {
			const redirectResponse = await withRedirectPageBody(state, await renderRedirect(state));
			logRequestFromState(state, {
				pathname,
				method: request.method,
				statusCode: redirectResponse.status,
				isRewrite: false,
				timeStart: state.timeStart
			});
			prepareResponse(redirectResponse, { addCookieHeader });
			state.logger.flush();
			return redirectResponse;
		}
		const i18n = getI18n(state.manifest);
		if (!state.manifest.cacheProvider) {
			markFeatureUsed(state.manifest, FetchFeatures.cache);
			response = await handleMiddleware(state, actionsAndPages);
			if (i18n) response = await finalizeI18n(i18n, state, response);
		} else {
			const runPipeline = async () => {
				let res = await handleMiddleware(state, actionsAndPages);
				if (i18n) res = await finalizeI18n(i18n, state, res);
				return res;
			};
			response = await handleCache(state, runPipeline);
		}
		logRequestFromState(state, {
			pathname,
			method: request.method,
			statusCode: response.status,
			isRewrite: state.isRewriting,
			timeStart: state.timeStart
		});
	} catch (err) {
		state.logger.error(null, err.stack || err.message || String(err));
		return renderErrorFromState(state, request, {
			...state.renderOptions,
			status: 500,
			error: err,
			pathname: state.pathname
		});
	} finally {
		try {
			const finalize = state.finalizeAll();
			if (finalize) await finalize;
		} catch (err) {
			finalizeError = err;
			state.logger.error(null, err.stack || err.message || String(err));
		}
	}
	if (finalizeError) return renderErrorFromState(state, request, {
		...state.renderOptions,
		status: 500,
		error: finalizeError,
		pathname: state.pathname
	});
	if (REROUTABLE_STATUS_CODES.includes(response.status) && response.body === null && !state.skipErrorReroute) return renderErrorFromState(state, request, {
		...state.renderOptions,
		response,
		status: response.status,
		error: response.status === 500 ? null : void 0,
		pathname: state.pathname
	});
	response = await withRedirectPageBody(state, response);
	prepareResponse(response, { addCookieHeader });
	state.logger.flush();
	return response;
}
// node_modules/astro/dist/core/fetch/default-handler.js
/**
* The default request handler for `BaseApp`. Stateless: builds the
* per-request `FetchState` from the manifest and delegates to
* `handleRequest`.
*
* The export path (`astro/app/fetch/default-handler`), the class name, and
* no-arg constructibility are baked into generated builds
* (`core/fetch/vite-plugin.ts` emits `new DefaultFetchHandler()`), so all
* three survive.
*/
var DefaultFetchHandler = class {
	#manifest;
	/**
	* `BaseApp` passes itself so states resolve that app's manifest ahead of
	* the ambient one; generated builds construct the handler with no
	* arguments and use the ambient manifest.
	*/
	constructor(app) {
		this.#manifest = app?.manifest;
	}
	fetch = (request) => {
		const options = getRenderOptions(request);
		return handleRequest(new FetchState(this.#manifest ?? getAmbientManifest(), request, options));
	};
};
// \0virtual:astro:fetchable
var _virtual_astro_fetchable_default = new DefaultFetchHandler();
// node_modules/astro/dist/core/routing/match-request.js
/**
* Fully decodes a pathname, falling back to a single decode and then the raw pathname
* when validation fails. Matching runs before `render()`, so it must not throw for
* request input that render-time validation handles.
*/
function safeDecodePathname(manifest, pathname) {
	try {
		return validateAndDecodePathname(pathname);
	} catch (e) {
		new AstroIntegrationLogger(getLogger(manifest).options, manifest.adapterName).debug(e.toString());
		try {
			return decodeURI(pathname);
		} catch {
			return pathname;
		}
	}
}
/**
* Given a `Request`, returns the `RouteData` that matches its pathname — the
* appless, purely functional body of `BaseApp.match()`. By default, prerendered
* routes aren't returned, even if they are matched; when
* `allowPrerenderedRoutes` is `true`, matched prerendered routes are returned
* too.
*/
function matchRequest(manifest, request, allowPrerenderedRoutes = false) {
	const url = new URL(request.url);
	if (manifest.assets.has(url.pathname)) return void 0;
	let pathname = computePathnameFromDomain(request, url, manifest.i18n, manifest.base, manifest.trailingSlash, manifest.allowedDomains, getLogger(manifest));
	if (!pathname) pathname = prependForwardSlash$2(stripRequestBase(url.pathname, manifest.base));
	pathname = safeDecodePathname(manifest, pathname);
	const routeData = matchRoute(manifest, pathname);
	if (!routeData) return void 0;
	if (allowPrerenderedRoutes) return routeData;
	if (routeData.prerender) {
		if (routeData.params.length > 0) return matchAllRoutes(manifest, pathname).find((r) => !r.prerender);
		return;
	}
	return routeData;
}
// node_modules/astro/dist/core/app/base.js
var BaseApp = class BaseApp {
	manifest;
	#adapterLogger;
	baseWithoutTrailingSlash;
	/**
	* The streaming flag passed to the constructor, surfaced through the
	* protected `resolveStreaming()` hook and fed into the internal
	* `FetchState` facade hooks on the fast path.
	*/
	#streaming;
	/**
	* The handler that turns incoming `Request` objects into `Response`s.
	* Defaults to a `DefaultFetchHandler` pinned to this app and can be
	* overridden via `setFetchHandler` — typically by the bundled
	* entrypoint after importing `virtual:astro:fetchable`.
	*/
	#fetchHandler;
	#errorHandler;
	/**
	* Whether a custom fetch handler (from `src/fetch.ts`) has been set
	* via `setFetchHandler`. When false, the `DefaultFetchHandler` is
	* in use and all features are implicitly active.
	*/
	#hasCustomFetchHandler = false;
	/**
	* Whether the missing-feature check has already run. We only want
	* to warn once — after the first request in dev, or at build end.
	*/
	#featureCheckDone = false;
	get logger() {
		return getLogger(this.manifest);
	}
	/**
	* Route data derived from the manifest, used for route matching. Reads and
	* writes go through the single per-manifest route table, so HMR updates are
	* visible to every consumer at once.
	*/
	get manifestData() {
		return getRouteTable(this.manifest);
	}
	set manifestData(routesList) {
		updateRouteTable(this.manifest, routesList.routes);
	}
	get adapterLogger() {
		const currentOptions = this.logger.options;
		if (!this.#adapterLogger || this.#adapterLogger.options !== currentOptions) this.#adapterLogger = new AstroIntegrationLogger(currentOptions, this.manifest.adapterName);
		return this.#adapterLogger;
	}
	constructor(manifest, streaming = true) {
		this.manifest = manifest;
		this.baseWithoutTrailingSlash = removeTrailingForwardSlash$3(manifest.base);
		this.#streaming = streaming;
		getRouteTable(manifest);
		getLogger(manifest);
		this.#fetchHandler = new DefaultFetchHandler(this);
		this.#errorHandler = this.createErrorHandler();
	}
	/**
	* Resolves the user-configured logger destination from the manifest and
	* returns the logger. Lazy and only resolves once; safe to call before
	* the first render (adapters use this to log startup messages through
	* the configured destination).
	*/
	getLogger() {
		return getResolvedLogger(this.manifest);
	}
	/**
	* The streaming flag fed into the internal `FetchState` facade hooks on
	* the fast path. Returns the constructor flag by
	* default; `BuildApp` overrides this to return `undefined` so streaming
	* falls through to the environment default (`manifest.serverLike`).
	*/
	resolveStreaming() {
		return this.#streaming;
	}
	/**
	* Override the fetch handler used to dispatch requests. Entrypoints
	* call this with the default export of `virtual:astro:fetchable` to
	* plug in a user-authored handler from `src/fetch.ts`.
	*/
	setFetchHandler(handler) {
		this.#fetchHandler = handler;
		this.#hasCustomFetchHandler = !(handler instanceof DefaultFetchHandler);
	}
	/**
	* Returns the error handler used by this app. The default is a thin
	* bridge over the functional error API — strategy selection (production
	* default / dev / build) is environment-driven inside `renderErrorPage`.
	* External subclasses can override this to customize error rendering.
	*/
	createErrorHandler() {
		return { renderError: (request, options) => renderErrorPage(this.manifest, request, options, this.resolveStreaming()) };
	}
	/**
	* Resets the cached adapter logger so it picks up a new logger instance.
	* Used by BuildApp when the logger is replaced via setOptions().
	*/
	resetAdapterLogger() {
		this.#adapterLogger = void 0;
	}
	getAllowedDomains() {
		return this.manifest.allowedDomains;
	}
	matchesAllowedDomains(forwardedHost, protocol) {
		return BaseApp.validateForwardedHost(forwardedHost, this.manifest.allowedDomains, protocol);
	}
	static validateForwardedHost(forwardedHost, allowedDomains, protocol) {
		return validateHost(forwardedHost, protocol || "https", allowedDomains) !== void 0;
	}
	set setManifestData(newManifestData) {
		updateRouteTable(this.manifest, newManifestData.routes);
	}
	removeBase(pathname) {
		return stripRequestBase(pathname, this.manifest.base);
	}
	/**
	* Fully decodes a pathname, falling back to a single decode and then the raw pathname
	* when validation fails. Adapter matching runs before `render()`, so it must not throw
	* for request input that render-time validation handles.
	*/
	safeDecodePathname(pathname) {
		try {
			return validateAndDecodePathname(pathname);
		} catch (e) {
			this.adapterLogger.debug(e.toString());
			try {
				return decodeURI(pathname);
			} catch {
				return pathname;
			}
		}
	}
	/**
	* Extracts the base-stripped, decoded pathname from a request.
	* Used by adapters to compute the pathname for dev-mode route matching.
	*/
	getPathnameFromRequest(request) {
		const url = new URL(request.url);
		const pathname = prependForwardSlash$2(this.removeBase(url.pathname));
		return this.safeDecodePathname(pathname);
	}
	/**
	* Given a `Request`, it returns the `RouteData` that matches its `pathname`. By default, prerendered
	* routes aren't returned, even if they are matched.
	*
	* When `allowPrerenderedRoutes` is `true`, the function returns matched prerendered routes too.
	* @param request
	* @param allowPrerenderedRoutes
	*/
	match(request, allowPrerenderedRoutes = false) {
		return matchRequest(this.manifest, request, allowPrerenderedRoutes);
	}
	/**
	* A matching route function to use in the development server.
	* Contrary to the `.match` function, this function resolves props and params, returning the correct
	* route based on the priority, segments. It also returns the correct, resolved pathname.
	* @param pathname
	*/
	devMatch(pathname) {}
	computePathnameFromDomain(request) {
		return computePathnameFromDomain(request, new URL(request.url), this.manifest.i18n, this.manifest.base, this.manifest.trailingSlash, this.manifest.allowedDomains, this.logger);
	}
	async render(request, { addCookieHeader = false, clientAddress = Reflect.get(request, clientAddressSymbol), locals, prerenderedErrorPageFetch = fetch, routeData, waitUntil } = {}) {
		await getResolvedLogger(this.manifest);
		if (routeData) {
			this.logger.debug("router", "The adapter " + this.manifest.adapterName + " provided a custom RouteData for ", request.url);
			this.logger.debug("router", "RouteData");
			this.logger.debug("router", routeData);
		}
		if (locals) {
			if (typeof locals !== "object") {
				const error = new AstroError(LocalsNotAnObject);
				this.logger.error(null, error.stack);
				return this.renderError(request, {
					addCookieHeader,
					clientAddress,
					prerenderedErrorPageFetch,
					locals: void 0,
					routeData,
					waitUntil,
					status: 500,
					error
				});
			}
		}
		if (!routeData) {
			const domainPathname = this.computePathnameFromDomain(request);
			if (domainPathname) routeData = matchRoute(this.manifest, this.safeDecodePathname(domainPathname));
		}
		const resolvedOptions = {
			addCookieHeader,
			clientAddress,
			prerenderedErrorPageFetch,
			locals,
			routeData,
			waitUntil
		};
		let response;
		if (this.#fetchHandler instanceof DefaultFetchHandler) response = await handleRequest(new FetchState(this.manifest, request, resolvedOptions, {
			streaming: this.resolveStreaming(),
			renderError: (req, opts) => this.renderError(req, opts),
			logRequest: (payload) => this.logThisRequest(payload)
		}));
		else {
			setRenderOptions(request, resolvedOptions);
			response = await this.#fetchHandler.fetch(request);
		}
		this.#warnMissingFeatures();
		if (response.headers.get("X-Astro-Error")) {
			response.headers.delete(ASTRO_ERROR_HEADER);
			return this.renderError(request, {
				addCookieHeader,
				clientAddress,
				prerenderedErrorPageFetch,
				locals,
				routeData,
				waitUntil,
				response,
				status: response.status,
				error: response.status === 500 ? null : void 0
			});
		}
		return response;
	}
	setCookieHeaders(response) {
		return getSetCookiesFromResponse(response);
	}
	/**
	* Reads all the cookies written by `Astro.cookie.set()` onto the passed response.
	* For example,
	* ```ts
	* for (const cookie_ of App.getSetCookieFromResponse(response)) {
	*     const cookie: string = cookie_
	* }
	* ```
	* @param response The response to read cookies from.
	* @returns An iterator that yields key-value pairs as equal-sign-separated strings.
	*/
	static getSetCookieFromResponse = getSetCookiesFromResponse;
	/**
	* If it is a known error code, try sending the according page (e.g. 404.astro / 500.astro).
	* This also handles pre-rendered /404 or /500 routes.
	*
	* Delegates to the app's configured `ErrorHandler`. To customize behavior
	* for a specific environment, override `createErrorHandler()` rather than
	* this method.
	*/
	async renderError(request, options) {
		return this.#errorHandler.renderError(request, options);
	}
	/**
	* One-shot check: after the first request with a custom `src/fetch.ts`,
	* compare `usedFeatures` against the manifest and warn about any
	* configured features the user's pipeline doesn't call.
	*/
	#warnMissingFeatures() {
		if (this.#featureCheckDone || !this.#hasCustomFetchHandler) return;
		this.#featureCheckDone = true;
		const manifest = this.manifest;
		const missing = [];
		const used = getUsedFeatures(this.manifest);
		if (manifest.routes.some((r) => r.routeData.type === "redirect") && !(used & FetchFeatures.redirects)) missing.push("redirects");
		if (manifest.sessionConfig && !(used & FetchFeatures.sessions)) missing.push("sessions");
		if (manifest.actions && !(used & FetchFeatures.actions)) missing.push("actions");
		if (manifest.middleware && !(used & FetchFeatures.middleware)) missing.push("middleware");
		if (manifest.i18n && manifest.i18n.strategy !== "manual" && !(used & FetchFeatures.i18n)) missing.push("i18n");
		if (manifest.cacheConfig && !(used & FetchFeatures.cache)) missing.push("cache");
		for (const feature of missing) this.logger.warn("router", `Your project uses ${feature}, but your custom src/fetch.ts does not call the ${feature}() handler. This feature will not work unless your fetch handler calls it.`);
	}
	getDefaultStatusCode(routeData, pathname) {
		return getDefaultStatusCode(this.manifest, routeData, pathname);
	}
	getManifest() {
		return this.manifest;
	}
	logThisRequest({ pathname, method, statusCode, isRewrite, timeStart }) {
		const timeEnd = performance.now();
		this.logRequest({
			pathname,
			method,
			statusCode,
			isRewrite,
			reqTime: timeEnd - timeStart
		});
	}
};
// node_modules/astro/dist/core/app/app.js
var App = class extends BaseApp {
	isDev() {
		return false;
	}
	logRequest(_options) {}
};
// node_modules/astro/dist/core/app/entrypoints/virtual/prod.js
var createApp$1 = ({ streaming } = {}) => {
	const app = new App(manifest, streaming);
	app.setFetchHandler(_virtual_astro_fetchable_default);
	return app;
};
// node_modules/astro/dist/core/app/entrypoints/virtual/index.js
var createApp = createApp$1;
// \0virtual:astro-node:config
var _virtual_astro_node_config_exports = /* @__PURE__ */ __exportAll({
	bodySizeLimit: () => bodySizeLimit,
	client: () => client,
	experimentalDisableStreaming: () => false,
	host: () => false,
	mode: () => mode,
	port: () => port,
	server: () => server,
	staticHeaders: () => false
});
var mode = "standalone";
var client = "../client";
var server = "server";
var port = 4321;
var bodySizeLimit = 0x40000000;
// node_modules/astro/dist/core/app/createOutgoingHttpHeaders.js
/**
* Takes in a nullable WebAPI Headers object and produces a NodeJS OutgoingHttpHeaders object suitable for usage
* with ServerResponse.writeHead(..) or ServerResponse.setHeader(..)
*
* @param headers WebAPI Headers object
* @returns {OutgoingHttpHeaders} NodeJS OutgoingHttpHeaders object with multiple set-cookie handled as an array of values
*/
var createOutgoingHttpHeaders = (headers) => {
	if (!headers) return;
	const nodeHeaders = Object.fromEntries(headers.entries());
	if (Object.keys(nodeHeaders).length === 0) return;
	if (headers.has("set-cookie")) {
		const cookieHeaders = headers.getSetCookie();
		if (cookieHeaders.length > 1) nodeHeaders["set-cookie"] = cookieHeaders;
	}
	return nodeHeaders;
};
// node_modules/astro/dist/core/app/node.js
/**
* Converts a NodeJS IncomingMessage into a web standard Request.
* ```js
* import { createApp } from 'astro/app/entrypoint';
* import { createRequest } from 'astro/app/node';
* import { createServer } from 'node:http';
*
* const app = createApp();
*
* const server = createServer(async (req, res) => {
*     const request = createRequest(req);
*     const response = await app.render(request);
* })
* ```
*/
/**
* Internal version of `createRequest` that skips X-Forwarded-* header
* validation. Forwarded headers are resolved later inside `FetchState`,
* so doing it here too would duplicate work on every request.
*
* Use this for all internal call sites that go through `app.render()`
* (which creates a `FetchState`). The public `createRequest` keeps the
* forwarded header logic for external adapters that may not use
* `FetchState`.
*/
function createRequestFromNodeRequest(req, { skipBody = false, allowedDomains = [], bodySizeLimit, port: serverPort } = {}) {
	const controller = new AbortController();
	const protocol = "encrypted" in req.socket && req.socket.encrypted ? "https" : "http";
	const untrustedHostname = typeof req.headers.host === "string" ? req.headers.host : typeof req.headers[":authority"] === "string" ? req.headers[":authority"] : void 0;
	const validatedForwardedHeaders = validateForwardedHeaders(getFirstForwardedValue(req.headers["x-forwarded-proto"]), getFirstForwardedValue(req.headers["x-forwarded-host"]), getFirstForwardedValue(req.headers["x-forwarded-port"]), allowedDomains, {
		protocol,
		host: untrustedHostname
	});
	const validatedHostname = validateHost(untrustedHostname, validatedForwardedHeaders.protocol ?? protocol, allowedDomains);
	const fallbackHostname = serverPort ? `localhost:${serverPort}` : "localhost";
	const url = buildRequestUrl(protocol, validatedHostname ?? fallbackHostname, req.url, serverPort);
	const options = {
		method: req.method || "GET",
		headers: makeRequestHeaders(req),
		signal: controller.signal
	};
	if (options.method !== "HEAD" && options.method !== "GET" && skipBody === false) Object.assign(options, makeRequestBody(req, bodySizeLimit));
	const request = new Request(url, options);
	wireAbortController(req, controller);
	const clientIp = (validatedHostname !== void 0 || validatedForwardedHeaders.host !== void 0 ? getFirstForwardedValue(req.headers["x-forwarded-for"]) : void 0) || req.socket?.remoteAddress;
	if (clientIp) Reflect.set(request, clientAddressSymbol, clientIp);
	return request;
}
/**
* Wires an AbortController to the underlying socket so the request
* signal is aborted when the connection closes. Shared by both
* `createRequest` and `createRequestFromNodeRequest`.
*/
function wireAbortController(req, controller) {
	const socket = getRequestSocket(req);
	if (socket && typeof socket.on === "function") {
		const existingCleanup = getAbortControllerCleanup(req);
		if (existingCleanup) existingCleanup();
		let cleanedUp = false;
		const removeSocketListener = () => {
			if (typeof socket.off === "function") socket.off("close", onSocketClose);
			else if (typeof socket.removeListener === "function") socket.removeListener("close", onSocketClose);
		};
		const cleanup = () => {
			if (cleanedUp) return;
			cleanedUp = true;
			removeSocketListener();
			controller.signal.removeEventListener("abort", cleanup);
			Reflect.deleteProperty(req, nodeRequestAbortControllerCleanupSymbol);
		};
		const onSocketClose = () => {
			cleanup();
			if (!controller.signal.aborted) controller.abort();
		};
		socket.on("close", onSocketClose);
		controller.signal.addEventListener("abort", cleanup, { once: true });
		Reflect.set(req, nodeRequestAbortControllerCleanupSymbol, cleanup);
		if (socket.destroyed) onSocketClose();
	}
}
/**
* Streams a web-standard Response into a NodeJS Server Response.
* ```js
* import { createApp } from 'astro/app/entrypoint';
* import { createRequest, writeResponse } from 'astro/app/node';
* import { createServer } from 'node:http';
*
* const app = createApp();
*
* const server = createServer(async (req, res) => {
*     const request = createRequest(req);
*     const response = await app.render(request);
*     await writeResponse(response, res);
* })
* ```
* @param source WhatWG Response
* @param destination NodeJS ServerResponse
*/
async function writeResponse(source, destination) {
	const { status, headers, body, statusText } = source;
	if (!(destination instanceof Http2ServerResponse)) destination.statusMessage = statusText;
	destination.writeHead(status, createOutgoingHttpHeaders(headers));
	const cleanupAbortFromDestination = getAbortControllerCleanup(destination.req ?? void 0);
	if (cleanupAbortFromDestination) {
		const runCleanup = () => {
			cleanupAbortFromDestination();
			if (typeof destination.off === "function") {
				destination.off("finish", runCleanup);
				destination.off("close", runCleanup);
			} else {
				destination.removeListener?.("finish", runCleanup);
				destination.removeListener?.("close", runCleanup);
			}
		};
		destination.on("finish", runCleanup);
		destination.on("close", runCleanup);
	}
	if (!body) return destination.end();
	try {
		const reader = body.getReader();
		destination.on("close", () => {
			reader.cancel().catch((err) => {
				if (err?.[Symbol.for("astro.streamErrorLogged")]) return;
				console.error("There was an uncaught error in the middle of the stream while rendering %s.", destination.req.url, err);
			});
		});
		let result = await reader.read();
		while (!result.done) {
			destination.write(result.value);
			result = await reader.read();
		}
		destination.end();
	} catch (err) {
		destination.write("Internal server error", () => {
			err instanceof Error ? destination.destroy(err) : destination.destroy();
		});
	}
}
/**
* Builds the request URL from a client-supplied host, which may contain an
* unparseable port (e.g. `example.com:65536`). Parsing degrades in steps so
* that construction always yields a URL:
*
* 1. Full URL including the request path.
* 2. Origin only, dropping a request path that alone made the URL invalid.
* 3. A host the server controls, when the host itself is unparseable — using
*    the listening port when known so the origin still carries the right port.
*/
function buildRequestUrl(protocol, hostnamePort, requestPath, serverPort) {
	const path = requestPath ?? "";
	if (URL.canParse(`${protocol}://${hostnamePort}${path}`)) return new URL(`${protocol}://${hostnamePort}${path}`);
	if (URL.canParse(`${protocol}://${hostnamePort}`)) return new URL(`${protocol}://${hostnamePort}`);
	const fallbackHost = serverPort ? `localhost:${serverPort}` : "localhost";
	return new URL(`${protocol}://${fallbackHost}`);
}
function makeRequestHeaders(req) {
	const headers = new Headers();
	for (const [name, value] of Object.entries(req.headers)) {
		if (value === void 0) continue;
		if (Array.isArray(value)) for (const item of value) headers.append(name, item);
		else headers.append(name, value);
	}
	return headers;
}
function makeRequestBody(req, bodySizeLimit) {
	if (req.body !== void 0) {
		if (typeof req.body === "string" && req.body.length > 0) return { body: Buffer.from(req.body) };
		if (req.body instanceof ArrayBuffer || ArrayBuffer.isView(req.body)) return { body: req.body };
		if (typeof req.body === "object" && req.body !== null && Object.keys(req.body).length > 0) return { body: Buffer.from(JSON.stringify(req.body)) };
		if (typeof req.body === "object" && req.body !== null && typeof req.body[Symbol.asyncIterator] !== "undefined") return asyncIterableToBodyProps(req.body, bodySizeLimit);
	}
	return asyncIterableToBodyProps(req, bodySizeLimit);
}
function asyncIterableToBodyProps(iterable, bodySizeLimit) {
	return {
		body: bodySizeLimit != null ? limitAsyncIterable(iterable, bodySizeLimit) : iterable,
		duplex: "half"
	};
}
/**
* Wraps an async iterable with a size limit. If the total bytes received
* exceed the limit, an error is thrown.
*/
async function* limitAsyncIterable(iterable, limit) {
	let received = 0;
	for await (const chunk of iterable) {
		const byteLength = chunk instanceof Uint8Array ? chunk.byteLength : typeof chunk === "string" ? Buffer.byteLength(chunk) : 0;
		received += byteLength;
		if (received > limit) throw new Error(`Body size limit exceeded: received more than ${limit} bytes`);
		yield chunk;
	}
}
/**
* Returns the cleanup function for the AbortController and socket listeners created by `createRequest()`
* for the NodeJS IncomingMessage. This should only be called directly if the request is not
* being handled by Astro, i.e. if not calling `writeResponse()` after `createRequest()`.
* ```js
* import { createRequest, getAbortControllerCleanup } from 'astro/app/node';
* import { createServer } from 'node:http';
*
* const server = createServer(async (req, res) => {
*     const request = createRequest(req);
*     const cleanup = getAbortControllerCleanup(req);
*     if (cleanup) cleanup();
*     // can now safely call another handler
* })
* ```
*/
function getAbortControllerCleanup(req) {
	if (!req) return void 0;
	const cleanup = Reflect.get(req, nodeRequestAbortControllerCleanupSymbol);
	return typeof cleanup === "function" ? cleanup : void 0;
}
function getRequestSocket(req) {
	if (req.socket && typeof req.socket.on === "function") return req.socket;
	const http2Socket = req.stream?.session?.socket;
	if (http2Socket && typeof http2Socket.on === "function") return http2Socket;
}
/**
* Resolves the client directory path at runtime.
*
* At build time, we know the relative path between server and client directories.
* At runtime, we need to find the actual location based on where the server entry is running.
*
* ## Error
*
* It throws an error if it can't find the directory while walking the parent directories.
*/
function resolveClientDir(options) {
	const rel = options.client;
	const serverFolder = options.server;
	const normalizedServerFolder = serverFolder.replace(/\/+$/, "");
	let serverEntryFolderURL = path.dirname(import.meta.url);
	let previous = "";
	while (!serverEntryFolderURL.endsWith(normalizedServerFolder)) {
		if (serverEntryFolderURL === previous) throw new Error(`[@astrojs/node] Could not find the server directory "${serverFolder}" by walking up from "${import.meta.url}". This can happen when the server entry point is bundled into a single file (e.g. with a bundler) so that import.meta.url no longer contains the original "${serverFolder}" path segment. When bundling the server entry, make sure the output path contains a "${serverFolder}" directory segment, or avoid bundling the server entry entirely.`);
		previous = serverEntryFolderURL;
		serverEntryFolderURL = path.dirname(serverEntryFolderURL);
	}
	const serverEntryURL = serverEntryFolderURL + "/entry.mjs";
	const clientURL = new URL(appendForwardSlash(rel), serverEntryURL);
	return url.fileURLToPath(clientURL);
}
// node_modules/@astrojs/node/dist/serve-app.js
var PRERENDERED_ROUTE_TYPES = ["page", "endpoint"];
/**
* Shared across every `createAppHandler` call so standalone mode (which builds
* the handler twice) does not register duplicate `unhandledRejection` listeners
* with separate AsyncLocalStorage stores. (#18624)
*/
var requestContext = new AsyncLocalStorage();
var abortedRequestErrors = /* @__PURE__ */ new WeakSet();
var unhandledRejectionListenerInstalled = false;
/**
* `fallbackLogger` is the adapter logger of the first handler, used for rejections
* that happen outside any request.
*/
function installUnhandledRejectionListener(fallbackLogger) {
	if (unhandledRejectionListenerInstalled) return;
	unhandledRejectionListenerInstalled = true;
	process.on("unhandledRejection", (reason) => {
		const store = requestContext.getStore();
		if (!store) {
			const error = reason instanceof Error ? reason.stack || reason.message : String(reason);
			fallbackLogger.error(`Unhandled rejection outside request context\n${error}`);
			process.exitCode = 1;
			return;
		}
		if (reason instanceof Error && abortedRequestErrors.has(reason)) return;
		const error = reason instanceof Error ? reason.stack || reason.message : String(reason);
		store.logger.error(`Unhandled rejection while rendering ${store.url}\n${error}`);
	});
}
/**
* Read a prerendered error page from disk and return it as a Response.
* Returns undefined if the file doesn't exist or can't be read.
*/
async function readErrorPageFromDisk(client, status, headersMap) {
	const filePaths = [`${status}.html`, `${status}/index.html`];
	for (const filePath of filePaths) {
		const fullPath = path.join(client, filePath);
		let stream;
		try {
			stream = createReadStream(fullPath);
			await new Promise((resolve, reject) => {
				stream.once("open", () => resolve());
				stream.once("error", reject);
			});
			const webStream = Readable.toWeb(stream);
			const headers = new Headers({ "Content-Type": "text/html; charset=utf-8" });
			const staticHeaders = headersMap?.find((entry) => removeTrailingForwardSlash$3(entry.pathname) === `/${status}`);
			for (const header of staticHeaders?.headers ?? []) headers.set(header.key, header.value);
			return new Response(webStream, { headers });
		} catch {
			stream?.destroy();
		}
	}
}
/**
* Creates a Node.js http listener for on-demand rendered pages, compatible with http.createServer and Connect middleware.
* If the next callback is provided, it will be called if the request does not have a matching route.
* Intended to be used in both standalone and middleware mode.
*/
function createAppHandler(app, options, headersMap) {
	const logger = app.adapterLogger;
	installUnhandledRejectionListener(logger);
	const client = resolveClientDir(options);
	const prerenderedErrorPageFetch = async (url) => {
		const { pathname } = new URL(url);
		if (pathname.endsWith("/404.html") || pathname.endsWith("/404/index.html")) {
			const response = await readErrorPageFromDisk(client, 404, headersMap);
			if (response) return response;
		}
		if (pathname.endsWith("/500.html") || pathname.endsWith("/500/index.html")) {
			const response = await readErrorPageFromDisk(client, 500, headersMap);
			if (response) return response;
		}
		return new Response(null, { status: 404 });
	};
	const effectiveBodySizeLimit = options.bodySizeLimit === 0 || options.bodySizeLimit === Number.POSITIVE_INFINITY ? void 0 : options.bodySizeLimit;
	return async (req, res, next, locals) => {
		req.once("error", (error) => {
			if (error.code === "ECONNRESET") abortedRequestErrors.add(error);
		});
		let request;
		try {
			request = createRequestFromNodeRequest(req, {
				allowedDomains: app.getAllowedDomains?.() ?? [],
				bodySizeLimit: effectiveBodySizeLimit,
				port: options.port
			});
		} catch (err) {
			logger.error(`Could not render ${req.url}`);
			console.error(err);
			res.statusCode = 500;
			res.end("Internal Server Error");
			return;
		}
		try {
			let routeData = app.match(request, true);
			if (routeData?.prerender && PRERENDERED_ROUTE_TYPES.includes(routeData.type)) routeData = app.match(request);
			if (routeData) await requestContext.run({
				url: request.url,
				logger
			}, async () => {
				await writeResponse(await app.render(request, {
					addCookieHeader: true,
					locals,
					routeData,
					prerenderedErrorPageFetch
				}), res);
			});
			else if (next) {
				const cleanup = getAbortControllerCleanup(req);
				if (cleanup) cleanup();
				return next();
			} else await requestContext.run({
				url: request.url,
				logger
			}, async () => {
				await writeResponse(await app.render(request, {
					addCookieHeader: true,
					locals,
					prerenderedErrorPageFetch
				}), res);
			});
		} catch (err) {
			if (err instanceof Error && abortedRequestErrors.has(err)) return;
			const error = err instanceof Error ? err.stack || err.message : String(err);
			logger.error(`Could not render ${request.url}\n${error}`);
			if (!res.headersSent) {
				res.statusCode = 500;
				res.end("Internal Server Error");
			} else res.destroy();
		}
	};
}
// node_modules/@astrojs/node/dist/log-listening-on.js
var wildcardHosts = /* @__PURE__ */ new Set([
	"0.0.0.0",
	"::",
	"0000:0000:0000:0000:0000:0000:0000:0000"
]);
async function logListeningOn(logger, server, configuredHost) {
	if (!server.listening) await new Promise((resolve) => server.once("listening", resolve));
	const protocol = server instanceof https.Server ? "https" : "http";
	const host = getResolvedHostForHttpServer(configuredHost);
	const { port } = server.address();
	const address = getNetworkAddress(protocol, host, port);
	if (host === void 0 || wildcardHosts.has(host)) logger.info(`Server listening on \n  local: ${address.local[0]} \t\n  network: ${address.network[0]}\n`);
	else logger.info(`Server listening on ${address.local[0]}`);
}
function getResolvedHostForHttpServer(host) {
	if (host === false) return "localhost";
	else if (host === true) return;
	else return host;
}
function getNetworkAddress(protocol = "http", hostname, port, base) {
	const NetworkAddress = {
		local: [],
		network: []
	};
	Object.values(os.networkInterfaces()).flatMap((nInterface) => nInterface ?? []).filter((detail) => detail && detail.address && detail.family === "IPv4").forEach((detail) => {
		let host = detail.address.replace("127.0.0.1", hostname === void 0 || wildcardHosts.has(hostname) ? "localhost" : hostname);
		if (host.includes(":")) host = `[${host}]`;
		const url = `${protocol}://${host}:${port}${base ? base : ""}`;
		if (detail.address.includes("127.0.0.1")) NetworkAddress.local.push(url);
		else NetworkAddress.network.push(url);
	});
	return NetworkAddress;
}
// node_modules/@astrojs/node/dist/serve-static.js
/**
* Resolves a URL path to a filesystem path within the client directory,
* and checks whether it is a directory or a regular file.
*
* Returns `isDirectory: false` and `isFile: false` if the resolved path escapes the client root
* (e.g. via `..` path traversal segments).
*/
function resolveStaticPath(client, urlPath) {
	const filePath = path.join(client, urlPath);
	const resolved = path.resolve(filePath);
	const resolvedClient = path.resolve(client);
	if (resolved !== resolvedClient && !resolved.startsWith(resolvedClient + path.sep)) return {
		filePath: resolved,
		isDirectory: false,
		isFile: false
	};
	let isDirectory = false;
	let isFile = false;
	try {
		const stat = fs.lstatSync(filePath);
		isDirectory = stat.isDirectory();
		isFile = stat.isFile();
	} catch {}
	return {
		filePath: resolved,
		isDirectory,
		isFile
	};
}
/**
* Creates a Node.js http listener for static files and prerendered pages.
* In standalone mode, the static handler is queried first for the static files.
* If one matching the request path is not found, it relegates to the SSR handler.
* Intended to be used only in the standalone mode.
*/
function createStaticHandler(app, options, headersMap) {
	const client = resolveClientDir(options);
	/**
	* @param ssr The SSR handler to be called if the static handler does not find a matching file.
	*/
	return (req, res, ssr) => {
		if (req.url) {
			let fullUrl = req.url;
			if (req.url.includes("#")) fullUrl = fullUrl.slice(0, req.url.indexOf("#"));
			const qIndex = fullUrl.indexOf("?");
			const urlPath = qIndex >= 0 ? fullUrl.slice(0, qIndex) : fullUrl;
			const urlQuery = qIndex >= 0 ? fullUrl.slice(qIndex + 1) : "";
			let fsPath = app.removeBase(urlPath);
			try {
				fsPath = decodeURI(fsPath);
			} catch {}
			const { isDirectory, isFile } = resolveStaticPath(client, fsPath);
			const hasSlash = urlPath.endsWith("/");
			let pathname = urlPath;
			if (headersMap && headersMap.length > 0) {
				const request = createRequestFromNodeRequest(req, {
					skipBody: true,
					port: options.port
				});
				const routeData = app.match(request, true);
				getAbortControllerCleanup(req)?.();
				const baselessPathname = prependForwardSlash(removeTrailingForwardSlash$3(app.removeBase(urlPath)));
				let headersPathname;
				if (routeData) {
					if (routeData.prerender) headersPathname = baselessPathname;
				} else if (isFile && baselessPathname.endsWith(".html")) headersPathname = htmlFileToRoutePathname(baselessPathname);
				if (headersPathname !== void 0) {
					const matchedRoute = headersMap.find((header) => prependForwardSlash(removeTrailingForwardSlash$3(header.pathname)) === headersPathname);
					if (matchedRoute) for (const header of matchedRoute.headers) res.setHeader(header.key, header.value);
				}
			}
			switch (app.manifest.trailingSlash) {
				case "never":
					if (isDirectory && urlPath !== "/" && hasSlash && !isSchemeRelativePath(urlPath)) {
						pathname = urlPath.slice(0, -1) + (urlQuery ? "?" + urlQuery : "");
						res.statusCode = 301;
						res.setHeader("Location", pathname);
						return res.end();
					}
					if (isDirectory && !hasSlash) pathname = `${urlPath}/index.html`;
					break;
				case "ignore":
					if (isDirectory && !hasSlash) pathname = `${urlPath}/index.html`;
					break;
				case "always": if (!hasSlash && !hasFileExtension(urlPath) && !isInternalPath(urlPath)) {
					pathname = urlPath + "/" + (urlQuery ? "?" + urlQuery : "");
					res.statusCode = 301;
					res.setHeader("Location", pathname);
					return res.end();
				}
			}
			pathname = prependForwardSlash(app.removeBase(pathname));
			const normalizedPathname = path.posix.normalize(pathname);
			const resolvedPathname = resolveSendPathname(normalizedPathname);
			const isAssetPath = resolvedPathname?.startsWith(`/${app.manifest.assetsDir}/`) ?? false;
			const stream = send(req, normalizedPathname, {
				root: client,
				maxAge: isAssetPath ? "1y" : 0,
				immutable: isAssetPath,
				dotfiles: resolvedPathname?.startsWith("/.well-known/") ? "allow" : "deny",
				extensions: app.manifest.buildFormat === "file" || app.manifest.buildFormat === "preserve" ? ["html"] : []
			});
			let forwardError = false;
			stream.on("error", (err) => {
				if (forwardError) {
					const status = "statusCode" in err ? err.statusCode : 500;
					if (status >= 500) console.error(err.toString());
					res.removeHeader("Cache-Control");
					res.writeHead(status);
					res.end(status >= 500 ? "Internal server error" : "");
					return;
				}
				ssr();
			});
			stream.on("file", () => {
				forwardError = true;
			});
			stream.pipe(res);
		} else ssr();
	};
}
/**
* Maps the path of a prerendered `.html` output file to the route pathname it was
* built from: `/index.html` → `/`, `/docs/index.html` → `/docs`, `/docs.html` → `/docs`.
*/
function htmlFileToRoutePathname(pth) {
	return prependForwardSlash(pth.endsWith("/index.html") ? pth.slice(0, -11) : pth.slice(0, -5));
}
/**
* Returns the path that `send` resolves for `pathname`: percent-decoded, with
* backslashes treated as separators, and with dot segments collapsed.
*
* Returns `undefined` when `pathname` is not valid percent-encoding. `send`
* rejects such paths with a 400, so no file is served for them.
*/
function resolveSendPathname(pathname) {
	let decoded;
	try {
		decoded = decodeURIComponent(pathname);
	} catch {
		return;
	}
	return path.posix.normalize(decoded.replaceAll("\\", "/"));
}
function prependForwardSlash(pth) {
	return pth.startsWith("/") ? pth : "/" + pth;
}
/**
* Whether a path is scheme-relative. Browsers fold backslashes to forward
* slashes when resolving a URL, so `/\host` points at the external host
* `host`, just like `//host`. Paths under internal prefixes such as
* `/.well-known/` are not scheme-relative and return false.
*/
function isSchemeRelativePath(pth) {
	return pth.slice(0, 2).replace(/\\/g, "/") === "//";
}
// node_modules/@astrojs/node/dist/standalone.js
var hostOptions = (host) => {
	if (typeof host === "boolean") return host ? "0.0.0.0" : "localhost";
	return host;
};
function standalone(app, options, headersMap) {
	const port = process.env.PORT ? Number(process.env.PORT) : options.port ?? 8080;
	const host = process.env.HOST ?? hostOptions(options.host);
	const server = createServer(createStandaloneHandler(app, {
		...options,
		port
	}, headersMap), host, port);
	server.server.listen(port, host);
	if (process.env.ASTRO_NODE_LOGGING !== "disabled") app.getLogger().then(() => logListeningOn(app.adapterLogger, server.server, host));
	server.server.on("close", () => {
		app.logger.close();
	});
	return {
		server,
		done: server.closed()
	};
}
function createStandaloneHandler(app, options, headersMap) {
	const appHandler = createAppHandler(app, options, headersMap);
	const staticHandler = createStaticHandler(app, options, headersMap);
	return (req, res) => {
		try {
			decodeURI(req.url);
		} catch {
			res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
			res.end("Bad request.");
			return;
		}
		staticHandler(req, res, () => appHandler(req, res));
	};
}
function createServer(listener, host, port) {
	let httpServer;
	if (process.env.SERVER_CERT_PATH && process.env.SERVER_KEY_PATH) httpServer = https.createServer({
		key: fs.readFileSync(process.env.SERVER_KEY_PATH),
		cert: fs.readFileSync(process.env.SERVER_CERT_PATH)
	}, listener);
	else httpServer = http.createServer(listener);
	const connections = /* @__PURE__ */ new Set();
	httpServer.on("connection", (socket) => {
		connections.add(socket);
		socket.once("close", () => connections.delete(socket));
	});
	const closed = new Promise((resolve, reject) => {
		httpServer.addListener("close", resolve);
		httpServer.addListener("error", reject);
	});
	return {
		server: httpServer,
		host,
		port,
		closed() {
			return closed;
		},
		async stop() {
			await new Promise((resolve, reject) => {
				httpServer.close((err) => err ? reject(err) : resolve(void 0));
				for (const socket of connections) socket.destroy();
			});
		}
	};
}
var app = createApp({ streaming: true });
var headersMap = void 0;
var handler = createStandaloneHandler(app, _virtual_astro_node_config_exports, headersMap);
var startServer = () => standalone(app, _virtual_astro_node_config_exports, headersMap);
if (process.env.ASTRO_NODE_AUTOSTART !== "disabled") {
	const { done } = startServer();
	done.catch((err) => {
		console.error(err);
		process.exit(1);
	});
}
export { handler, _virtual_astro_node_config_exports as options, startServer };

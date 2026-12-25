import { F as maybeRenderHead, L as addAttribute, P as renderTemplate, j as renderSlot } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { c as renderScript } from "./LanguageToggle_DXUu5HFY.mjs";
// src/components/FormField.astro
createAstro("https://astro.build");
var $$FormField = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$FormField;
	const { label, required = false, layout = "stacked", controlFirst = false, class: wrapperClass, labelClass, hint, error, errorId } = Astro.props;
	const inline = layout === "inline";
	const wrapperStyles = wrapperClass ?? "block text-sm";
	const controlLabelStyles = inline ? "flex items-center gap-2" : "block";
	const labelStyles = labelClass ?? (inline ? "text-sm text-body" : "mb-1.5 block font-medium tracking-[-0.28px] text-ink");
	return renderTemplate`${maybeRenderHead($$result)}<div${addAttribute(wrapperStyles, "class")}${addAttribute(error ? "true" : void 0, "data-field-invalid")}> <label${addAttribute(controlLabelStyles, "class")}> ${controlFirst && renderTemplate`${renderSlot($$result, $$slots["default"])}`} <span${addAttribute(labelStyles, "class")}> ${label} ${required && renderTemplate`<span class="text-error" aria-hidden="true">*</span>`} ${renderSlot($$result, $$slots["label-action"])} </span> ${!controlFirst && renderTemplate`${renderSlot($$result, $$slots["default"])}`} </label> ${hint && renderTemplate`<span class="mt-1.5 block w-full text-xs text-mute">${hint}</span>`} ${error && renderTemplate`<p${addAttribute(errorId, "id")} class="mt-1.5 w-full text-xs text-error" role="alert"> ${error} </p>`} </div>${renderScript($$result, "/src/components/FormField.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/components/FormField.astro", void 0);
export { $$FormField as t };

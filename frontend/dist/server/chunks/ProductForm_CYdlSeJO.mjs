import { C as templateExit, E as renderComponent, F as maybeRenderHead, L as addAttribute, P as renderTemplate, S as templateEnter, x as spreadAttributes } from "./sequence_ClS7mU7k.mjs";
import { t as createComponent } from "./astro-component_CoNKIJQK.mjs";
import { t as createAstro } from "./compiler_xAiTYrNe.mjs";
import { t as $$FormField } from "./FormField_CFGu_0s_.mjs";
import { n as buttonPrimaryClass, o as buttonSmallSecondaryClass, p as inputClass, r as buttonSecondaryClass } from "./ui_DcJEgFmU.mjs";
import { c as renderScript, i as translate, n as getLocale, r as localeCookieName } from "./LanguageToggle_DXUu5HFY.mjs";
// src/components/ProductForm.astro
createAstro("https://astro.build");
var $$ProductForm = createComponent(($$result, $$props, $$slots) => {
	const Astro = $$result.createAstro($$props, $$slots);
	Astro.self = $$ProductForm;
	const { restaurantId, categories, maxImagesPerProduct, defaultSortOrder = 0, allowVariableProducts = true, allowProductGallery = true, product, backTo, cancelHref, error, errorField, oldValues = {} } = Astro.props;
	const locale = getLocale(Astro.cookies.get(localeCookieName)?.value);
	const t = (message) => translate(locale, message);
	const canUseVariableProducts = allowVariableProducts;
	const canUseProductGallery = allowProductGallery;
	const isEdit = Boolean(product);
	const isVariable = canUseVariableProducts && (oldValues.is_variable !== void 0 ? oldValues.is_variable === "1" : product?.is_variable === true);
	const restoredVariants = oldValues.variants_json ? (() => {
		const parsed = JSON.parse(oldValues.variants_json);
		if (!Array.isArray(parsed)) throw new Error("Invalid restored product variations.");
		return parsed.map((value, index) => {
			if (typeof value !== "object" || value === null) throw new Error("Invalid restored product variation.");
			const variant = value;
			if (typeof variant.name !== "string" || typeof variant.price !== "string") throw new Error("Invalid restored product variation.");
			return {
				id: typeof variant.id === "string" ? variant.id : "",
				name: variant.name,
				price: variant.price,
				sort_order: index
			};
		});
	})() : [];
	const savedVariants = restoredVariants.length ? restoredVariants : product?.variants ?? [];
	const variantRows = isVariable ? [...savedVariants, ...Array.from({ length: Math.max(0, 2 - savedVariants.length) }, (_, index) => ({
		id: "",
		name: "",
		price: "",
		sort_order: savedVariants.length + index
	}))] : [];
	const isMainImageFieldError = Boolean(error && (errorField === "image" || errorField === "remove_image"));
	const isGalleryImageFieldError = Boolean(error && (errorField === "images" || errorField?.startsWith("images.") || errorField === "remove_images" || errorField?.startsWith("remove_images.")));
	const isImageFieldError = isMainImageFieldError || isGalleryImageFieldError;
	const mappedFields = [
		"name",
		"menu_category_id",
		"price",
		"description",
		"sort_order",
		"is_available",
		"is_variable"
	];
	const isVariantFieldError = errorField === "variants" || errorField?.startsWith("variants.") === true;
	const hasMappedError = Boolean(error && (mappedFields.includes(errorField ?? "") || isImageFieldError || isVariantFieldError));
	const formError = error && !hasMappedError ? t(error) : void 0;
	const fieldHasError = (field) => Boolean(error && errorField === field);
	const fieldError = (field) => fieldHasError(field) && error ? t(error) : void 0;
	const fieldClass = (field) => `${inputClass}${fieldHasError(field) ? " border-error focus:border-error focus:ring-error/20" : ""}`;
	const fieldErrorProps = (field) => fieldHasError(field) ? {
		"aria-invalid": "true",
		"aria-describedby": `product-${field}-error`
	} : {};
	const sorted = [...categories].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
	const productImages = product?.images?.length ? product.images : product?.image_path ? [{
		id: null,
		image_path: product.image_path,
		is_primary: true
	}] : [];
	const primaryImage = productImages.find((image) => image.is_primary) ?? (product?.image_path ? {
		id: null,
		image_path: product.image_path,
		is_primary: true
	} : null);
	const galleryImages = productImages.filter((image) => !image.is_primary && image.image_path !== primaryImage?.image_path);
	const existingImageCount = (primaryImage ? 1 : 0) + galleryImages.length;
	const imageLimitHint = maxImagesPerProduct === 1 ? t("Your plan allows one image per product.") : t("Your plan allows up to {count} images per product.").replace("{count}", String(maxImagesPerProduct));
	return renderTemplate`${maybeRenderHead($$result)}<form data-product-form${addAttribute(t("Remove"), "data-remove-image-label")}${addAttribute(t("This image is already selected."), "data-duplicate-image-message")} method="post" action="/api/menu/action" enctype="multipart/form-data" class="rounded-lg border border-hairline bg-elevated p-5 shadow-whisper md:p-6"> <input type="hidden" name="intent"${addAttribute(isEdit ? "update_product" : "create_product", "value")}> <input type="hidden" name="restaurant_id"${addAttribute(restaurantId, "value")}> <input type="hidden" name="back_to"${addAttribute(backTo, "value")}> ${product && renderTemplate`<input type="hidden" name="id"${addAttribute(product.id, "value")}>`} ${formError && renderTemplate`<p class="mb-5 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${formError}</p>`} <div class="grid gap-4 md:grid-cols-2"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Product name"),
		"required": true,
		"class": "block text-sm md:col-span-2",
		"error": fieldError("name"),
		"errorId": "product-name-error"
	}, { "default": ($$result) => renderTemplate` <input name="name" required maxlength="255"${addAttribute(oldValues.name ?? product?.name ?? "", "value")}${addAttribute(t("e.g. Classic Beef Burger"), "placeholder")}${addAttribute(fieldClass("name"), "class")}${spreadAttributes(fieldErrorProps("name"))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Category"),
		"required": true,
		"error": fieldError("menu_category_id"),
		"errorId": "product-menu_category_id-error"
	}, { "default": ($$result) => renderTemplate` <select name="menu_category_id" required${addAttribute(fieldClass("menu_category_id"), "class")}${spreadAttributes(fieldErrorProps("menu_category_id"))}> <option value="">${t("Select category")}</option> ${sorted.map((category) => renderTemplate`<option${addAttribute(category.id, "value")}${addAttribute(category.id === (oldValues.menu_category_id ?? product?.menu_category_id), "selected")}>${category.name}</option>`)} </select> ${sorted.length === 0 && renderTemplate`<span class="mt-1.5 block text-xs text-warning">${t("Create a category first before adding products.")}</span>`}` })} <div data-simple-price-container${addAttribute(isVariable, "hidden")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Price (BDT)"),
		"required": !isVariable,
		"error": fieldError("price"),
		"errorId": "product-price-error"
	}, { "default": ($$result) => renderTemplate` <input name="price" type="number" step="0.01" min="0"${addAttribute(!isVariable, "required")}${addAttribute(oldValues.price ?? product?.price ?? "", "value")} placeholder="320" data-base-price${addAttribute(fieldClass("price"), "class")}${spreadAttributes(fieldErrorProps("price"))}> ` })} </div> <section class="rounded-md border border-hairline bg-canvas p-4 md:col-span-2"${addAttribute(!canUseVariableProducts, "hidden")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("This product has sizes or options"),
		"layout": "inline",
		"controlFirst": true,
		"class": "flex items-center gap-2",
		"labelClass": "text-sm font-medium text-ink",
		"error": fieldError("is_variable"),
		"errorId": "product-is_variable-error"
	}, { "default": ($$result) => renderTemplate` <input type="checkbox" name="is_variable" value="1"${addAttribute(isVariable, "checked")} data-variable-toggle${addAttribute(fieldHasError("is_variable") ? "border-error focus:border-error focus:ring-error/20" : "", "class")}${addAttribute(fieldHasError("is_variable") ? "true" : void 0, "aria-invalid")}${addAttribute(fieldHasError("is_variable") ? "product-is_variable-error" : void 0, "aria-describedby")}> ` })} <p class="mt-1.5 pl-6 text-xs text-mute">${t("Each size can have its own price. Customers choose a size when ordering.")}</p> </section> <section class="rounded-md border border-hairline bg-elevated p-4 md:col-span-2" data-variants-panel${addAttribute(t("Small"), "data-default-small")}${addAttribute(t("Medium"), "data-default-medium")}${addAttribute(!isVariable || !canUseVariableProducts, "hidden")}> <div class="flex flex-wrap items-start justify-between gap-3"> <div> <h2 class="text-sm font-semibold text-ink">${t("Product sizes and prices")}</h2> <p class="mt-1 text-xs text-mute">${t("Add at least two sizes. Each size can have its own price.")}</p> </div> <button type="button"${addAttribute(buttonSecondaryClass, "class")} data-add-variant>${t("Add size")}</button> </div> ${error && errorField === "variants" && renderTemplate`<p class="mt-3 rounded-sm border border-error/20 bg-error/5 px-3 py-2 text-sm text-error" role="alert">${t(error)}</p>`} <div class="mt-4 space-y-3" data-variant-rows> ${variantRows.map((variant, index) => {
		const nameField = `variants.${index}.name`;
		const priceField = `variants.${index}.price`;
		return renderTemplate`<div class="grid gap-3 rounded-sm border border-hairline bg-canvas p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" data-variant-row> <input type="hidden" data-variant-id${addAttribute(`variants[${index}][id]`, "name")}${addAttribute(variant.id, "value")}${addAttribute(!isVariable, "disabled")}> ${renderComponent($$result, "FormField", $$FormField, {
			"label": t("Size / option name"),
			"required": true,
			"error": fieldError(nameField),
			"errorId": `product-${nameField.replaceAll(".", "-")}-error`
		}, { "default": ($$result) => renderTemplate` <input data-variant-name${addAttribute(`variants[${index}][name]`, "name")}${addAttribute(variant.name, "value")} maxlength="100" required${addAttribute(!isVariable, "disabled")}${addAttribute(t("e.g. Small"), "placeholder")}${addAttribute(`${inputClass}${fieldHasError(nameField) ? " border-error focus:border-error focus:ring-error/20" : ""}`, "class")}${spreadAttributes(fieldErrorProps(nameField))}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
			"label": t("Price (BDT)"),
			"required": true,
			"error": fieldError(priceField),
			"errorId": `product-${priceField.replaceAll(".", "-")}-error`
		}, { "default": ($$result) => renderTemplate` <input data-variant-price${addAttribute(`variants[${index}][price]`, "name")} type="number" step="0.01" min="0" required${addAttribute(!isVariable, "disabled")}${addAttribute(variant.price, "value")} placeholder="320"${addAttribute(`${inputClass}${fieldHasError(priceField) ? " border-error focus:border-error focus:ring-error/20" : ""}`, "class")}${spreadAttributes(fieldErrorProps(priceField))}> ` })} <div class="flex items-end"> <button type="button"${addAttribute(buttonSmallSecondaryClass, "class")} data-remove-variant${addAttribute(variantRows.length <= 2, "disabled")}> ${t("Remove size")} </button> </div> </div>`;
	})} </div> <template data-variant-template>${templateEnter($$result)} <div class="grid gap-3 rounded-sm border border-hairline bg-canvas p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" data-variant-row> <input type="hidden" data-variant-id disabled> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Size / option name"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input data-variant-name maxlength="100" required disabled${addAttribute(t("e.g. Small"), "placeholder")}${addAttribute(inputClass, "class")}> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Price (BDT)"),
		"required": true
	}, { "default": ($$result) => renderTemplate` <input data-variant-price type="number" step="0.01" min="0" required disabled placeholder="320"${addAttribute(inputClass, "class")}> ` })} <div class="flex items-end"> <button type="button"${addAttribute(buttonSmallSecondaryClass, "class")} data-remove-variant disabled> ${t("Remove size")} </button> </div> </div> ${templateExit($$result)}</template> </section> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Description"),
		"class": "block text-sm md:col-span-2",
		"error": fieldError("description"),
		"errorId": "product-description-error"
	}, { "default": ($$result) => renderTemplate` <textarea name="description" rows="3"${addAttribute(t("Describe the dish"), "placeholder")}${addAttribute(fieldClass("description"), "class")}${spreadAttributes(fieldErrorProps("description"))}>${oldValues.description ?? product?.description ?? ""}</textarea> ` })} ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Display order"),
		"error": fieldError("sort_order"),
		"errorId": "product-sort_order-error"
	}, { "default": ($$result) => renderTemplate` <input name="sort_order" type="number" min="0"${addAttribute(oldValues.sort_order ?? product?.sort_order ?? defaultSortOrder, "value")}${addAttribute(fieldClass("sort_order"), "class")}${spreadAttributes(fieldErrorProps("sort_order"))}> ` })} <div class="pt-7 text-sm text-body"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Available for ordering"),
		"layout": "inline",
		"controlFirst": true,
		"class": "flex items-center gap-2",
		"labelClass": "text-sm text-body",
		"error": fieldError("is_available"),
		"errorId": "product-is_available-error"
	}, { "default": ($$result) => renderTemplate` <input type="checkbox" name="is_available"${addAttribute(oldValues.is_available !== void 0 ? oldValues.is_available === "1" : product ? product.is_available : true, "checked")}${addAttribute(fieldHasError("is_available") ? "border-error focus:border-error focus:ring-error/20" : "", "class")}${spreadAttributes(fieldErrorProps("is_available"))}> ` })} </div> <div class="grid gap-4 md:col-span-2 md:grid-cols-2"> <section> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Main image"),
		"class": "block text-sm",
		"hint": `${t("JPG, PNG or WebP up to 5 MB.")} ${imageLimitHint}`,
		"error": fieldError("image"),
		"errorId": "product-main-image-error"
	}, { "default": ($$result) => renderTemplate` <input name="image" type="file" accept="image/*" id="product-main-image" data-main-image${addAttribute(t("Main image preview"), "data-preview-alt")}${addAttribute(primaryImage ? "true" : "false", "data-existing-main-image")}${addAttribute(fieldError("image") ? "true" : void 0, "data-server-invalid")}${addAttribute(imageLimitHint, "data-limit-message")}${addAttribute(`${fieldClass("image")}${fieldError("image") ? " border-error focus:border-error focus:ring-error/20" : ""}`, "class")}${addAttribute(fieldError("image") ? "true" : void 0, "aria-invalid")}${addAttribute(fieldError("image") ? "product-main-image-error product-images-limit-error" : "product-images-limit-error", "aria-describedby")}> ` })} <div data-main-image-preview class="mt-3 flex flex-wrap items-center gap-3"> ${primaryImage && renderTemplate`<div class="flex flex-col gap-2 rounded-sm border border-hairline bg-canvas p-2"> <img${addAttribute(`/storage/${primaryImage.image_path}`, "src")}${addAttribute(`${t("Main image preview")} · ${product?.name ?? ""}`, "alt")} width="96" height="96" class="h-24 w-24 rounded-sm border border-hairline object-cover"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Remove main image"),
		"layout": "inline",
		"controlFirst": true,
		"class": "flex items-center gap-2 text-sm text-body",
		"labelClass": "text-sm text-body",
		"error": fieldError("remove_image"),
		"errorId": "product-remove-main-image-error"
	}, { "default": ($$result) => renderTemplate` <input type="checkbox" name="remove_image" data-remove-main-image${addAttribute(fieldError("remove_image") ? "true" : void 0, "aria-invalid")}${addAttribute(fieldError("remove_image") ? "product-remove-main-image-error" : void 0, "aria-describedby")}> ` })} </div>`} <div data-selected-main-preview class="flex flex-wrap gap-3" aria-live="polite"></div> </div> </section> <section${addAttribute(!canUseProductGallery, "hidden")}> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Gallery images"),
		"class": "block text-sm",
		"hint": `${t("JPG, PNG or WebP up to 5 MB.")} ${imageLimitHint}`,
		"error": fieldError("images") ?? (error && (errorField?.startsWith("images.") || errorField === "remove_images" || errorField?.startsWith("remove_images.")) ? t(error) : void 0),
		"errorId": "product-gallery-images-error"
	}, { "default": ($$result) => renderTemplate` <input name="images[]" type="file" accept="image/*" multiple id="product-gallery-images" data-gallery-images${addAttribute(t("Gallery image preview"), "data-preview-alt")}${addAttribute(maxImagesPerProduct, "data-max-images")}${addAttribute(existingImageCount, "data-existing-images")}${addAttribute(galleryImages.length, "data-existing-gallery-images")}${addAttribute(isGalleryImageFieldError ? "true" : void 0, "data-server-invalid")}${addAttribute(imageLimitHint, "data-limit-message")}${addAttribute(`${fieldClass("images")}${isGalleryImageFieldError ? " border-error focus:border-error focus:ring-error/20" : ""}`, "class")}${addAttribute(isGalleryImageFieldError ? "true" : void 0, "aria-invalid")}${addAttribute(isGalleryImageFieldError ? "product-gallery-images-error product-images-limit-error" : "product-images-limit-error", "aria-describedby")}> ` })} <div data-gallery-image-preview class="mt-3 flex flex-wrap gap-3"> ${galleryImages.map((image) => renderTemplate`<div class="flex flex-col gap-2 rounded-sm border border-hairline bg-canvas p-2"> <img${addAttribute(`/storage/${image.image_path}`, "src")}${addAttribute(`${t("Gallery image preview")} · ${product?.name ?? ""}`, "alt")} width="96" height="96" class="h-24 w-24 rounded-sm border border-hairline object-cover"> ${renderComponent($$result, "FormField", $$FormField, {
		"label": t("Remove image"),
		"layout": "inline",
		"controlFirst": true,
		"class": "flex items-center gap-2 text-sm text-body",
		"labelClass": "text-sm text-body",
		"error": fieldError("remove_images"),
		"errorId": `product-remove-gallery-image-${image.id}-error`
	}, { "default": ($$result) => renderTemplate` <input type="checkbox" name="remove_images[]"${addAttribute(image.id ?? "", "value")} data-remove-gallery-image${addAttribute(fieldError("remove_images") ? "true" : void 0, "aria-invalid")}${addAttribute(fieldError("remove_images") ? `product-remove-gallery-image-${image.id}-error` : void 0, "aria-describedby")}> ` })} </div>`)} <div data-selected-gallery-preview class="flex flex-wrap gap-3" aria-live="polite"></div> </div> </section> <p id="product-images-limit-error" data-image-limit-error class="mt-1.5 text-xs text-error md:col-span-2" role="alert" hidden></p> <p id="product-images-duplicate-error" data-image-duplicate-error class="mt-1.5 text-xs text-error md:col-span-2" role="alert" hidden></p> </div> </div> <div class="mt-6 flex flex-wrap items-center gap-2 border-t border-hairline pt-5"> <button${addAttribute(buttonPrimaryClass, "class")}>${isEdit ? t("Save changes") : t("Add product")}</button> <a${addAttribute(cancelHref, "href")}${addAttribute(buttonSecondaryClass, "class")}>${t("Cancel")}</a> </div> </form>${renderScript($$result, "/src/components/ProductForm.astro?astro&type=script&index=0&lang.ts")}`;
}, "/src/components/ProductForm.astro", void 0);
export { $$ProductForm as t };

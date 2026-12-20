'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { apiFetch } from '@/lib/api';

function restaurantId(form: FormData): string {
  const id = String(form.get('restaurant_id') || '');
  if (!id) throw new Error('Missing restaurant.');
  return id;
}

export async function createCategory(form: FormData) {
  const rid = restaurantId(form);
  const { status, body } = await apiFetch(`/restaurants/${rid}/menu-categories`, {
    method: 'POST',
    body: JSON.stringify({
      name: String(form.get('name') || ''),
      description: String(form.get('description') || '') || null,
      sort_order: Number(form.get('sort_order') || 0),
      is_active: form.get('is_active') === 'on',
    }),
  });
  revalidatePath(`/dashboard/menu?restaurant=${rid}`);
  if (status < 200 || status >= 300) {
    redirect(`/dashboard/menu?restaurant=${rid}&error=${encodeURIComponent(body.errors?.[0]?.message || 'Could not create category.')}`);
  }
}

export async function createProduct(form: FormData) {
  const rid = restaurantId(form);
  const payload = new FormData();
  payload.set('menu_category_id', String(form.get('menu_category_id') || ''));
  payload.set('name', String(form.get('name') || ''));
  payload.set('description', String(form.get('description') || '') || '');
  payload.set('price', String(form.get('price') || ''));
  payload.set('sort_order', String(form.get('sort_order') || 0));
  payload.set('is_available', form.get('is_available') === 'on' ? '1' : '0');
  const image = form.get('image');
  if (image instanceof File && image.size > 0) payload.set('image', image);

  const { status, body } = await apiFetch(`/restaurants/${rid}/menu-products`, { method: 'POST', body: payload });
  revalidatePath(`/dashboard/menu?restaurant=${rid}`);
  if (status < 200 || status >= 300) {
    redirect(`/dashboard/menu?restaurant=${rid}&error=${encodeURIComponent(body.errors?.[0]?.message || 'Could not create product.')}`);
  }
}

export async function deleteCategory(form: FormData) {
  const rid = restaurantId(form);
  const id = String(form.get('id') || '');
  await apiFetch(`/restaurants/${rid}/menu-categories/${id}`, { method: 'DELETE' });
  revalidatePath(`/dashboard/menu?restaurant=${rid}`);
}

export async function deleteProduct(form: FormData) {
  const rid = restaurantId(form);
  const id = String(form.get('id') || '');
  await apiFetch(`/restaurants/${rid}/menu-products/${id}`, { method: 'DELETE' });
  revalidatePath(`/dashboard/menu?restaurant=${rid}`);
}

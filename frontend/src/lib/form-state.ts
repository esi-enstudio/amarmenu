import type { AstroCookies } from 'astro';

const COOKIE_NAME = 'amarmenu_form_state';
const MAX_AGE_SECONDS = 300;

type StoredFormState = {
  form: string;
  values: Record<string, string>;
};

function normalizeValues(values: Record<string, unknown>): Record<string, string> {
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === 'string') normalized[key] = value;
    else if (typeof value === 'number' || typeof value === 'boolean') normalized[key] = String(value);
  }
  return normalized;
}

export function stashFormState(
  cookies: AstroCookies,
  form: string,
  values: Record<string, unknown>,
): void {
  const payload: StoredFormState = { form, values: normalizeValues(values) };
  cookies.set(COOKIE_NAME, JSON.stringify(payload), {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: import.meta.env.PROD,
    maxAge: MAX_AGE_SECONDS,
  });
}

export function consumeFormState(cookies: AstroCookies, form: string): Record<string, string> {
  const raw = cookies.get(COOKIE_NAME)?.value;
  if (!raw) return {};
  cookies.delete(COOKIE_NAME, { path: '/' });

  try {
    const parsed = JSON.parse(raw) as Partial<StoredFormState>;
    if (parsed.form !== form || !parsed.values || typeof parsed.values !== 'object') return {};
    return normalizeValues(parsed.values);
  } catch {
    return {};
  }
}

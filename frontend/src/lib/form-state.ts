import type { AstroSession } from 'astro';

const SESSION_KEY_PREFIX = 'amarmenu_form_state:';
const MAX_AGE_SECONDS = 300;

type StoredFormState = {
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
  session: AstroSession | undefined,
  form: string,
  values: Record<string, unknown>,
): void {
  if (!session) {
    throw new Error('Astro sessions are required to preserve form values.');
  }

  const payload: StoredFormState = { values: normalizeValues(values) };
  session.set(`${SESSION_KEY_PREFIX}${form}`, payload, { ttl: MAX_AGE_SECONDS });
}

export async function consumeFormState(
  session: AstroSession | undefined,
  form: string,
): Promise<Record<string, string>> {
  if (!session) {
    throw new Error('Astro sessions are required to restore form values.');
  }

  const key = `${SESSION_KEY_PREFIX}${form}`;
  const stored = await session.get<StoredFormState>(key);
  if (!stored) return {};

  session.delete(key);
  if (!stored.values || typeof stored.values !== 'object') return {};
  return normalizeValues(stored.values);
}

import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';
import { stashFormState } from '../../../lib/form-state';

const FIELDS = [
  'bkash_number',
  'nagad_number',
  'bank_name',
  'bank_account_name',
  'bank_account_number',
  'bank_branch',
  'payment_instructions',
] as const;

function redirectTo(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

function errorRedirect(message: string, field?: string): Response {
  const params = new URLSearchParams({ error: message });
  if (field) params.set('error_field', field);
  return redirectTo(`/platform-admin/settings?${params.toString()}`);
}

export const POST: APIRoute = async ({ request, cookies }) => {
  const form = await request.formData();
  const intent = String(form.get('intent') || '');

  if (intent !== 'update_settings') {
    return errorRedirect('Unknown action.');
  }

  const submittedValues: Record<string, string> = {};
  for (const field of FIELDS) {
    submittedValues[field] = String(form.get(field) || '').trim();
  }

  const payload = Object.fromEntries(
    FIELDS.map((field) => [field, submittedValues[field] === '' ? null : submittedValues[field]]),
  );

  const { status, body } = await apiFetch(cookies, '/platform/settings', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

  if (status < 200 || status >= 300) {
    stashFormState(cookies, 'platform_settings', submittedValues);
    const firstError = body.errors?.[0];
    return errorRedirect(firstError?.message || 'Could not save payment accounts.', firstError?.field);
  }

  return redirectTo(`/platform-admin/settings?notice=${encodeURIComponent('Payment receiving accounts updated.')}`);
};

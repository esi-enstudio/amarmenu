import type { APIRoute } from 'astro';
import { apiFetch } from '../../../lib/api';
import { stashFormState } from '../../../lib/form-state';

const PAYMENT_FIELDS = [
  'bkash_number',
  'nagad_number',
  'bank_name',
  'bank_account_name',
  'bank_account_number',
  'bank_branch',
  'routing_number',
  'payment_instructions',
] as const;

type Section = 'payment' | 'onboarding' | 'billing';

const NOTICES: Record<Section, string> = {
  payment: 'Payment receiving accounts updated.',
  onboarding: 'Restaurant onboarding defaults updated.',
  billing: 'Support settings updated.',
};

function redirectTo(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path } });
}

function errorRedirect(message: string, section: Section, field?: string): Response {
  const params = new URLSearchParams({ error: message, error_section: section });
  if (field) params.set('error_field', field);
  return redirectTo(`/platform-admin/settings?${params.toString()}`);
}

function trimmed(form: FormData, field: string): string {
  return String(form.get(field) ?? '').trim();
}

export const POST: APIRoute = async ({ request, cookies, session }) => {
  const form = await request.formData();
  const intent = String(form.get('intent') || '');

  let section: Section;
  let payload: Record<string, unknown>;
  let submittedValues: Record<string, string>;

  if (intent === 'update_settings') {
    section = 'payment';
    submittedValues = {};
    for (const field of PAYMENT_FIELDS) {
      const value = form.get(field);
      submittedValues[field] = typeof value === 'string' ? value : '';
    }
    payload = Object.fromEntries(
      PAYMENT_FIELDS.map((field) => {
        const value = submittedValues[field].trim();
        return [field, value === '' ? null : value];
      }),
    );
  } else if (intent === 'update_onboarding') {
    section = 'onboarding';
    const requireManualApproval = form.get('require_manual_approval') === 'on';
    submittedValues = {
      require_manual_approval: requireManualApproval ? '1' : '0',
      default_subscription_plan_id: trimmed(form, 'default_subscription_plan_id'),
      default_currency: trimmed(form, 'default_currency').toUpperCase(),
      default_timezone: trimmed(form, 'default_timezone'),
    };
    payload = {
      require_manual_approval: requireManualApproval,
      default_subscription_plan_id: submittedValues.default_subscription_plan_id || null,
      default_currency: submittedValues.default_currency,
      default_timezone: submittedValues.default_timezone,
    };
  } else if (intent === 'update_billing') {
    section = 'billing';
    submittedValues = { support_email: trimmed(form, 'support_email') };
    payload = { support_email: submittedValues.support_email || null };
  } else {
    return errorRedirect('Unknown action.', 'payment');
  }

  try {
    const { status, body } = await apiFetch(cookies, '/platform/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });

    if (status < 200 || status >= 300) {
      stashFormState(session, 'platform_settings', submittedValues);
      const firstError = body.errors?.[0];
      return errorRedirect(firstError?.message || 'Could not save platform settings.', section, firstError?.field);
    }
  } catch {
    stashFormState(session, 'platform_settings', submittedValues);
    return errorRedirect('Could not save platform settings.', section);
  }

  return redirectTo(`/platform-admin/settings?notice=${encodeURIComponent(NOTICES[section])}`);
};

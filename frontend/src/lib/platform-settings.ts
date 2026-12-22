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

type PaymentField = (typeof PAYMENT_FIELDS)[number];
type PaymentValues = Partial<Record<PaymentField, string | null>>;
export const PAYMENT_INSTRUCTIONS_LIMIT = 2000;

export function canSavePaymentAccounts(
  currentSettings: PaymentValues,
  submittedValues: PaymentValues,
): boolean {
  return PAYMENT_FIELDS.some(
    (field) => Boolean(currentSettings[field]?.trim() || submittedValues[field]?.trim()),
  );
}

export function filterSettingsInput(value: string, filter: 'digits' | 'letters'): string {
  if (filter === 'digits') {
    return value.replace(/[^0-9]/g, '');
  }

  return value.replace(/[^a-z]/gi, '').toUpperCase();
}

export function getPaymentInstructionsStatus(value: string): { count: number; exceeded: boolean } {
  const count = Array.from(value).length;
  return { count, exceeded: count > PAYMENT_INSTRUCTIONS_LIMIT };
}

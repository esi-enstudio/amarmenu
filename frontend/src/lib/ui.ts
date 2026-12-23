import { translate, type Locale } from './i18n';

export const inputClass =
  'w-full rounded-sm border border-hairline bg-elevated px-3 py-2 text-sm text-ink placeholder:text-faint transition-colors focus:border-link focus:outline-none focus:ring-2 focus:ring-link-soft';

export const buttonPrimaryClass =
  'inline-flex h-9 items-center justify-center gap-2 rounded-sm bg-primary px-3.5 text-sm font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none';

export const buttonSecondaryClass =
  'inline-flex h-9 items-center justify-center gap-2 rounded-sm border border-hairline bg-elevated px-3.5 text-sm font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none';

export const buttonSmallPrimaryClass =
  'inline-flex h-7 items-center justify-center gap-1.5 rounded-sm bg-primary px-2.5 text-xs font-medium text-on-primary cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-primary-hover motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none';

export const buttonSmallSecondaryClass =
  'inline-flex h-7 items-center justify-center gap-1.5 rounded-sm border border-hairline bg-elevated px-2.5 text-xs font-medium text-ink cursor-pointer transition-[background-color,scale] duration-150 ease-out hover:bg-hairline-soft motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none';

export const buttonSmallDangerClass =
  'inline-flex h-7 items-center justify-center gap-1.5 rounded-sm border border-error/20 bg-error/5 px-2.5 text-xs font-medium text-error cursor-pointer transition-[background-color,border-color,color,scale] duration-150 ease-out hover:border-error/30 hover:bg-error/10 hover:text-error-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error/20 motion-safe:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none';

export type Tone = 'positive' | 'warning' | 'danger' | 'neutral';

export const pillClass = 'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize';

export function pillToneClass(tone: Tone): string {
  if (tone === 'positive') return 'border-link/20 bg-link-soft/40 text-link-deep';
  if (tone === 'warning') return 'border-warning/30 bg-warning-soft text-warning-deep';
  if (tone === 'danger') return 'border-error/20 bg-error/5 text-error';
  return 'border-hairline bg-canvas text-body';
}

export function statusTone(status: string): Tone {
  const value = status.toLowerCase();
  if (['pending', 'placed', 'invited', 'preparing', 'trial', 'review'].includes(value)) return 'warning';
  if (
    ['active', 'available', 'ready', 'served', 'completed', 'verified', 'approved', 'paid', 'open'].includes(value)
  ) {
    return 'positive';
  }
  if (['cancelled', 'rejected', 'suspended', 'unavailable', 'inactive', 'failed'].includes(value)) return 'danger';
  return 'neutral';
}

export function humanize(value: string): string {
  return value.replaceAll('_', ' ').replaceAll('-', ' ').toLowerCase();
}

export function orderStatusLabel(status: string): string {
  if (status === 'placed') return 'Placed';
  if (status === 'confirmed') return 'Confirmed';
  if (status === 'preparing') return 'Preparing';
  if (status === 'ready') return 'Ready';
  if (status === 'served') return 'Served';
  if (status === 'completed') return 'Completed';
  if (status === 'rejected') return 'Rejected';
  if (status === 'cancelled') return 'Cancelled';
  return status;
}

export function roleLabel(role: string): string {
  if (role === 'owner') return 'Owner';
  if (role === 'manager') return 'Manager';
  if (role === 'cashier') return 'Cashier';
  if (role === 'waiter') return 'Waiter';
  if (role === 'kitchen') return 'Kitchen';
  return role;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AM';
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function formatMoney(value: string | number, currency = 'BDT'): string {
  const amount = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(amount)) return `${currency} ${value}`;
  try {
    return new Intl.NumberFormat('en-BD', {
      style: 'currency',
      currency,
      currencyDisplay: 'code',
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-BD').format(value);
}

export function formatDateTime(value: string | null, opts: { dateStyle?: 'medium' | 'short'; timeStyle?: 'short' | 'medium' } = {}): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-BD', {
    dateStyle: opts.dateStyle ?? 'medium',
    timeStyle: opts.timeStyle ?? 'short',
    timeZone: 'Asia/Dhaka',
  }).format(new Date(value));
}

export function formatTime(value: string | null): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-BD', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Dhaka',
  }).format(new Date(value));
}

export function formatDate(value: string | null): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-BD', {
    dateStyle: 'medium',
    timeZone: 'Asia/Dhaka',
  }).format(new Date(value));
}

export function billingPeriodLabel(period: string): string {
  if (period === 'monthly') return '/ month';
  if (period === 'yearly') return '/ year';
  if (period === 'one_time') return 'one-time';
  return period;
}

export function paymentMethodLabel(method: string): string {
  if (method === 'bkash') return 'bKash';
  if (method === 'nagad') return 'Nagad';
  if (method === 'bank_transfer') return 'Bank transfer';
  return method;
}

export function planLimitLabel(value: number | null | undefined, noun: string, locale: Locale = 'en'): string {
  if (value === null || value === undefined) return translate(locale, 'Unlimited');
  if (locale === 'bn') return `${value} ${translate(locale, noun)}`;
  return `${value} ${translate(locale, noun)}${value === 1 ? '' : 's'}`;
}

export function todayRange(): { start: number; end: number } {
  const now = new Date();
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return { start, end: start + 24 * 60 * 60 * 1000 };
}

export function platformNotificationHref(type: string): string {
  if (type === 'restaurant.registered') {
    return '/platform-admin/restaurants?status=pending';
  }
  if (type === 'subscription_payment.submitted') {
    return '/platform-admin/payments';
  }
  return '/platform-admin';
}

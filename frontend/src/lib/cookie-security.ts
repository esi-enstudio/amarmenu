export function isSecureCookie(appOrigin: string | undefined, isProduction: boolean): boolean {
  if (isProduction) return true;
  if (!appOrigin) return false;

  return new URL(appOrigin).protocol === 'https:';
}

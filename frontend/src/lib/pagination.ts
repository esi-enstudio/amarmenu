export type CursorMeta = {
  per_page: number;
  next_cursor: string | null;
  prev_cursor: string | null;
  has_more: boolean;
};

export function parseCursorMeta(
  meta: Record<string, unknown> | null | undefined,
  fallbackPerPage = 20,
): CursorMeta {
  const raw = meta ?? {};
  const perPage = Number(raw.per_page ?? fallbackPerPage) || fallbackPerPage;
  const nextCursor = typeof raw.next_cursor === 'string' && raw.next_cursor ? raw.next_cursor : null;
  const prevCursor = typeof raw.prev_cursor === 'string' && raw.prev_cursor ? raw.prev_cursor : null;

  return {
    per_page: perPage,
    next_cursor: nextCursor,
    prev_cursor: prevCursor,
    has_more: nextCursor !== null,
  };
}

export function cursorHref(
  baseUrl: string,
  params: Record<string, string | null | undefined>,
  cursor: string,
  cursorKey = 'cursor',
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  search.set(cursorKey, cursor);
  return `${baseUrl}?${search.toString()}`;
}

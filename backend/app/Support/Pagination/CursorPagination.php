<?php

namespace App\Support\Pagination;

use Illuminate\Contracts\Pagination\CursorPaginator;
use Illuminate\Http\Request;
use Illuminate\Pagination\Cursor;
use UnexpectedValueException;

final class CursorPagination
{
    public const DEFAULT_PER_PAGE = 20;

    public const MAX_PER_PAGE = 100;

    public static function resolvePerPage(Request $request, int $default = self::DEFAULT_PER_PAGE, int $max = self::MAX_PER_PAGE): int
    {
        $default = max(1, min($default, $max));
        $raw = $request->query('per_page');

        if (! is_string($raw) && ! is_int($raw)) {
            return $default;
        }

        $value = filter_var($raw, FILTER_VALIDATE_INT);
        if ($value === false || $value < 1) {
            return $default;
        }

        return min($value, $max);
    }

    /**
     * Validate the cursor before it reaches Laravel so malformed cursors fall back
     * to the first page instead of causing a server error.
     *
     * @param  array<int, string>  $columns
     */
    public static function resolveCursor(Request $request, array $columns): ?string
    {
        $raw = $request->query('cursor');
        if (! is_string($raw) || $raw === '') {
            return null;
        }

        $cursor = Cursor::fromEncoded($raw);
        if (! $cursor instanceof Cursor) {
            $request->query->remove('cursor');

            return null;
        }

        foreach ($columns as $column) {
            try {
                $cursor->parameter($column);
            } catch (UnexpectedValueException) {
                $request->query->remove('cursor');

                return null;
            }
        }

        return $raw;
    }

    /**
     * @return array{per_page:int,next_cursor:string|null,prev_cursor:string|null,has_more:bool}
     */
    public static function meta(CursorPaginator $paginator): array
    {
        $nextCursor = $paginator->nextCursor()?->encode();
        $prevCursor = $paginator->previousCursor()?->encode();

        return [
            'per_page' => $paginator->perPage(),
            'next_cursor' => $nextCursor,
            'prev_cursor' => $prevCursor,
            'has_more' => $nextCursor !== null,
        ];
    }
}

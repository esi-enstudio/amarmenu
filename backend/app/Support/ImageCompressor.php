<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

final class ImageCompressor
{
    public const MAX_DIMENSION = 1600;

    public const JPEG_QUALITY = 78;

    public static function store(UploadedFile $file, string $directory): string
    {
        $realPath = $file->getRealPath();
        if (! is_string($realPath) || $realPath === '') {
            return (string) $file->store($directory, 'public');
        }

        $info = @getimagesize($realPath);
        if (! is_array($info) || $info[0] <= 0 || $info[1] <= 0) {
            return (string) $file->store($directory, 'public');
        }

        $width = (int) $info[0];
        $height = (int) $info[1];
        $mime = (string) ($info['mime'] ?? '');
        $scale = min(1, self::MAX_DIMENSION / max($width, $height));
        $targetWidth = max(1, (int) round($width * $scale));
        $targetHeight = max(1, (int) round($height * $scale));
        $originalMemoryLimit = self::memoryLimitBytes() >= 0 ? (string) ini_get('memory_limit') : null;
        self::ensureMemoryAvailable($width, $height, $targetWidth, $targetHeight, $mime);

        $source = false;
        $canvas = false;
        try {
            $source = self::decode($realPath, $mime);
            if (! $source instanceof \GdImage) {
                return (string) $file->store($directory, 'public');
            }

            $canvas = imagecreatetruecolor($targetWidth, $targetHeight);
            if (! $canvas instanceof \GdImage) {
                return (string) $file->store($directory, 'public');
            }

            $background = imagecolorallocate($canvas, 255, 255, 255);
            imagefill($canvas, 0, 0, $background === false ? 0 : $background);
            imagecopyresampled($canvas, $source, 0, 0, 0, 0, $targetWidth, $targetHeight, $width, $height);
            imagedestroy($source);
            $source = false;

            ob_start();
            imagejpeg($canvas, null, self::JPEG_QUALITY);
            $jpeg = ob_get_clean();
            imagedestroy($canvas);
            $canvas = false;

            $path = trim($directory, '/').'/'.Str::uuid()->toString().'.jpg';
            Storage::disk('public')->put($path, is_string($jpeg) ? $jpeg : '');

            return $path;
        } finally {
            if ($source instanceof \GdImage) {
                imagedestroy($source);
            }
            if ($canvas instanceof \GdImage) {
                imagedestroy($canvas);
            }
            if ($originalMemoryLimit !== null) {
                @ini_set('memory_limit', $originalMemoryLimit);
            }
        }
    }

    private static function decode(string $path, string $mime): \GdImage|false
    {
        return match ($mime) {
            'image/jpeg' => @imagecreatefromjpeg($path),
            'image/png' => @imagecreatefrompng($path),
            'image/gif' => @imagecreatefromgif($path),
            'image/webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($path) : false,
            'image/bmp' => function_exists('imagecreatefrombmp') ? @imagecreatefrombmp($path) : false,
            default => (static function () use ($path): \GdImage|false {
                $contents = @file_get_contents($path);

                return is_string($contents) ? @imagecreatefromstring($contents) : false;
            })(),
        };
    }

    private static function ensureMemoryAvailable(int $width, int $height, int $targetWidth, int $targetHeight, string $mime): void
    {
        $limit = self::memoryLimitBytes();
        if ($limit < 0) {
            return;
        }

        $bytesPerPixel = $mime === 'image/jpeg' ? 5 : 8;
        $required = memory_get_usage(true)
            + ($width * $height * $bytesPerPixel)
            + ($targetWidth * $targetHeight * 4)
            + (32 * 1024 * 1024);

        if ($required <= $limit) {
            return;
        }

        $megabytes = (int) ceil($required / 1024 / 1024);
        @ini_set('memory_limit', $megabytes.'M');
    }

    private static function memoryLimitBytes(): int
    {
        $value = trim((string) ini_get('memory_limit'));
        if ($value === '' || $value === '-1') {
            return -1;
        }

        if (preg_match('/^(\d+)([KMG]?)$/i', $value, $matches) !== 1) {
            return -1;
        }

        $bytes = (int) $matches[1];

        return match (strtoupper($matches[2])) {
            'G' => $bytes * 1024 * 1024 * 1024,
            'M' => $bytes * 1024 * 1024,
            'K' => $bytes * 1024,
            default => $bytes,
        };
    }
}

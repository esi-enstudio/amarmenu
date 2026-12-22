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
        $contents = @file_get_contents($file->getRealPath());
        $source = is_string($contents) ? @imagecreatefromstring($contents) : false;

        if ($source === false) {
            return (string) $file->store($directory, 'public');
        }

        $width = imagesx($source);
        $height = imagesy($source);
        $scale = min(1, self::MAX_DIMENSION / max($width, $height));
        $targetWidth = max(1, (int) round($width * $scale));
        $targetHeight = max(1, (int) round($height * $scale));

        $canvas = imagecreatetruecolor($targetWidth, $targetHeight);
        $background = imagecolorallocate($canvas, 255, 255, 255);
        imagefill($canvas, 0, 0, $background === false ? 0 : $background);
        imagecopyresampled($canvas, $source, 0, 0, 0, 0, $targetWidth, $targetHeight, $width, $height);

        ob_start();
        imagejpeg($canvas, null, self::JPEG_QUALITY);
        $jpeg = ob_get_clean();

        imagedestroy($canvas);
        imagedestroy($source);

        $path = trim($directory, '/').'/'.Str::uuid()->toString().'.jpg';
        Storage::disk('public')->put($path, is_string($jpeg) ? $jpeg : '');

        return $path;
    }
}

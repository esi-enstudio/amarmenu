<?php

namespace Tests\Feature;

use App\Support\ImageCompressor;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Tests\TestCase;

class ImageCompressorTest extends TestCase
{
    public function test_large_dimension_png_is_compressed_without_exhausting_the_default_memory_limit(): void
    {
        Storage::fake('public');
        $path = tempnam(sys_get_temp_dir(), 'amarmenu-image-');
        $this->assertIsString($path);
        file_put_contents($path, $this->png(4800, 4800));
        $originalLimit = (string) ini_get('memory_limit');

        try {
            $storedPath = ImageCompressor::store(
                new UploadedFile($path, 'large-menu.png', 'image/png', null, true),
                'restaurants/test/menu',
            );

            Storage::disk('public')->assertExists($storedPath);
            $this->assertSame($originalLimit, (string) ini_get('memory_limit'));

            $contents = Storage::disk('public')->get($storedPath);
            $this->assertIsString($contents);
            $dimensions = getimagesizefromstring($contents);
            $this->assertIsArray($dimensions);
            $this->assertSame(1600, $dimensions[0]);
            $this->assertSame(1600, $dimensions[1]);
        } finally {
            @unlink($path);
        }
    }

    private function png(int $width, int $height): string
    {
        $ihdr = pack('NNCCCCC', $width, $height, 8, 2, 0, 0, 0);
        $compressor = deflate_init(ZLIB_ENCODING_DEFLATE);
        if ($compressor === false) {
            throw new RuntimeException('Unable to initialize PNG compression.');
        }
        $row = "\x00".str_repeat("\x00", $width * 3);
        $pixels = '';
        for ($y = 0; $y < $height; $y++) {
            $chunk = deflate_add($compressor, $row, ZLIB_NO_FLUSH);
            if (! is_string($chunk)) {
                throw new RuntimeException('Unable to compress PNG row.');
            }
            $pixels .= $chunk;
        }
        $tail = deflate_add($compressor, '', ZLIB_FINISH);
        if (! is_string($tail)) {
            throw new RuntimeException('Unable to finish PNG compression.');
        }
        $pixels .= $tail;

        return "\x89PNG\r\n\x1a\n"
            .$this->pngChunk('IHDR', $ihdr)
            .$this->pngChunk('IDAT', $pixels)
            .$this->pngChunk('IEND', '');
    }

    private function pngChunk(string $type, string $data): string
    {
        return pack('N', strlen($data)).$type.$data.pack('N', crc32($type.$data));
    }
}

<?php

namespace App\Support;

use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;

final class ImageUpload
{
    public const MAX_KILOBYTES = 5120;

    public const MAX_SIZE_LABEL = '5 MB';

    /**
     * @return array<string, string>
     */
    public static function validationMessages(Request $request): array
    {
        $messages = [
            'image.max' => self::sizeLimitMessage(),
            'images.*.max' => self::sizeLimitMessage(),
            'logo.max' => self::sizeLimitMessage(),
            'cover.max' => self::sizeLimitMessage(),
        ];

        foreach (['image', 'logo', 'cover'] as $field) {
            $file = $request->file($field);
            if ($file instanceof UploadedFile && ! $file->isValid()) {
                $messages["{$field}.uploaded"] = self::errorMessage($file);
            }
        }

        $images = $request->file('images');
        if (is_array($images)) {
            foreach ($images as $index => $galleryImage) {
                if ($galleryImage instanceof UploadedFile && ! $galleryImage->isValid()) {
                    $messages["images.{$index}.uploaded"] = self::errorMessage($galleryImage);
                }
            }
        }

        return $messages;
    }

    public static function errorMessage(UploadedFile $file): string
    {
        return self::messageForError($file->getError());
    }

    public static function messageForError(int $error): string
    {
        return match ($error) {
            UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => self::sizeLimitMessage(),
            UPLOAD_ERR_PARTIAL => 'The image upload was interrupted. Please try again.',
            UPLOAD_ERR_NO_FILE => 'No image file was received.',
            UPLOAD_ERR_NO_TMP_DIR => 'The server cannot accept uploads right now because the temporary upload folder is missing.',
            UPLOAD_ERR_CANT_WRITE => 'The server could not save the uploaded image. Please try again.',
            UPLOAD_ERR_EXTENSION => 'The image upload was blocked by a server restriction.',
            default => 'The image could not be uploaded. Please try again.',
        };
    }

    private static function sizeLimitMessage(): string
    {
        return 'The image is too large. Maximum allowed size is '.self::MAX_SIZE_LABEL.'.';
    }
}

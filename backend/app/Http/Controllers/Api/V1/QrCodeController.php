<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\RestaurantTable;
use Endroid\QrCode\QrCode;
use Endroid\QrCode\Writer\SvgWriter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Response;

class QrCodeController extends Controller
{
    public function show(string $code): Response
    {
        $table = RestaurantTable::query()
            ->where('code', $code)
            ->where('is_active', true)
            ->whereHas('restaurant', fn (Builder $query): Builder => $query->active())
            ->firstOrFail();

        $url = rtrim((string) config('amarmenu.app_origin'), '/').'/t/'.$table->code;
        $svg = (new SvgWriter)->write(QrCode::create($url));

        return response($svg->getString())
            ->header('Content-Type', $svg->getMimeType());
    }
}

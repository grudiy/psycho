<?php

namespace Database\Seeders;

use App\Models\Label;
use App\Models\TherapySession;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class LabelSeeder extends Seeder
{
    public function run(): void
    {
        $colors = ['#216e4e', '#7f5f01', '#a54800', '#ae2e24', '#803fa5', '#0055cc', '#206a83'];
        $labelCount = Label::query()->count();

        TherapySession::query()->whereNotNull('tags')->each(function (TherapySession $session) use ($colors, &$labelCount): void {
            foreach ($session->tags ?? [] as $tag) {
                if (! is_string($tag) || ($name = trim($tag)) === '') {
                    continue;
                }

                $label = Label::query()->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])->first();

                if ($label !== null) {
                    continue;
                }

                Label::query()->create([
                    'id' => Str::random(10),
                    'name' => $name,
                    'color' => $colors[$labelCount % count($colors)],
                ]);
                $labelCount++;
            }
        });
    }
}

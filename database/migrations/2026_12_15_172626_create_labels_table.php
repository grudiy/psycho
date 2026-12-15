<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('labels', function (Blueprint $table) {
            $table->string('id', 10)->primary();
            $table->string('name', 40)->unique();
            $table->string('color', 7);
            $table->timestamps();
        });

        $colors = ['#216e4e', '#7f5f01', '#a54800', '#ae2e24', '#803fa5', '#0055cc', '#206a83'];
        $seenNames = [];

        foreach (DB::table('therapy_sessions')->whereNotNull('tags')->orderBy('id')->pluck('tags') as $storedTags) {
            $tags = is_array($storedTags) ? $storedTags : json_decode((string) $storedTags, true);

            foreach (is_array($tags) ? $tags : [] as $tag) {
                if (! is_string($tag) || ($name = trim($tag)) === '') {
                    continue;
                }

                $normalizedName = mb_strtolower($name);

                if (isset($seenNames[$normalizedName])) {
                    continue;
                }

                $seenNames[$normalizedName] = true;
                $now = now();

                DB::table('labels')->insert([
                    'id' => Str::random(10),
                    'name' => $name,
                    'color' => $colors[(count($seenNames) - 1) % count($colors)],
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('labels');
    }
};

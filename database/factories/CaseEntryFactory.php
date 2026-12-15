<?php

namespace Database\Factories;

use App\Models\CaseEntry;
use App\Models\ClientCase;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<CaseEntry>
 */
class CaseEntryFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'id' => Str::random(10),
            'client_case_id' => ClientCase::factory(),
            'therapy_session_id' => null,
            'type' => fake()->randomElement(['dream', 'drawing', 'note']),
            'title' => fake()->sentence(4),
            'content' => fake()->paragraph(),
            'tags' => [],
            'occurred_at' => now(),
        ];
    }
}

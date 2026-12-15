<?php

namespace Database\Factories;

use App\Models\ClientCase;
use App\Models\TherapySession;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<TherapySession>
 */
class TherapySessionFactory extends Factory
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
            'session_date' => fake()->dateTimeBetween('-1 year', 'now')->format('Y-m-d'),
            'summary' => fake()->paragraph(),
            'action_plan' => fake()->optional()->sentence(),
            'tags' => [],
        ];
    }
}

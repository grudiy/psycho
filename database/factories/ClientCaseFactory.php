<?php

namespace Database\Factories;

use App\Models\ClientCase;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<ClientCase>
 */
class ClientCaseFactory extends Factory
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
            'nickname' => fake()->unique()->firstName(),
            'gender' => fake()->randomElement(['Female', 'Male', 'Unspecified']),
            'birth_year' => fake()->numberBetween(1960, 2005),
            'intro' => fake()->sentence(),
        ];
    }
}

<?php

namespace Database\Factories;

use App\Models\Label;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Label>
 */
class LabelFactory extends Factory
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
            'name' => fake()->unique()->word(),
            'color' => fake()->randomElement(['#216e4e', '#7f5f01', '#a54800', '#ae2e24', '#803fa5', '#0055cc', '#206a83']),
        ];
    }
}

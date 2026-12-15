<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('client_cases', function (Blueprint $table): void {
            $table->string('id', 10)->primary();
            $table->string('nickname', 80);
            $table->string('gender', 40)->nullable();
            $table->unsignedSmallInteger('birth_year')->nullable();
            $table->string('intro', 500)->nullable();
            $table->timestamps();
            $table->index('nickname');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('client_cases');
    }
};

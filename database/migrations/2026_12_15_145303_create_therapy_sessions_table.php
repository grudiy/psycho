<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('therapy_sessions', function (Blueprint $table): void {
            $table->string('id', 10)->primary();
            $table->string('client_case_id', 10);
            $table->foreign('client_case_id')->references('id')->on('client_cases')->cascadeOnDelete();
            $table->date('session_date');
            $table->text('summary')->nullable();
            $table->text('action_plan')->nullable();
            $table->json('tags')->nullable();
            $table->timestamps();
            $table->index(['client_case_id', 'session_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('therapy_sessions');
    }
};

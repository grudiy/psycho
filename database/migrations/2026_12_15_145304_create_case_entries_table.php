<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('case_entries', function (Blueprint $table): void {
            $table->string('id', 10)->primary();
            $table->string('client_case_id', 10);
            $table->foreign('client_case_id')->references('id')->on('client_cases')->cascadeOnDelete();
            $table->string('therapy_session_id', 10)->nullable();
            $table->foreign('therapy_session_id')->references('id')->on('therapy_sessions')->nullOnDelete();
            $table->string('type', 30);
            $table->string('title', 160);
            $table->text('content')->nullable();
            $table->json('tags')->nullable();
            $table->timestamp('occurred_at')->nullable();
            $table->string('attachment_path')->nullable();
            $table->string('attachment_name')->nullable();
            $table->string('attachment_mime', 120)->nullable();
            $table->timestamps();
            $table->index(['client_case_id', 'occurred_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('case_entries');
    }
};

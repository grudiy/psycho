<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('session_attachments', function (Blueprint $table): void {
            $table->string('id', 10)->primary();
            $table->string('therapy_session_id', 10);
            $table->foreign('therapy_session_id')->references('id')->on('therapy_sessions')->cascadeOnDelete();
            $table->string('path');
            $table->string('name');
            $table->string('mime', 120);
            $table->timestamps();
            $table->index('therapy_session_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('session_attachments');
    }
};

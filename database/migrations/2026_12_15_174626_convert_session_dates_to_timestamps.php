<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::statement("ALTER TABLE therapy_sessions ALTER COLUMN session_date TYPE timestamp with time zone USING ((session_date + COALESCE(created_at::time, time '00:00:00')) AT TIME ZONE 'UTC')");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::statement("ALTER TABLE therapy_sessions ALTER COLUMN session_date TYPE date USING (session_date AT TIME ZONE 'UTC')::date");
    }
};

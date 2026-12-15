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
        $caseIds = $this->shortIdsFor('client_cases');
        $sessionIds = $this->shortIdsFor('therapy_sessions');
        $entryIds = $this->shortIdsFor('case_entries');

        Schema::table('therapy_sessions', function (Blueprint $table): void {
            $table->dropForeign(['client_case_id']);
        });

        Schema::table('case_entries', function (Blueprint $table): void {
            $table->dropForeign(['client_case_id']);
            $table->dropForeign(['therapy_session_id']);
        });

        foreach ($caseIds as $oldId => $newId) {
            DB::table('therapy_sessions')->where('client_case_id', $oldId)->update(['client_case_id' => $newId]);
            DB::table('case_entries')->where('client_case_id', $oldId)->update(['client_case_id' => $newId]);
        }

        foreach ($sessionIds as $oldId => $newId) {
            DB::table('case_entries')->where('therapy_session_id', $oldId)->update(['therapy_session_id' => $newId]);
        }

        $this->applyShortIds('client_cases', $caseIds);
        $this->applyShortIds('therapy_sessions', $sessionIds);
        $this->applyShortIds('case_entries', $entryIds);

        Schema::table('therapy_sessions', function (Blueprint $table): void {
            $table->foreign('client_case_id')->references('id')->on('client_cases')->cascadeOnDelete();
        });

        Schema::table('case_entries', function (Blueprint $table): void {
            $table->foreign('client_case_id')->references('id')->on('client_cases')->cascadeOnDelete();
            $table->foreign('therapy_session_id')->references('id')->on('therapy_sessions')->nullOnDelete();
        });
    }

    public function down(): void
    {
        // Shortened opaque identifiers cannot be expanded back to their original values.
    }

    /**
     * @return array<string, string>
     */
    private function shortIdsFor(string $table): array
    {
        $ids = DB::table($table)->pluck('id');
        $mapping = [];
        $usedIds = $ids->map(fn ($id): string => (string) $id)->all();

        foreach ($usedIds as $oldId) {
            do {
                $newId = Str::random(10);
            } while (in_array($newId, $usedIds, true) || in_array($newId, $mapping, true));

            $mapping[$oldId] = $newId;
        }

        return $mapping;
    }

    /**
     * @param  array<string, string>  $mapping
     */
    private function applyShortIds(string $table, array $mapping): void
    {
        foreach ($mapping as $oldId => $newId) {
            DB::table($table)->where('id', $oldId)->update(['id' => $newId]);
        }
    }
};

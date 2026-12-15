<?php

namespace App\Models;

use Database\Factories\CaseEntryFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['id', 'client_case_id', 'therapy_session_id', 'type', 'title', 'content', 'tags', 'occurred_at', 'attachment_path', 'attachment_name', 'attachment_mime'])]
class CaseEntry extends Model
{
    /** @use HasFactory<CaseEntryFactory> */
    use HasFactory;

    public $incrementing = false;

    protected $keyType = 'string';

    protected function casts(): array
    {
        return ['tags' => 'array', 'occurred_at' => 'datetime'];
    }

    public function clientCase(): BelongsTo
    {
        return $this->belongsTo(ClientCase::class);
    }

    public function session(): BelongsTo
    {
        return $this->belongsTo(TherapySession::class, 'therapy_session_id');
    }
}

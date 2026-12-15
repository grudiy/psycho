<?php

namespace App\Models;

use Database\Factories\TherapySessionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['id', 'client_case_id', 'session_date', 'summary', 'action_plan', 'tags'])]
class TherapySession extends Model
{
    /** @use HasFactory<TherapySessionFactory> */
    use HasFactory;

    public $incrementing = false;

    protected $keyType = 'string';

    public function getIdAttribute(string $value): string
    {
        return trim($value);
    }

    protected function casts(): array
    {
        return ['session_date' => 'datetime', 'tags' => 'array'];
    }

    public function clientCase(): BelongsTo
    {
        return $this->belongsTo(ClientCase::class);
    }

    public function entries(): HasMany
    {
        return $this->hasMany(CaseEntry::class);
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(SessionAttachment::class);
    }
}

<?php

namespace App\Models;

use Database\Factories\ClientCaseFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['id', 'nickname', 'gender', 'birth_year', 'intro', 'is_archived'])]
class ClientCase extends Model
{
    /** @use HasFactory<ClientCaseFactory> */
    use HasFactory;

    public $incrementing = false;

    protected $keyType = 'string';

    protected function casts(): array
    {
        return ['birth_year' => 'integer', 'is_archived' => 'boolean'];
    }

    public function sessions(): HasMany
    {
        return $this->hasMany(TherapySession::class);
    }

    public function entries(): HasMany
    {
        return $this->hasMany(CaseEntry::class);
    }
}

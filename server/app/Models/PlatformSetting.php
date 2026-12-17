<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PlatformSetting extends Model
{
    protected $primaryKey = 'key';
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'key',
        'value',
        'effective_from',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'effective_from' => 'date:Y-m-d',
        ];
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public static function getValue(string $key, mixed $default = null): mixed
    {
        $row = static::find($key);
        if (!$row) {
            return $default;
        }
        $decoded = json_decode($row->value, true);
        return json_last_error() === JSON_ERROR_NONE ? $decoded : $row->value;
    }

    public static function setValue(string $key, mixed $value, ?int $updatedBy = null, ?string $effectiveFrom = null): self
    {
        $serialized = is_array($value) ? json_encode($value) : (string) $value;
        return static::updateOrCreate(
            ['key' => $key],
            [
                'value' => $serialized,
                'updated_by' => $updatedBy,
                'effective_from' => $effectiveFrom ?? now()->toDateString(),
            ]
        );
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AppNotification extends Model
{
    protected $fillable = [
        'user_id',
        'channel',
        'title',
        'message',
        'meta',
        'is_read',
    ];

    protected function casts(): array
    {
        return [
            'meta' => 'array',
            'is_read' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public static function notifyUser(
        int $userId,
        string $title,
        string $message,
        string $channel = 'InApp',
        array $meta = []
    ): self {
        return static::create([
            'user_id' => $userId,
            'channel' => $channel,
            'title' => $title,
            'message' => $message,
            'meta' => $meta,
            'is_read' => false,
        ]);
    }
}

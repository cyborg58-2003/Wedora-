<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CalendarEntry extends Model
{
    public const STATE_FREE = 'Free';
    public const STATE_HELD = 'Held';
    public const STATE_BOOKED = 'Booked';
    public const STATE_BLOCKED = 'Blocked';

    protected $fillable = [
        'hall_id',
        'booking_id',
        'entry_date',
        'slot',
        'state',
        'block_reason',
    ];

    protected function casts(): array
    {
        return [
            'entry_date' => 'date:Y-m-d',
        ];
    }

    public function hall(): BelongsTo
    {
        return $this->belongsTo(Hall::class);
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }
}

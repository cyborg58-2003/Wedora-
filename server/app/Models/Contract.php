<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Contract extends Model
{
    protected $fillable = [
        'booking_id',
        'version',
        'file_path',
        'terms_snapshot',
        'cancellation_policy_snapshot',
        'accepted_at',
        'accepted_ip',
    ];

    protected function casts(): array
    {
        return [
            'cancellation_policy_snapshot' => 'array',
            'accepted_at' => 'datetime',
        ];
    }

    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }
}

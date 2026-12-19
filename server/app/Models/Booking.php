<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Booking extends Model
{
    public const STATUS_PENDING_PAYMENT = 'Pending Payment';
    public const STATUS_CONFIRMED = 'Confirmed';
    public const STATUS_EXPIRED = 'Expired';
    public const STATUS_CANCELLED = 'Cancelled';
    public const STATUS_COMPLETED = 'Completed';
    public const STATUS_DISPUTED = 'Disputed';

    protected $fillable = [
        'booking_code',
        'booking_group',
        'customer_id',
        'hall_id',
        'package_id',
        'event_date',
        'time_slot',
        'event_type',
        'menu_name',
        'guest_count',
        'venue_rent',
        'catering_cost',
        'extras_cost',
        'tax_amount',
        'total_amount',
        'advance_amount',
        'commission_rate',
        'platform_commission',
        'owner_share',
        'status',
        'hold_expires_at',
        'special_requests',
        'cancellation_reason',
        'confirmed_at',
        'cancelled_at',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'event_date' => 'date:Y-m-d',
            'venue_rent' => 'decimal:2',
            'catering_cost' => 'decimal:2',
            'extras_cost' => 'decimal:2',
            'tax_amount' => 'decimal:2',
            'total_amount' => 'decimal:2',
            'advance_amount' => 'decimal:2',
            'commission_rate' => 'decimal:2',
            'platform_commission' => 'decimal:2',
            'owner_share' => 'decimal:2',
            'hold_expires_at' => 'datetime',
            'confirmed_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'customer_id');
    }

    public function hall(): BelongsTo
    {
        return $this->belongsTo(Hall::class);
    }

    public function calendarEntry(): HasOne
    {
        return $this->hasOne(CalendarEntry::class);
    }

    public function contracts(): HasMany
    {
        return $this->hasMany(Contract::class)->orderByDesc('version');
    }

    public function latestContract(): HasOne
    {
        return $this->hasOne(Contract::class)->latestOfMany('version');
    }

    public function rescheduleRequests(): HasMany
    {
        return $this->hasMany(RescheduleRequest::class);
    }
}

<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class VendorProfile extends Model
{
    public const STATUS_REGISTERED = 'Registered';
    public const STATUS_SUBMITTED = 'Documents Submitted';
    public const STATUS_UNDER_REVIEW = 'Under Review';
    public const STATUS_APPROVED = 'Approved';
    public const STATUS_REJECTED = 'Rejected';
    public const STATUS_NEED_INFO = 'Need Info';
    public const STATUS_SUSPENDED = 'Suspended';

    protected $fillable = [
        'user_id',
        'legal_name',
        'business_name',
        'cnic',
        'contact_phone',
        'address',
        'city',
        'seating_capacity',
        'base_pricing',
        'facilities',
        'verification_status',
    ];

    protected function casts(): array
    {
        return [
            'cnic' => 'encrypted',
            'facilities' => 'array',
            'base_pricing' => 'decimal:2',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function verificationRequests(): HasMany
    {
        return $this->hasMany(VerificationRequest::class);
    }

    public function venues(): HasMany
    {
        return $this->hasMany(Venue::class);
    }

    public function isApproved(): bool
    {
        return $this->verification_status === self::STATUS_APPROVED;
    }
}

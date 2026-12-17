<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Venue extends Model
{
    use SoftDeletes;

    public const STATUS_DRAFT = 'Draft';
    public const STATUS_PENDING_VERIFICATION = 'Pending Verification';
    public const STATUS_ACTIVE = 'Active';
    public const STATUS_INACTIVE = 'Inactive';
    public const STATUS_SUSPENDED = 'Suspended';

    protected $fillable = [
        'vendor_profile_id',
        'name',
        'description',
        'address',
        'city',
        'latitude',
        'longitude',
        'facilities',
        'parking_info',
        'contact_phone',
        'terms',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'facilities' => 'array',
            'latitude' => 'decimal:7',
            'longitude' => 'decimal:7',
        ];
    }

    public function vendorProfile(): BelongsTo
    {
        return $this->belongsTo(VendorProfile::class);
    }

    public function photos(): HasMany
    {
        return $this->hasMany(VenuePhoto::class)->orderBy('sort_order');
    }

    public function halls(): HasMany
    {
        return $this->hasMany(Hall::class);
    }
}

<?php

namespace Database\Seeders;

use App\Models\AuditLog;
use App\Models\Booking;
use App\Models\CalendarEntry;
use App\Models\Contract;
use App\Models\Hall;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Models\VendorProfile;
use App\Models\Venue;
use App\Models\VenuePhoto;
use App\Models\VerificationRequest;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // 1. System Administrator (UC-01)
        $admin = User::updateOrCreate(
            ['email' => 'admin@wedora.pk'],
            [
                'name' => 'Wedora Super Admin',
                'phone' => '+923000000001',
                'password' => 'Admin1234',
                'role' => User::ROLE_ADMIN,
                'status' => User::STATUS_ACTIVE,
                'city' => 'Islamabad',
                'email_verified_at' => now(),
            ]
        );

        // 2. Default SRDS Platform Settings (M9 / M6)
        $defaults = [
            'commission_rate' => 10,
            'tax_rate' => 5,
            'advance_percent' => 25,
            'hold_minutes' => 30,
            'refund_tiers' => [
                '30_plus_days' => 80,
                '15_to_29_days' => 50,
                '7_to_14_days' => 25,
                'under_7_days' => 0,
            ],
        ];
        foreach ($defaults as $key => $value) {
            PlatformSetting::setValue($key, $value, $admin->id);
        }

        // 3. Approved Hall Owner + Venues + 3 Halls (M1 & M2)
        $owner = User::updateOrCreate(
            ['email' => 'owner@wedora.pk'],
            [
                'name' => 'Ahmed Raza',
                'phone' => '+923001234567',
                'password' => 'Owner1234',
                'role' => User::ROLE_OWNER,
                'status' => User::STATUS_ACTIVE,
                'city' => 'Wah Cantt',
                'email_verified_at' => now(),
            ]
        );

        $vendorProfile = VendorProfile::updateOrCreate(
            ['user_id' => $owner->id],
            [
                'legal_name' => 'Ahmed Raza',
                'business_name' => 'Al-Uroos Grand Venues',
                'cnic' => '37405-1234567-1',
                'contact_phone' => '+923001234567',
                'address' => 'GT Road, Luxury District, Wah Cantt',
                'city' => 'Wah Cantt',
                'seating_capacity' => 950,
                'base_pricing' => 240000,
                'facilities' => ['Central AC', 'Valet Parking', 'Bridal Suite', 'Backup Generator'],
                'verification_status' => VendorProfile::STATUS_APPROVED,
            ]
        );

        $venue = Venue::updateOrCreate(
            ['vendor_profile_id' => $vendorProfile->id, 'name' => 'Al-Uroos Grand Venue'],
            [
                'description' => 'Premier luxury marriage halls and marquees in Wah Cantt & Islamabad.',
                'address' => 'GT Road, Sector 4, Wah Cantt',
                'city' => 'Wah Cantt',
                'facilities' => ['Central AC', 'Valet Parking', 'Bridal Suite', 'Backup Generator'],
                'parking_info' => 'Valet parking for 300+ vehicles',
                'contact_phone' => '+923001234567',
                'terms' => '25% advance confirms date. Remaining balance due 7 days prior to event.',
                'status' => Venue::STATUS_ACTIVE,
            ]
        );

        if ($venue->photos()->count() < 3) {
            foreach ([1, 2, 3] as $order) {
                VenuePhoto::firstOrCreate(
                    ['venue_id' => $venue->id, 'sort_order' => $order],
                    [
                        'file_path' => '/images/wedora-hero.jpg',
                        'caption' => "Al-Uroos Gallery #{$order}",
                        'is_primary' => $order === 1,
                    ]
                );
            }
        }

        $hall1 = Hall::updateOrCreate(
            ['venue_id' => $venue->id, 'name' => 'Royal Grand Hall'],
            [
                'type' => 'Hall',
                'capacity' => 650,
                'base_price' => 240000,
                'description' => 'Crystal chandelier grand ballroom for weddings and receptions.',
                'working_slots' => ['day', 'evening'],
                'status' => Hall::STATUS_ACTIVE,
            ]
        );

        $hall2 = Hall::updateOrCreate(
            ['venue_id' => $venue->id, 'name' => 'Garden Paradise Marquee'],
            [
                'type' => 'Marquee',
                'capacity' => 950,
                'base_price' => 340000,
                'description' => 'Spacious luxury marquee with floral garden entrance.',
                'working_slots' => ['day', 'evening'],
                'status' => Hall::STATUS_ACTIVE,
            ]
        );

        Hall::updateOrCreate(
            ['venue_id' => $venue->id, 'name' => 'The Elite Courtyard Lawn'],
            [
                'type' => 'Lawn',
                'capacity' => 500,
                'base_price' => 195000,
                'description' => 'Open-air heritage lawn for Mehndi and evening celebrations.',
                'working_slots' => ['day', 'evening'],
                'status' => Hall::STATUS_ACTIVE,
            ]
        );

        // 4. Pending Vendor Verification Request (for M9 Admin Queue demo)
        $pendingOwner = User::updateOrCreate(
            ['email' => 'pending@wedora.pk'],
            [
                'name' => 'Tariq Mehmood',
                'phone' => '+923007654321',
                'password' => 'Owner1234',
                'role' => User::ROLE_OWNER,
                'status' => User::STATUS_PENDING_VERIFICATION,
                'city' => 'Rawalpindi',
                'email_verified_at' => now(),
            ]
        );

        $pendingProfile = VendorProfile::updateOrCreate(
            ['user_id' => $pendingOwner->id],
            [
                'legal_name' => 'Tariq Mehmood',
                'business_name' => 'Royal Events Marquee Co.',
                'cnic' => '37405-9876543-1',
                'contact_phone' => '+923007654321',
                'address' => 'Bahria Town Phase 7, Rawalpindi',
                'city' => 'Rawalpindi',
                'seating_capacity' => 800,
                'base_pricing' => 280000,
                'facilities' => ['Parking', 'AC', 'Catering', 'Decoration'],
                'verification_status' => VendorProfile::STATUS_SUBMITTED,
            ]
        );

        VerificationRequest::firstOrCreate(
            ['vendor_profile_id' => $pendingProfile->id, 'version' => 1],
            [
                'status' => VerificationRequest::STATUS_SUBMITTED,
                'submitted_at' => now()->subMinutes(15),
            ]
        );

        // 5. Verified Customer + Live Bookings & Calendar Entries (M6)
        $customer = User::updateOrCreate(
            ['email' => 'customer@wedora.pk'],
            [
                'name' => 'Ayesha Khan',
                'phone' => '+923009998877',
                'password' => 'Customer1234',
                'role' => User::ROLE_CUSTOMER,
                'status' => User::STATUS_ACTIVE,
                'city' => 'Wah Cantt',
                'email_verified_at' => now(),
            ]
        );

        $b1 = Booking::firstOrCreate(
            ['booking_code' => 'WED-8F92A1'],
            [
                'customer_id' => $customer->id,
                'hall_id' => $hall1->id,
                'event_date' => '2026-12-14',
                'time_slot' => 'evening',
                'guest_count' => 350,
                'venue_rent' => 240000,
                'catering_cost' => 360000,
                'extras_cost' => 0,
                'tax_amount' => 30000,
                'total_amount' => 630000,
                'advance_amount' => 157500,
                'commission_rate' => 10,
                'platform_commission' => 63000,
                'owner_share' => 567000,
                'status' => Booking::STATUS_CONFIRMED,
                'special_requests' => 'Ivory floral stage with warm gold lighting',
                'confirmed_at' => now()->subDays(2),
            ]
        );

        CalendarEntry::updateOrCreate(
            ['hall_id' => $hall1->id, 'entry_date' => '2026-12-14', 'slot' => 'evening'],
            ['state' => CalendarEntry::STATE_BOOKED, 'booking_id' => $b1->id]
        );

        Contract::firstOrCreate(
            ['booking_id' => $b1->id, 'version' => 1],
            [
                'file_path' => 'private/contracts/WED-8F92A1_v1.html',
                'terms_snapshot' => '25% advance confirms date. Remaining balance due 7 days prior to event.',
                'cancellation_policy_snapshot' => $defaults['refund_tiers'],
                'accepted_at' => now()->subDay(),
                'accepted_ip' => '127.0.0.1',
            ]
        );

        $b2 = Booking::firstOrCreate(
            ['booking_code' => 'WED-4B19C7'],
            [
                'customer_id' => $customer->id,
                'hall_id' => $hall2->id,
                'event_date' => '2026-12-20',
                'time_slot' => 'evening',
                'guest_count' => 450,
                'venue_rent' => 340000,
                'catering_cost' => 60000,
                'extras_cost' => 0,
                'tax_amount' => 20000,
                'total_amount' => 420000,
                'advance_amount' => 105000,
                'commission_rate' => 10,
                'platform_commission' => 42000,
                'owner_share' => 378000,
                'status' => Booking::STATUS_PENDING_PAYMENT,
                'hold_expires_at' => now()->addMinutes(30),
                'special_requests' => 'Corporate Gala Dinner setup',
            ]
        );

        CalendarEntry::updateOrCreate(
            ['hall_id' => $hall2->id, 'entry_date' => '2026-12-20', 'slot' => 'evening'],
            ['state' => CalendarEntry::STATE_HELD, 'booking_id' => $b2->id]
        );

        if (AuditLog::count() === 0) {
            AuditLog::record($admin->id, 'seed_platform_settings', 'PlatformSetting', null, null, ['commission_rate' => 10], 'Initial platform configuration', '127.0.0.1');
            AuditLog::record($admin->id, 'vendor_verification_decision', 'VendorProfile', $vendorProfile->id, ['status' => 'Submitted'], ['status' => 'Approved'], 'Verified CNIC & property deed', '127.0.0.1');
        }
    }
}

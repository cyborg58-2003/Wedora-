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

        // 3. Approved Hall Owner + Al Aroos Venue + Hall (M1 & M2)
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
                'business_name' => 'Al Aroos Grand Venue',
                'cnic' => '37405-1234567-1',
                'contact_phone' => '+923001234567',
                'address' => 'GT Road, Luxury District, Wah Cantt',
                'city' => 'Wah Cantt',
                'seating_capacity' => 800,
                'base_pricing' => 240000,
                'facilities' => ['Central AC', 'Valet Parking', 'Bridal Suite', 'Backup Generator'],
                'verification_status' => VendorProfile::STATUS_APPROVED,
            ]
        );

        $venue = Venue::updateOrCreate(
            ['vendor_profile_id' => $vendorProfile->id],
            [
                'name' => 'Al Aroos',
                'description' => 'Premier luxury marriage hall & banquet destination in Wah Cantt featuring crystal chandeliers, grand bridal suite, valet parking, and curated Pakistani wedding menus.',
                'address' => 'GT Road, Sector 4, Wah Cantt',
                'city' => 'Wah Cantt',
                'facilities' => ['Central AC', 'Valet Parking', 'Bridal Suite', 'Backup Generator', 'Floral Stage', 'Dedicated Catering'],
                'parking_info' => 'Valet parking for 300+ vehicles',
                'contact_phone' => '+923001234567',
                'terms' => '25% advance confirms date. Remaining balance due 7 days prior to event.',
                'status' => Venue::STATUS_ACTIVE,
            ]
        );

        $galleryPhotos = [
            1 => ['/images/wedora-hero.jpg', 'Al Aroos Grand Ballroom'],
            2 => ['https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80', 'Al Aroos Crystal Chandelier Hall'],
            3 => ['https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1200&q=80', 'Al Aroos Reception & Dining Setup'],
            4 => ['https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1200&q=80', 'Al Aroos Floral Stage & Lighting'],
        ];
        foreach ($galleryPhotos as $order => [$path, $caption]) {
            VenuePhoto::updateOrCreate(
                ['venue_id' => $venue->id, 'sort_order' => $order],
                [
                    'file_path' => $path,
                    'caption' => $caption,
                    'is_primary' => $order === 1,
                ]
            );
        }

        $hall1 = Hall::updateOrCreate(
            ['venue_id' => $venue->id, 'name' => 'Al Aroos Grand Hall'],
            [
                'type' => 'Hall',
                'capacity' => 800,
                'base_price' => 240000,
                'description' => 'Crystal chandelier grand ballroom for Mehndi, Baraat, Walima, and Birthday celebrations.',
                'working_slots' => ['day', 'evening'],
                'status' => Hall::STATUS_ACTIVE,
            ]
        );

        // Remove any other legacy demo halls under this venue
        Hall::where('venue_id', $venue->id)->where('id', '!=', $hall1->id)->forceDelete();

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
                'event_type' => 'Baraat',
                'menu_name' => 'Grand Baraat Dawat',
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

        if (AuditLog::count() === 0) {
            AuditLog::record($admin->id, 'seed_platform_settings', 'PlatformSetting', null, null, ['commission_rate' => 10], 'Initial platform configuration', '127.0.0.1');
            AuditLog::record($admin->id, 'vendor_verification_decision', 'VendorProfile', $vendorProfile->id, ['status' => 'Submitted'], ['status' => 'Approved'], 'Verified CNIC & property deed', '127.0.0.1');
        }
    }
}

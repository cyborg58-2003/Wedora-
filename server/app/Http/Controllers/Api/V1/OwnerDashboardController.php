<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Hall;
use App\Models\RescheduleRequest;
use App\Models\VendorProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OwnerDashboardController extends Controller
{
    /**
     * FR-2.1 — Owner private dashboard summary.
     */
    public function summary(Request $request): JsonResponse
    {
        $profile = $request->user()->vendorProfile;

        if (!$profile) {
            return response()->json([
                'verification_status' => VendorProfile::STATUS_REGISTERED,
                'venues_count' => 0,
                'halls_count' => 0,
                'upcoming_bookings_count' => 0,
                'pending_actions' => ['submit_verification' => true],
                'earnings_summary' => ['confirmed_owner_share' => 0, 'completed_owner_share' => 0],
                'venues' => [],
                'recent_bookings' => [],
            ]);
        }

        $venues = $profile->venues()->with(['photos', 'halls'])->latest()->get();
        $venueIds = $venues->pluck('id');
        $hallIds = $venues->flatMap(fn ($v) => $v->halls->pluck('id'));

        if ($hallIds->isEmpty()) {
            return response()->json([
                'verification_status' => $profile->verification_status,
                'venues_count' => $venueIds->count(),
                'halls_count' => 0,
                'upcoming_bookings_count' => 0,
                'pending_actions' => [
                    'verification_pending' => !$profile->isApproved(),
                    'pending_reschedules' => 0,
                ],
                'earnings_summary' => [
                    'currency' => 'PKR',
                    'confirmed_owner_share' => 0,
                    'completed_owner_share' => 0,
                ],
                'venues' => $venues,
                'recent_bookings' => [],
            ]);
        }

        $upcomingBookings = Booking::whereIn('hall_id', $hallIds)
            ->whereIn('status', [Booking::STATUS_PENDING_PAYMENT, Booking::STATUS_CONFIRMED])
            ->whereDate('event_date', '>=', now()->toDateString())
            ->count();

        $pendingReschedules = RescheduleRequest::whereIn(
            'booking_id',
            Booking::whereIn('hall_id', $hallIds)->pluck('id')
        )->where('status', RescheduleRequest::STATUS_PENDING)->count();

        $confirmedEarnings = (float) Booking::whereIn('hall_id', $hallIds)
            ->where('status', Booking::STATUS_CONFIRMED)
            ->sum('owner_share');

        $completedEarnings = (float) Booking::whereIn('hall_id', $hallIds)
            ->where('status', Booking::STATUS_COMPLETED)
            ->sum('owner_share');

        $recentBookings = Booking::with([
            'hall:id,venue_id,name',
            'customer:id,name',
        ])
            ->whereIn('hall_id', $hallIds)
            ->latest()
            ->limit(5)
            ->get();

        return response()->json([
            'verification_status' => $profile->verification_status,
            'venues_count' => $venueIds->count(),
            'halls_count' => $hallIds->count(),
            'upcoming_bookings_count' => $upcomingBookings,
            'pending_actions' => [
                'verification_pending' => !$profile->isApproved(),
                'pending_reschedules' => $pendingReschedules,
            ],
            'earnings_summary' => [
                'currency' => 'PKR',
                'confirmed_owner_share' => round($confirmedEarnings, 2),
                'completed_owner_share' => round($completedEarnings, 2),
            ],
            'venues' => $venues,
            'recent_bookings' => $recentBookings,
        ]);
    }

    /**
     * FR-2.9 — View owner's bookings with customer details and contracts.
     */
    public function bookings(Request $request): JsonResponse
    {
        $profile = $request->user()->vendorProfile;
        if (!$profile) {
            return response()->json(['data' => []]);
        }

        $hallIds = Hall::whereIn('venue_id', $profile->venues()->pluck('id'))->pluck('id');

        $query = Booking::with([
            'hall:id,venue_id,name,type,capacity',
            'hall.venue:id,name,city',
            'customer:id,name,email,phone',
            'latestContract',
            'rescheduleRequests',
        ])->whereIn('hall_id', $hallIds);

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        return response()->json($query->latest()->paginate(20));
    }
}

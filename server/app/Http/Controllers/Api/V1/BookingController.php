<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\CalendarEntry;
use App\Models\Contract;
use App\Models\Hall;
use App\Models\PlatformSetting;
use App\Models\RescheduleRequest;
use App\Services\BookingService;
use App\Services\ContractService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class BookingController extends Controller
{
    public function __construct(
        private readonly BookingService $bookingService,
        private readonly ContractService $contractService
    ) {}

    /**
     * FR-6.1 — Real-time hall calendar.
     */
    public function hallCalendar(Request $request, Hall $hall): JsonResponse
    {
        $validated = $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
        ]);

        $from = $validated['from'] ?? now()->toDateString();
        $to = $validated['to'] ?? now()->addDays(30)->toDateString();

        return response()->json([
            'hall_id' => $hall->id,
            'hall_name' => $hall->name,
            'from' => $from,
            'to' => $to,
            'slots' => $this->bookingService->getHallCalendar($hall, $from, $to),
        ]);
    }

    /**
     * Customer's bookings list.
     */
    public function myBookings(Request $request): JsonResponse
    {
        $bookings = Booking::with(['hall.venue', 'latestContract', 'rescheduleRequests'])
            ->where('customer_id', $request->user()->id)
            ->latest()
            ->paginate(20);

        return response()->json($bookings);
    }

    /**
     * FR-6.2, FR-6.3, FR-6.4 — Create a booking with temporary hold and slot lock.
     */
    public function store(Request $request): JsonResponse
    {
        if ($request->has('days') && is_array($request->input('days'))) {
            $validated = $request->validate([
                'hall_id' => ['required', 'integer', 'exists:halls,id'],
                'days' => ['required', 'array', 'min:1', 'max:10'],
                'days.*.event_date' => ['required', 'date', 'after_or_equal:today'],
                'days.*.time_slot' => ['required', 'in:day,evening'],
                'days.*.guest_count' => ['required', 'integer', 'min:1'],
                'days.*.event_type' => ['nullable', 'string', 'max:40'],
                'days.*.menu_name' => ['nullable', 'string', 'max:120'],
                'days.*.catering_cost' => ['nullable', 'numeric', 'min:0'],
                'days.*.extras_cost' => ['nullable', 'numeric', 'min:0'],
                'days.*.special_requests' => ['nullable', 'string', 'max:1000'],
            ]);

            $hall = Hall::findOrFail($validated['hall_id']);
            $bookings = $this->bookingService->createMultiDayBookings($request->user(), $hall, $validated['days']);

            return response()->json([
                'message' => count($bookings) > 1
                    ? count($bookings) . ' event days locked successfully. Complete advance payment to confirm.'
                    : 'Slot held successfully. Complete advance payment before hold expiry to confirm.',
                'booking' => $bookings[0],
                'bookings' => $bookings,
            ], 201);
        }

        $validated = $request->validate([
            'hall_id' => ['required', 'integer', 'exists:halls,id'],
            'event_date' => ['required', 'date', 'after_or_equal:today'],
            'time_slot' => ['required', 'in:day,evening'],
            'guest_count' => ['required', 'integer', 'min:1'],
            'event_type' => ['nullable', 'string', 'max:40'],
            'menu_name' => ['nullable', 'string', 'max:120'],
            'package_id' => ['nullable', 'integer'],
            'catering_cost' => ['nullable', 'numeric', 'min:0'],
            'extras_cost' => ['nullable', 'numeric', 'min:0'],
            'special_requests' => ['nullable', 'string', 'max:1000'],
        ]);

        $hall = Hall::findOrFail($validated['hall_id']);
        $booking = $this->bookingService->createBooking($request->user(), $hall, $validated);

        return response()->json([
            'message' => 'Slot held successfully. Complete advance payment before hold expiry to confirm.',
            'booking' => $booking,
            'bookings' => [$booking],
        ], 201);
    }

    /**
     * Allow Customer, Owner, or Admin to edit an active booking (Pending Payment or Confirmed) and recalculate billing.
     */
    public function update(Request $request, Booking $booking): JsonResponse
    {
        $this->authorizePartyOrAdmin($request, $booking);

        if (in_array($booking->status, [Booking::STATUS_CANCELLED, Booking::STATUS_EXPIRED, Booking::STATUS_COMPLETED], true)) {
            return response()->json([
                'message' => "Cannot edit a {$booking->status} booking.",
            ], 422);
        }

        $validated = $request->validate([
            'guest_count' => ['sometimes', 'integer', 'min:1'],
            'event_type' => ['sometimes', 'nullable', 'string', 'max:40'],
            'menu_name' => ['sometimes', 'nullable', 'string', 'max:120'],
            'catering_cost' => ['sometimes', 'numeric', 'min:0'],
            'extras_cost' => ['sometimes', 'numeric', 'min:0'],
            'special_requests' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ]);

        $hall = $booking->hall;
        $newGuests = $validated['guest_count'] ?? $booking->guest_count;
        if ($hall && $newGuests > $hall->capacity) {
            return response()->json([
                'message' => "Guest count ({$newGuests}) exceeds hall capacity ({$hall->capacity}).",
            ], 422);
        }

        $taxRate = (float) PlatformSetting::getValue('tax_rate', 5);
        $advancePercent = (float) PlatformSetting::getValue('advance_percent', 25);
        $commissionRate = (float) $booking->commission_rate;

        $venueRent = (float) $booking->venue_rent;
        $cateringCost = array_key_exists('catering_cost', $validated)
            ? (float) $validated['catering_cost']
            : (float) $booking->catering_cost;
        $extrasCost = array_key_exists('extras_cost', $validated)
            ? (float) $validated['extras_cost']
            : (float) $booking->extras_cost;

        $subtotal = $venueRent + $cateringCost + $extrasCost;
        $taxAmount = round($subtotal * ($taxRate / 100), 2);
        $totalAmount = round($subtotal + $taxAmount, 2);
        $advanceAmount = round($totalAmount * ($advancePercent / 100), 2);
        $platformCommission = round($totalAmount * ($commissionRate / 100), 2);
        $ownerShare = round($totalAmount - $platformCommission, 2);

        DB::transaction(function () use ($booking, $newGuests, $cateringCost, $extrasCost, $taxAmount, $totalAmount, $advanceAmount, $platformCommission, $ownerShare, $validated) {
            $booking->update([
                'guest_count' => $newGuests,
                'event_type' => array_key_exists('event_type', $validated)
                    ? $validated['event_type']
                    : $booking->event_type,
                'menu_name' => array_key_exists('menu_name', $validated)
                    ? $validated['menu_name']
                    : $booking->menu_name,
                'catering_cost' => $cateringCost,
                'extras_cost' => $extrasCost,
                'tax_amount' => $taxAmount,
                'total_amount' => $totalAmount,
                'advance_amount' => $advanceAmount,
                'platform_commission' => $platformCommission,
                'owner_share' => $ownerShare,
                'special_requests' => array_key_exists('special_requests', $validated)
                    ? $validated['special_requests']
                    : $booking->special_requests,
            ]);

            if ($booking->status === Booking::STATUS_CONFIRMED) {
                $this->contractService->generate($booking->fresh());
            }
        });

        return response()->json([
            'message' => 'Booking updated and billing recalculated.',
            'booking' => $booking->fresh()->load(['hall.venue', 'latestContract', 'rescheduleRequests']),
        ]);
    }

    /**
     * Permanently delete a booking (releases calendar slot if held/booked).
     */
    public function destroy(Request $request, Booking $booking): JsonResponse
    {
        $this->authorizePartyOrAdmin($request, $booking);

        $code = $booking->booking_code;

        DB::transaction(function () use ($booking) {
            CalendarEntry::where('booking_id', $booking->id)->update([
                'state' => CalendarEntry::STATE_FREE,
                'booking_id' => null,
            ]);

            $booking->contracts()->delete();
            $booking->rescheduleRequests()->delete();
            $booking->delete();
        });

        return response()->json([
            'message' => "Booking {$code} deleted permanently.",
        ]);
    }

    public function show(Request $request, Booking $booking): JsonResponse
    {
        $this->authorizePartyOrAdmin($request, $booking);

        return response()->json([
            'booking' => $booking->load([
                'customer:id,name,email,phone',
                'hall.venue',
                'contracts',
                'rescheduleRequests',
            ]),
        ]);
    }

    /**
     * FR-6.5, FR-6.6 — Confirm booking (called upon advance payment confirmation).
     */
    public function confirm(Request $request, Booking $booking): JsonResponse
    {
        $this->authorizePartyOrAdmin($request, $booking);

        $confirmed = $this->bookingService->confirmBooking($booking);

        return response()->json([
            'message' => 'Booking confirmed and digital contract generated.',
            'booking' => $confirmed,
        ]);
    }

    /**
     * Cancel booking and release slot.
     */
    public function cancel(Request $request, Booking $booking): JsonResponse
    {
        $this->authorizePartyOrAdmin($request, $booking);

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $cancelled = $this->bookingService->cancelBooking(
            $booking,
            $request->user(),
            $validated['reason'] ?? null
        );

        return response()->json([
            'message' => 'Booking cancelled and calendar slot released.',
            'booking' => $cancelled,
        ]);
    }

    /**
     * FR-6.8 — Request reschedule (Customer).
     */
    public function requestReschedule(Request $request, Booking $booking): JsonResponse
    {
        if ($booking->customer_id !== $request->user()->id) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $validated = $request->validate([
            'new_event_date' => ['required', 'date', 'after_or_equal:today'],
            'new_time_slot' => ['required', 'in:day,evening'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $reschedule = $this->bookingService->requestReschedule($booking, $request->user(), $validated);

        return response()->json([
            'message' => 'Reschedule request submitted for owner approval.',
            'reschedule_request' => $reschedule,
        ], 201);
    }

    /**
     * FR-6.8 — Approve or reject reschedule (Hall Owner).
     */
    public function respondReschedule(Request $request, RescheduleRequest $reschedule): JsonResponse
    {
        $reschedule->loadMissing('booking.hall.venue.vendorProfile');
        $ownerUserId = $reschedule->booking->hall->venue->vendorProfile->user_id;

        if ($ownerUserId !== $request->user()->id && !$request->user()->isAdmin()) {
            return response()->json(['message' => 'Forbidden.'], 403);
        }

        $validated = $request->validate([
            'decision' => ['required', 'in:Approved,Rejected'],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        $updated = $this->bookingService->respondReschedule(
            $reschedule,
            $validated['decision'],
            $validated['note'] ?? null
        );

        return response()->json([
            'message' => "Reschedule request {$validated['decision']}.",
            'reschedule_request' => $updated,
        ]);
    }

    /**
     * FR-6.7 — Customer digitally accepts contract terms.
     */
    public function acceptContract(Request $request, Contract $contract): JsonResponse
    {
        $contract->loadMissing('booking');
        if ($contract->booking->customer_id !== $request->user()->id) {
            return response()->json(['message' => 'Only the booking customer can accept this contract.'], 403);
        }

        $contract->update([
            'accepted_at' => now(),
            'accepted_ip' => $request->ip(),
        ]);

        return response()->json([
            'message' => 'Contract terms accepted digitally.',
            'contract' => $contract->fresh(),
        ]);
    }

    /**
     * FR-6.7 — Download stored digital contract (Customer, Hall Owner, or Admin).
     */
    public function downloadContract(Request $request, Contract $contract): StreamedResponse|JsonResponse
    {
        $contract->loadMissing('booking');
        $this->authorizePartyOrAdmin($request, $contract->booking);

        if (!Storage::disk('local')->exists($contract->file_path)) {
            return response()->json(['message' => 'Contract file not found.'], 404);
        }

        return Storage::disk('local')->download(
            $contract->file_path,
            basename($contract->file_path)
        );
    }

    private function authorizePartyOrAdmin(Request $request, Booking $booking): void
    {
        $user = $request->user();
        if ($user->isAdmin() || $booking->customer_id === $user->id) {
            return;
        }
        $booking->loadMissing('hall.venue.vendorProfile');
        if ($booking->hall->venue->vendorProfile->user_id === $user->id) {
            return;
        }
        abort(403, 'You are not authorized to access this booking.');
    }
}

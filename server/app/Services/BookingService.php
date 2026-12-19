<?php

namespace App\Services;

use App\Models\AppNotification;
use App\Models\Booking;
use App\Models\CalendarEntry;
use App\Models\Hall;
use App\Models\PlatformSetting;
use App\Models\RescheduleRequest;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

class BookingService
{
    public function __construct(private readonly ContractService $contractService) {}

    /**
     * FR-6.1 — Return hall calendar slots (Free, Held, Booked, Blocked) for date range.
     */
    public function getHallCalendar(Hall $hall, string $from, string $to): array
    {
        $this->expireHolds();

        $entries = CalendarEntry::where('hall_id', $hall->id)
            ->whereBetween('entry_date', [$from, $to])
            ->get()
            ->keyBy(fn (CalendarEntry $e) => $e->entry_date->format('Y-m-d') . '|' . $e->slot);

        $slots = $hall->working_slots ?: ['day', 'evening'];
        $cursor = now()->parse($from)->startOfDay();
        $end = now()->parse($to)->startOfDay();
        $calendar = [];

        while ($cursor->lte($end)) {
            $dateStr = $cursor->format('Y-m-d');
            foreach ($slots as $slot) {
                $entry = $entries->get("{$dateStr}|{$slot}");
                $calendar[] = [
                    'date' => $dateStr,
                    'slot' => $slot,
                    'state' => $entry?->state ?? CalendarEntry::STATE_FREE,
                    'booking_id' => $entry?->booking_id,
                    'block_reason' => $entry?->block_reason,
                ];
            }
            $cursor->addDay();
        }

        return $calendar;
    }

    /**
     * Atomically lock and create multiple consecutive/selected event days (e.g., Mehndi, Baraat, Walima) in one transaction.
     */
    public function createMultiDayBookings(User $customer, Hall $hall, array $days): array
    {
        $groupCode = count($days) > 1 ? 'GRP-' . strtoupper(Str::random(6)) : null;

        return DB::transaction(function () use ($customer, $hall, $days, $groupCode) {
            $created = [];
            foreach ($days as $dayData) {
                if ($groupCode) {
                    $dayData['booking_group'] = $groupCode;
                }
                $created[] = $this->createBooking($customer, $hall, $dayData);
            }
            return $created;
        });
    }

    /**
     * FR-6.2, FR-6.3, FR-6.4, Listing 2 — Atomic transaction + row lock prevents double booking.
     */
    public function createBooking(User $customer, Hall $hall, array $data): Booking
    {
        $hall->loadMissing('venue.vendorProfile');

        if ($hall->status !== Hall::STATUS_ACTIVE || $hall->venue->status !== 'Active') {
            throw new UnprocessableEntityHttpException('This hall is not currently available for booking.');
        }

        if ($data['guest_count'] > $hall->capacity) {
            throw new UnprocessableEntityHttpException(
                "Guest count ({$data['guest_count']}) exceeds hall capacity ({$hall->capacity})."
            );
        }

        $allowedSlots = $hall->working_slots ?: ['day', 'evening'];
        if (!in_array($data['time_slot'], $allowedSlots, true)) {
            throw new UnprocessableEntityHttpException('Selected time slot is not offered by this hall.');
        }

        return DB::transaction(function () use ($customer, $hall, $data) {
            // Ensure a row exists for locking, then acquire exclusive row lock (SELECT ... FOR UPDATE)
            CalendarEntry::firstOrCreate(
                [
                    'hall_id' => $hall->id,
                    'entry_date' => $data['event_date'],
                    'slot' => $data['time_slot'],
                ],
                ['state' => CalendarEntry::STATE_FREE]
            );

            $entry = CalendarEntry::where('hall_id', $hall->id)
                ->whereDate('entry_date', $data['event_date'])
                ->where('slot', $data['time_slot'])
                ->lockForUpdate()
                ->first();

            // Check if already Booked or Blocked
            if (in_array($entry->state, [CalendarEntry::STATE_BOOKED, CalendarEntry::STATE_BLOCKED], true)) {
                throw new ConflictHttpException("Slot {$data['event_date']} ({$data['time_slot']}) is already booked or blocked.");
            }

            // Check active hold
            if ($entry->state === CalendarEntry::STATE_HELD && $entry->booking_id) {
                $existing = Booking::find($entry->booking_id);
                if ($existing && $existing->status === Booking::STATUS_PENDING_PAYMENT && $existing->hold_expires_at?->isFuture()) {
                    throw new ConflictHttpException("Slot {$data['event_date']} ({$data['time_slot']}) is currently held by another customer.");
                }
                if ($existing && $existing->status === Booking::STATUS_PENDING_PAYMENT) {
                    $existing->update(['status' => Booking::STATUS_EXPIRED]);
                }
            }

            // Fixed-point decimal calculations (Section 4.3.8)
            $taxRate = (float) PlatformSetting::getValue('tax_rate', 5); // percent
            $advancePercent = (float) PlatformSetting::getValue('advance_percent', 25); // percent
            $commissionRate = (float) PlatformSetting::getValue('commission_rate', 10); // percent
            $holdMinutes = (int) PlatformSetting::getValue('hold_minutes', 30);

            $venueRent = (float) $hall->base_price;
            $cateringCost = (float) ($data['catering_cost'] ?? 0);
            $extrasCost = (float) ($data['extras_cost'] ?? 0);
            $subtotal = $venueRent + $cateringCost + $extrasCost;
            $taxAmount = round($subtotal * ($taxRate / 100), 2);
            $totalAmount = round($subtotal + $taxAmount, 2);
            $advanceAmount = round($totalAmount * ($advancePercent / 100), 2);
            $platformCommission = round($totalAmount * ($commissionRate / 100), 2);
            $ownerShare = round($totalAmount - $platformCommission, 2);

            $booking = Booking::create([
                'booking_code' => 'WED-' . strtoupper(Str::random(8)),
                'booking_group' => $data['booking_group'] ?? null,
                'customer_id' => $customer->id,
                'hall_id' => $hall->id,
                'package_id' => $data['package_id'] ?? null,
                'event_date' => $data['event_date'],
                'time_slot' => $data['time_slot'],
                'event_type' => $data['event_type'] ?? null,
                'menu_name' => $data['menu_name'] ?? null,
                'guest_count' => $data['guest_count'],
                'venue_rent' => $venueRent,
                'catering_cost' => $cateringCost,
                'extras_cost' => $extrasCost,
                'tax_amount' => $taxAmount,
                'total_amount' => $totalAmount,
                'advance_amount' => $advanceAmount,
                'commission_rate' => $commissionRate,
                'platform_commission' => $platformCommission,
                'owner_share' => $ownerShare,
                'status' => Booking::STATUS_PENDING_PAYMENT,
                'hold_expires_at' => now()->addMinutes($holdMinutes),
                'special_requests' => $data['special_requests'] ?? null,
            ]);

            $entry->update([
                'state' => CalendarEntry::STATE_HELD,
                'booking_id' => $booking->id,
            ]);

            AppNotification::notifyUser(
                $customer->id,
                "Booking Hold Created · {$booking->booking_code}",
                "Your slot at {$hall->name} on {$booking->event_date->format('Y-m-d')} ({$booking->time_slot}) is held for {$holdMinutes} minutes. Advance due: Rs. " . number_format($advanceAmount),
                'InApp'
            );

            return $booking->load(['hall.venue', 'calendarEntry']);
        });
    }

    /**
     * FR-6.5, FR-6.6, FR-6.10 — Confirm booking after advance payment & generate digital contract.
     */
    public function confirmBooking(Booking $booking): Booking
    {
        return DB::transaction(function () use ($booking) {
            $booking = Booking::where('id', $booking->id)->lockForUpdate()->firstOrFail();

            if ($booking->status === Booking::STATUS_CONFIRMED) {
                return $booking->load(['latestContract', 'hall.venue']);
            }

            if ($booking->status !== Booking::STATUS_PENDING_PAYMENT) {
                throw new UnprocessableEntityHttpException("Booking in status '{$booking->status}' cannot be confirmed.");
            }

            if ($booking->hold_expires_at && $booking->hold_expires_at->isPast()) {
                $booking->update(['status' => Booking::STATUS_EXPIRED]);
                CalendarEntry::where('booking_id', $booking->id)->update([
                    'state' => CalendarEntry::STATE_FREE,
                    'booking_id' => null,
                ]);
                throw new ConflictHttpException('Booking hold has expired. Please create a new booking.');
            }

            $booking->update([
                'status' => Booking::STATUS_CONFIRMED,
                'confirmed_at' => now(),
                'hold_expires_at' => null,
            ]);

            CalendarEntry::where('hall_id', $booking->hall_id)
                ->whereDate('entry_date', $booking->event_date->format('Y-m-d'))
                ->where('slot', $booking->time_slot)
                ->update([
                    'state' => CalendarEntry::STATE_BOOKED,
                    'booking_id' => $booking->id,
                ]);

            $contract = $this->contractService->generate($booking);

            $booking->loadMissing(['hall.venue.vendorProfile']);
            $ownerUserId = $booking->hall->venue->vendorProfile->user_id;

            AppNotification::notifyUser(
                $booking->customer_id,
                'Booking Confirmed & Digital Contract Ready',
                "Your booking {$booking->booking_code} for {$booking->hall->name} on {$booking->event_date->format('Y-m-d')} is confirmed. Contract v{$contract->version} is ready.",
                'Email',
                ['booking_id' => $booking->id, 'contract_id' => $contract->id]
            );

            AppNotification::notifyUser(
                $ownerUserId,
                'New Confirmed Booking',
                "Booking {$booking->booking_code} confirmed for {$booking->hall->name} on {$booking->event_date->format('Y-m-d')} ({$booking->time_slot}).",
                'InApp',
                ['booking_id' => $booking->id, 'contract_id' => $contract->id]
            );

            return $booking->fresh()->load(['latestContract', 'hall.venue']);
        });
    }

    /**
     * Cancel a booking and release its calendar slot.
     */
    public function cancelBooking(Booking $booking, User $actor, ?string $reason = null): Booking
    {
        return DB::transaction(function () use ($booking, $actor, $reason) {
            if (!in_array($booking->status, [Booking::STATUS_PENDING_PAYMENT, Booking::STATUS_CONFIRMED], true)) {
                throw new UnprocessableEntityHttpException("Booking in status '{$booking->status}' cannot be cancelled.");
            }

            $booking->update([
                'status' => Booking::STATUS_CANCELLED,
                'cancellation_reason' => $reason,
                'cancelled_at' => now(),
                'hold_expires_at' => null,
            ]);

            CalendarEntry::where('booking_id', $booking->id)->update([
                'state' => CalendarEntry::STATE_FREE,
                'booking_id' => null,
            ]);

            $booking->loadMissing('hall.venue.vendorProfile');
            $ownerUserId = $booking->hall->venue->vendorProfile->user_id;

            $notifyTarget = $actor->id === $booking->customer_id ? $ownerUserId : $booking->customer_id;
            AppNotification::notifyUser(
                $notifyTarget,
                'Booking Cancelled',
                "Booking {$booking->booking_code} has been cancelled. Reason: " . ($reason ?: 'Not specified'),
                'InApp',
                ['booking_id' => $booking->id]
            );

            return $booking->fresh();
        });
    }

    /**
     * FR-6.8 — Customer requests to reschedule a confirmed booking.
     */
    public function requestReschedule(Booking $booking, User $customer, array $data): RescheduleRequest
    {
        if ($booking->status !== Booking::STATUS_CONFIRMED) {
            throw new UnprocessableEntityHttpException('Only confirmed bookings can be rescheduled.');
        }

        $conflict = CalendarEntry::where('hall_id', $booking->hall_id)
            ->whereDate('entry_date', $data['new_event_date'])
            ->where('slot', $data['new_time_slot'])
            ->whereIn('state', [CalendarEntry::STATE_BOOKED, CalendarEntry::STATE_BLOCKED, CalendarEntry::STATE_HELD])
            ->exists();

        if ($conflict) {
            throw new ConflictHttpException('The requested new date and slot is not available.');
        }

        $reschedule = RescheduleRequest::create([
            'booking_id' => $booking->id,
            'requested_by' => $customer->id,
            'new_event_date' => $data['new_event_date'],
            'new_time_slot' => $data['new_time_slot'],
            'reason' => $data['reason'] ?? null,
            'status' => RescheduleRequest::STATUS_PENDING,
        ]);

        $booking->loadMissing('hall.venue.vendorProfile');
        AppNotification::notifyUser(
            $booking->hall->venue->vendorProfile->user_id,
            'Reschedule Request Received',
            "Customer requested to move booking {$booking->booking_code} to {$data['new_event_date']} ({$data['new_time_slot']}).",
            'InApp',
            ['reschedule_request_id' => $reschedule->id, 'booking_id' => $booking->id]
        );

        return $reschedule;
    }

    /**
     * FR-6.8 — Owner approves or rejects a reschedule request.
     */
    public function respondReschedule(RescheduleRequest $reschedule, string $decision, ?string $note = null): RescheduleRequest
    {
        if ($reschedule->status !== RescheduleRequest::STATUS_PENDING) {
            throw new UnprocessableEntityHttpException('This reschedule request has already been processed.');
        }

        return DB::transaction(function () use ($reschedule, $decision, $note) {
            $booking = Booking::where('id', $reschedule->booking_id)->lockForUpdate()->firstOrFail();

            if ($decision === RescheduleRequest::STATUS_APPROVED) {
                CalendarEntry::firstOrCreate(
                    [
                        'hall_id' => $booking->hall_id,
                        'entry_date' => $reschedule->new_event_date->format('Y-m-d'),
                        'slot' => $reschedule->new_time_slot,
                    ],
                    ['state' => CalendarEntry::STATE_FREE]
                );

                $newEntry = CalendarEntry::where('hall_id', $booking->hall_id)
                    ->whereDate('entry_date', $reschedule->new_event_date->format('Y-m-d'))
                    ->where('slot', $reschedule->new_time_slot)
                    ->lockForUpdate()
                    ->first();

                if ($newEntry->state !== CalendarEntry::STATE_FREE) {
                    throw new ConflictHttpException('Requested new slot is no longer available.');
                }

                // Release old slot and lock new slot
                CalendarEntry::where('booking_id', $booking->id)->update([
                    'state' => CalendarEntry::STATE_FREE,
                    'booking_id' => null,
                ]);

                $newEntry->update([
                    'state' => CalendarEntry::STATE_BOOKED,
                    'booking_id' => $booking->id,
                ]);

                $booking->update([
                    'event_date' => $reschedule->new_event_date->format('Y-m-d'),
                    'time_slot' => $reschedule->new_time_slot,
                ]);

                // Generate updated contract version
                $this->contractService->generate($booking->fresh());
            }

            $reschedule->update([
                'status' => $decision,
                'owner_response' => $note,
                'responded_at' => now(),
            ]);

            AppNotification::notifyUser(
                $booking->customer_id,
                "Reschedule Request {$decision}",
                "Your reschedule request for booking {$booking->booking_code} was {$decision}.",
                'InApp',
                ['booking_id' => $booking->id, 'reschedule_request_id' => $reschedule->id]
            );

            return $reschedule->fresh();
        });
    }

    /**
     * FR-6.3, Listing 2 — Expire unpaid holds and free slots.
     */
    public function expireHolds(): int
    {
        $expired = Booking::where('status', Booking::STATUS_PENDING_PAYMENT)
            ->whereNotNull('hold_expires_at')
            ->where('hold_expires_at', '<', now())
            ->get();

        foreach ($expired as $booking) {
            DB::transaction(function () use ($booking) {
                $booking->update(['status' => Booking::STATUS_EXPIRED]);
                CalendarEntry::where('booking_id', $booking->id)
                    ->where('state', CalendarEntry::STATE_HELD)
                    ->update([
                        'state' => CalendarEntry::STATE_FREE,
                        'booking_id' => null,
                    ]);
            });
        }

        return $expired->count();
    }

    /**
     * FR-6.9 — Automatically mark past confirmed bookings as Completed.
     */
    public function completePastBookings(): int
    {
        return Booking::where('status', Booking::STATUS_CONFIRMED)
            ->whereDate('event_date', '<', now()->toDateString())
            ->update([
                'status' => Booking::STATUS_COMPLETED,
                'completed_at' => now(),
            ]);
    }
}

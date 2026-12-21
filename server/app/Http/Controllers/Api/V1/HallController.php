<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\CalendarEntry;
use App\Models\Hall;
use App\Models\Venue;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class HallController extends Controller
{
    public function index(Request $request, Venue $venue): JsonResponse
    {
        $this->authorizeVenueOwner($request, $venue);
        return response()->json(['data' => $venue->halls()->latest()->get()]);
    }

    /**
     * FR-2.4, UC-06 — Add a hall, marquee, or lawn under a venue (unique name per venue).
     */
    public function store(Request $request, Venue $venue): JsonResponse
    {
        $this->authorizeVenueOwner($request, $venue);

        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                'max:150',
                Rule::unique('halls', 'name')->where('venue_id', $venue->id),
            ],
            'type' => ['required', 'in:Hall,Marquee,Lawn'],
            'capacity' => ['required', 'integer', 'min:20'],
            'base_price' => ['required', 'numeric', 'min:1'],
            'description' => ['nullable', 'string'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'working_slots' => ['nullable', 'array', 'min:1'],
            'working_slots.*' => ['string', 'in:day,evening'],
            'terms' => ['nullable', 'string'],
        ]);

        $imagePath = null;
        if ($request->hasFile('image')) {
            $imagePath = $request->file('image')->store("halls/{$venue->id}", 'public');
        }

        unset($validated['image']);
        $hall = $venue->halls()->create([
            ...$validated,
            'image_path' => $imagePath,
            'working_slots' => $validated['working_slots'] ?? ['day', 'evening'],
            'status' => Hall::STATUS_ACTIVE,
        ]);

        return response()->json([
            'message' => 'Hall created successfully.',
            'hall' => $hall,
        ], 201);
    }

    public function show(Request $request, Hall $hall): JsonResponse
    {
        $this->authorizeHallOwner($request, $hall);
        return response()->json(['hall' => $hall->load('venue')]);
    }

    /**
     * FR-2.4, FR-2.7 — Update hall; changing capacity on an Active hall triggers re-verification.
     */
    public function update(Request $request, Hall $hall): JsonResponse
    {
        $this->authorizeHallOwner($request, $hall);

        $validated = $request->validate([
            'name' => [
                'sometimes',
                'string',
                'max:150',
                Rule::unique('halls', 'name')
                    ->where('venue_id', $hall->venue_id)
                    ->ignore($hall->id),
            ],
            'type' => ['sometimes', 'in:Hall,Marquee,Lawn'],
            'capacity' => ['sometimes', 'integer', 'min:20'],
            'base_price' => ['sometimes', 'numeric', 'min:1'],
            'description' => ['sometimes', 'nullable', 'string'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'working_slots' => ['sometimes', 'array', 'min:1'],
            'working_slots.*' => ['string', 'in:day,evening'],
            'terms' => ['sometimes', 'nullable', 'string'],
        ]);

        if ($request->hasFile('image')) {
            $validated['image_path'] = $request->file('image')->store("halls/{$hall->venue_id}", 'public');
        }
        unset($validated['image']);

        $capacityChanged = $hall->status === Hall::STATUS_ACTIVE
            && isset($validated['capacity'])
            && (int) $validated['capacity'] !== (int) $hall->capacity;

        if ($capacityChanged) {
            $validated['status'] = Hall::STATUS_PENDING_VERIFICATION;
        }

        $hall->update($validated);

        return response()->json([
            'message' => $capacityChanged
                ? 'Hall updated. Capacity change requires admin re-verification.'
                : 'Hall updated successfully.',
            'hall' => $hall->fresh(),
        ]);
    }

    /**
     * FR-2.8 — Activate or deactivate a hall without deleting its history.
     */
    public function toggleStatus(Request $request, Hall $hall): JsonResponse
    {
        $this->authorizeHallOwner($request, $hall);

        $validated = $request->validate([
            'status' => ['required', 'in:Active,Inactive'],
        ]);

        $hall->update(['status' => $validated['status']]);

        return response()->json([
            'message' => "Hall status updated to {$validated['status']}.",
            'hall' => $hall->fresh(),
        ]);
    }

    /**
     * FR-2.5, FR-2.6 — Block dates/slots for maintenance/private use; reject if confirmed/held booking exists.
     */
    public function blockDates(Request $request, Hall $hall): JsonResponse
    {
        $this->authorizeHallOwner($request, $hall);

        $validated = $request->validate([
            'dates' => ['required', 'array', 'min:1'],
            'dates.*.date' => ['required', 'date', 'after_or_equal:today'],
            'dates.*.slot' => ['required', 'in:day,evening'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $conflicts = [];

        foreach ($validated['dates'] as $item) {
            $conflict = Booking::where('hall_id', $hall->id)
                ->whereDate('event_date', $item['date'])
                ->where('time_slot', $item['slot'])
                ->whereIn('status', [Booking::STATUS_CONFIRMED, Booking::STATUS_PENDING_PAYMENT])
                ->first();

            if ($conflict) {
                $conflicts[] = [
                    'date' => $item['date'],
                    'slot' => $item['slot'],
                    'booking_code' => $conflict->booking_code,
                    'status' => $conflict->status,
                ];
            }
        }

        if (!empty($conflicts)) {
            return response()->json([
                'message' => 'Cannot block date(s) that already have an active or confirmed booking.',
                'conflicts' => $conflicts,
            ], 409);
        }

        $entries = DB::transaction(function () use ($hall, $validated) {
            $saved = [];
            foreach ($validated['dates'] as $item) {
                $saved[] = CalendarEntry::updateOrCreate(
                    [
                        'hall_id' => $hall->id,
                        'entry_date' => $item['date'],
                        'slot' => $item['slot'],
                    ],
                    [
                        'state' => CalendarEntry::STATE_BLOCKED,
                        'block_reason' => $validated['reason'] ?? 'Blocked by owner',
                    ]
                );
            }
            return $saved;
        });

        return response()->json([
            'message' => 'Date(s) blocked successfully.',
            'entries' => $entries,
        ]);
    }

    /**
     * FR-2.5 — Unblock previously blocked date(s)/slot(s).
     */
    public function unblockDates(Request $request, Hall $hall): JsonResponse
    {
        $this->authorizeHallOwner($request, $hall);

        $validated = $request->validate([
            'dates' => ['required', 'array', 'min:1'],
            'dates.*.date' => ['required', 'date'],
            'dates.*.slot' => ['required', 'in:day,evening'],
        ]);

        foreach ($validated['dates'] as $item) {
            CalendarEntry::where('hall_id', $hall->id)
                ->whereDate('entry_date', $item['date'])
                ->where('slot', $item['slot'])
                ->where('state', CalendarEntry::STATE_BLOCKED)
                ->update([
                    'state' => CalendarEntry::STATE_FREE,
                    'block_reason' => null,
                ]);
        }

        return response()->json(['message' => 'Blocked date(s) reopened.']);
    }

    /**
     * Delete a hall if it has no active upcoming bookings.
     */
    public function destroy(Request $request, Hall $hall): JsonResponse
    {
        $this->authorizeHallOwner($request, $hall);

        $hasActive = Booking::where('hall_id', $hall->id)
            ->whereIn('status', [Booking::STATUS_PENDING_PAYMENT, Booking::STATUS_CONFIRMED])
            ->whereDate('event_date', '>=', now()->toDateString())
            ->exists();

        if ($hasActive) {
            return response()->json([
                'message' => 'Cannot delete a hall with active upcoming bookings. Cancel or complete them first.',
            ], 422);
        }

        $hall->delete();

        return response()->json(['message' => "Hall \"{$hall->name}\" deleted successfully."]);
    }

    private function authorizeVenueOwner(Request $request, Venue $venue): void
    {
        $profileId = $request->user()->vendorProfile?->id;
        if (!$profileId || $venue->vendor_profile_id !== $profileId) {
            abort(403, 'You do not own this venue.');
        }
    }

    private function authorizeHallOwner(Request $request, Hall $hall): void
    {
        $hall->loadMissing('venue');
        $this->authorizeVenueOwner($request, $hall->venue);
    }
}

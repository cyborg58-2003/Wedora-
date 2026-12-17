<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Venue;
use App\Models\VenuePhoto;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class VenueController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $profile = $request->user()->vendorProfile;
        if (!$profile) {
            return response()->json(['data' => []]);
        }

        $venues = $profile->venues()->with(['photos', 'halls'])->latest()->get();
        return response()->json(['data' => $venues]);
    }

    /**
     * FR-2.2, UC-05 — Create a venue profile (only approved vendors).
     */
    public function store(Request $request): JsonResponse
    {
        $profile = $request->user()->vendorProfile;
        if (!$profile || !$profile->isApproved()) {
            return response()->json([
                'message' => 'Your vendor account must be approved by an Admin before creating venues.',
            ], 403);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'description' => ['nullable', 'string'],
            'address' => ['required', 'string', 'max:500'],
            'city' => ['required', 'string', 'max:100'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'facilities' => ['nullable', 'array'],
            'parking_info' => ['nullable', 'string', 'max:255'],
            'contact_phone' => ['nullable', 'string', 'max:30'],
            'terms' => ['nullable', 'string'],
        ]);

        $venue = $profile->venues()->create([
            ...$validated,
            'status' => Venue::STATUS_DRAFT,
        ]);

        return response()->json([
            'message' => 'Venue created as Draft. Upload at least 3 photos to publish.',
            'venue' => $venue->load(['photos', 'halls']),
        ], 201);
    }

    public function show(Request $request, Venue $venue): JsonResponse
    {
        $this->authorizeOwner($request, $venue);
        return response()->json(['venue' => $venue->load(['photos', 'halls'])]);
    }

    /**
     * FR-2.2, FR-2.7 — Update venue; critical field changes require re-verification.
     */
    public function update(Request $request, Venue $venue): JsonResponse
    {
        $this->authorizeOwner($request, $venue);

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:160'],
            'description' => ['sometimes', 'nullable', 'string'],
            'address' => ['sometimes', 'string', 'max:500'],
            'city' => ['sometimes', 'string', 'max:100'],
            'latitude' => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],
            'facilities' => ['sometimes', 'nullable', 'array'],
            'parking_info' => ['sometimes', 'nullable', 'string', 'max:255'],
            'contact_phone' => ['sometimes', 'nullable', 'string', 'max:30'],
            'terms' => ['sometimes', 'nullable', 'string'],
        ]);

        $criticalChanged = $venue->status === Venue::STATUS_ACTIVE
            && (
                (isset($validated['address']) && $validated['address'] !== $venue->address)
                || (isset($validated['city']) && $validated['city'] !== $venue->city)
            );

        if ($criticalChanged) {
            $validated['status'] = Venue::STATUS_PENDING_VERIFICATION;
        }

        $venue->update($validated);

        return response()->json([
            'message' => $criticalChanged
                ? 'Venue updated. Because critical fields changed, it is now Pending Verification.'
                : 'Venue updated successfully.',
            'venue' => $venue->fresh()->load(['photos', 'halls']),
        ]);
    }

    /**
     * UC-05 Business Rule — At least 3 photos required before publishing.
     */
    public function publish(Request $request, Venue $venue): JsonResponse
    {
        $this->authorizeOwner($request, $venue);

        if (!$request->user()->vendorProfile?->isApproved()) {
            return response()->json(['message' => 'Vendor must be approved before publishing.'], 403);
        }

        if ($venue->photos()->count() < 3) {
            return response()->json([
                'message' => 'At least 3 photos are required before publishing a venue.',
            ], 422);
        }

        $venue->update(['status' => Venue::STATUS_ACTIVE]);

        return response()->json([
            'message' => 'Venue published and is now visible to customers.',
            'venue' => $venue->fresh(),
        ]);
    }

    /**
     * FR-2.3 — Upload venue photos (JPG/PNG, max 5 MB each).
     */
    public function uploadPhotos(Request $request, Venue $venue): JsonResponse
    {
        $this->authorizeOwner($request, $venue);

        $validated = $request->validate([
            'photos' => ['required', 'array', 'min:1', 'max:10'],
            'photos.*' => ['required', 'image', 'mimes:jpg,jpeg,png', 'max:5120'],
            'captions' => ['nullable', 'array'],
            'captions.*' => ['nullable', 'string', 'max:200'],
        ]);

        $currentOrder = (int) ($venue->photos()->max('sort_order') ?? 0);
        $hasPrimary = $venue->photos()->where('is_primary', true)->exists();
        $created = [];

        foreach ($request->file('photos') as $idx => $file) {
            $path = $file->store("venues/{$venue->id}", 'public');
            $created[] = VenuePhoto::create([
                'venue_id' => $venue->id,
                'file_path' => $path,
                'caption' => $validated['captions'][$idx] ?? null,
                'sort_order' => ++$currentOrder,
                'is_primary' => !$hasPrimary && $idx === 0,
            ]);
        }

        return response()->json([
            'message' => 'Photos uploaded successfully.',
            'photos' => $created,
        ], 201);
    }

    /**
     * FR-2.3 — Reorder venue photos.
     */
    public function reorderPhotos(Request $request, Venue $venue): JsonResponse
    {
        $this->authorizeOwner($request, $venue);

        $validated = $request->validate([
            'photo_ids' => ['required', 'array', 'min:1'],
            'photo_ids.*' => ['integer'],
        ]);

        foreach ($validated['photo_ids'] as $index => $photoId) {
            VenuePhoto::where('venue_id', $venue->id)
                ->where('id', $photoId)
                ->update([
                    'sort_order' => $index + 1,
                    'is_primary' => $index === 0,
                ]);
        }

        return response()->json([
            'message' => 'Photo order updated.',
            'photos' => $venue->photos()->get(),
        ]);
    }

    /**
     * FR-2.3 — Delete a venue photo.
     */
    public function deletePhoto(Request $request, Venue $venue, VenuePhoto $photo): JsonResponse
    {
        $this->authorizeOwner($request, $venue);

        if ($photo->venue_id !== $venue->id) {
            return response()->json(['message' => 'Photo does not belong to this venue.'], 404);
        }

        Storage::disk('public')->delete($photo->file_path);
        $photo->delete();

        return response()->json(['message' => 'Photo deleted successfully.']);
    }

    private function authorizeOwner(Request $request, Venue $venue): void
    {
        $profileId = $request->user()->vendorProfile?->id;
        if (!$profileId || $venue->vendor_profile_id !== $profileId) {
            abort(403, 'You do not own this venue.');
        }
    }
}

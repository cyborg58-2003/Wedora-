<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Hall;
use App\Models\Venue;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PublicVenueController extends Controller
{
    /**
     * Public listing of approved & active venues/halls (FR-4.5).
     */
    public function index(Request $request): JsonResponse
    {
        $query = Venue::with([
            'photos',
            'halls' => fn ($q) => $q->where('status', Hall::STATUS_ACTIVE),
        ])->where('status', Venue::STATUS_ACTIVE);

        if ($request->filled('city')) {
            $query->where('city', 'like', '%' . $request->string('city') . '%');
        }

        return response()->json($query->latest()->paginate(15));
    }

    public function show(Venue $venue): JsonResponse
    {
        if ($venue->status !== Venue::STATUS_ACTIVE) {
            return response()->json(['message' => 'Venue not found.'], 404);
        }

        return response()->json([
            'venue' => $venue->load([
                'photos',
                'halls' => fn ($q) => $q->where('status', Hall::STATUS_ACTIVE),
            ]),
        ]);
    }
}

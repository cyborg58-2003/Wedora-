<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AppNotification;
use App\Models\User;
use App\Models\VendorProfile;
use App\Models\VerificationDocument;
use App\Models\VerificationRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class VendorVerificationController extends Controller
{
    /**
     * FR-1.7, FR-1.8, UC-03 — Submit or resubmit vendor verification documents.
     */
    public function submit(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'legal_name' => ['required', 'string', 'max:150'],
            'business_name' => ['required', 'string', 'max:150'],
            'cnic' => ['required', 'string', 'max:25'],
            'contact_phone' => ['required', 'string', 'max:30'],
            'address' => ['required', 'string', 'max:500'],
            'city' => ['required', 'string', 'max:100'],
            'seating_capacity' => ['required', 'integer', 'min:10'],
            'base_pricing' => ['required', 'numeric', 'min:1'],
            'facilities' => ['nullable', 'array'],
            'documents' => ['required', 'array', 'min:1'],
            'documents.*.doc_type' => ['required', 'in:cnic,ownership_proof,rent_proof,venue_photo'],
            'documents.*.file' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
        ]);

        $verificationRequest = DB::transaction(function () use ($user, $validated, $request) {
            $profile = VendorProfile::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'legal_name' => $validated['legal_name'],
                    'business_name' => $validated['business_name'],
                    'cnic' => $validated['cnic'],
                    'contact_phone' => $validated['contact_phone'],
                    'address' => $validated['address'],
                    'city' => $validated['city'],
                    'seating_capacity' => $validated['seating_capacity'],
                    'base_pricing' => $validated['base_pricing'],
                    'facilities' => $validated['facilities'] ?? [],
                    'verification_status' => VendorProfile::STATUS_SUBMITTED,
                ]
            );

            $nextVersion = ($profile->verificationRequests()->max('version') ?? 0) + 1;

            $req = VerificationRequest::create([
                'vendor_profile_id' => $profile->id,
                'version' => $nextVersion,
                'status' => VerificationRequest::STATUS_SUBMITTED,
                'submitted_at' => now(),
            ]);

            foreach ($validated['documents'] as $idx => $docMeta) {
                $file = $request->file("documents.{$idx}.file");
                // Store sensitive verification documents in non-public local disk
                $path = $file->store("private/verifications/{$profile->id}/v{$nextVersion}", 'local');

                VerificationDocument::create([
                    'verification_request_id' => $req->id,
                    'doc_type' => $docMeta['doc_type'],
                    'original_name' => $file->getClientOriginalName(),
                    'file_path' => $path,
                    'mime_type' => $file->getClientMimeType(),
                    'file_size' => $file->getSize(),
                ]);
            }

            // Notify all active admins
            $admins = User::where('role', User::ROLE_ADMIN)->where('status', User::STATUS_ACTIVE)->get();
            foreach ($admins as $admin) {
                AppNotification::notifyUser(
                    $admin->id,
                    'New Vendor Verification Request',
                    "{$profile->business_name} submitted verification request (v{$nextVersion}).",
                    'InApp',
                    ['verification_request_id' => $req->id]
                );
            }

            return $req->load(['vendorProfile', 'documents']);
        });

        return response()->json([
            'message' => 'Verification documents submitted and queued for admin review.',
            'verification_request' => $verificationRequest,
        ], 201);
    }

    /**
     * Get the current Hall Owner's verification status and request history.
     */
    public function status(Request $request): JsonResponse
    {
        $profile = $request->user()->vendorProfile()
            ->with(['verificationRequests.documents'])
            ->first();

        return response()->json([
            'verification_status' => $profile?->verification_status ?? VendorProfile::STATUS_REGISTERED,
            'vendor_profile' => $profile,
        ]);
    }
}

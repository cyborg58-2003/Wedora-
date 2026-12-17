<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AppNotification;
use App\Models\AuditLog;
use App\Models\User;
use App\Models\VendorProfile;
use App\Models\VerificationRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminVerificationController extends Controller
{
    /**
     * FR-9.2, UC-04 — List vendor verification queue with status filter.
     */
    public function index(Request $request): JsonResponse
    {
        $query = VerificationRequest::with([
            'vendorProfile.user:id,name,email,phone,status',
            'documents',
            'reviewer:id,name',
        ]);

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        return response()->json($query->latest('submitted_at')->paginate(20));
    }

    public function show(VerificationRequest $verificationRequest): JsonResponse
    {
        if ($verificationRequest->status === VerificationRequest::STATUS_SUBMITTED) {
            $verificationRequest->update(['status' => VerificationRequest::STATUS_UNDER_REVIEW]);
            $verificationRequest->vendorProfile()->update([
                'verification_status' => VendorProfile::STATUS_UNDER_REVIEW,
            ]);
        }

        return response()->json([
            'verification_request' => $verificationRequest->fresh()->load([
                'vendorProfile.user:id,name,email,phone,status',
                'documents',
                'reviewer:id,name',
            ]),
        ]);
    }

    /**
     * FR-1.9, FR-1.10, UC-04 — Approve, Reject (with mandatory reason), or Request More Info.
     */
    public function decide(Request $request, VerificationRequest $verificationRequest): JsonResponse
    {
        $validated = $request->validate([
            'decision' => ['required', 'in:Approved,Rejected,Need Info'],
            'reason' => ['required_if:decision,Rejected,Need Info', 'nullable', 'string', 'max:1000'],
            'admin_notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $updated = DB::transaction(function () use ($request, $verificationRequest, $validated) {
            $oldStatus = $verificationRequest->status;
            $profile = $verificationRequest->vendorProfile;
            $owner = $profile->user;

            $verificationRequest->update([
                'status' => $validated['decision'],
                'reviewed_by' => $request->user()->id,
                'rejection_reason' => $validated['decision'] === VerificationRequest::STATUS_APPROVED
                    ? null
                    : ($validated['reason'] ?? null),
                'admin_notes' => $validated['admin_notes'] ?? null,
                'reviewed_at' => now(),
            ]);

            $profileStatus = match ($validated['decision']) {
                VerificationRequest::STATUS_APPROVED => VendorProfile::STATUS_APPROVED,
                VerificationRequest::STATUS_REJECTED => VendorProfile::STATUS_REJECTED,
                default => VendorProfile::STATUS_NEED_INFO,
            };

            $profile->update(['verification_status' => $profileStatus]);

            if ($validated['decision'] === VerificationRequest::STATUS_APPROVED) {
                $owner->update(['status' => User::STATUS_ACTIVE]);
            }

            AuditLog::record(
                $request->user()->id,
                'vendor_verification_decision',
                'VerificationRequest',
                $verificationRequest->id,
                ['status' => $oldStatus],
                ['status' => $validated['decision']],
                $validated['reason'] ?? null,
                $request->ip()
            );

            $notifMsg = $validated['decision'] === VerificationRequest::STATUS_APPROVED
                ? 'Congratulations! Your vendor profile has been approved. You can now create and publish venues.'
                : "Your vendor verification status is {$validated['decision']}. Reason: {$validated['reason']}";

            AppNotification::notifyUser(
                $owner->id,
                "Vendor Verification: {$validated['decision']}",
                $notifMsg,
                'Email',
                ['verification_request_id' => $verificationRequest->id]
            );

            return $verificationRequest->fresh()->load(['vendorProfile.user', 'documents']);
        });

        return response()->json([
            'message' => "Vendor verification marked as {$validated['decision']}.",
            'verification_request' => $updated,
        ]);
    }
}

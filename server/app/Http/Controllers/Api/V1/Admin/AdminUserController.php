<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AppNotification;
use App\Models\AuditLog;
use App\Models\Booking;
use App\Models\Hall;
use App\Models\User;
use App\Models\Venue;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminUserController extends Controller
{
    /**
     * FR-9.3, UC-22 — Search and filter users.
     */
    public function index(Request $request): JsonResponse
    {
        $query = User::with('vendorProfile');

        if ($request->filled('role')) {
            $query->where('role', $request->string('role'));
        }
        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }
        if ($request->filled('q')) {
            $term = '%' . $request->string('q') . '%';
            $query->where(function ($q) use ($term) {
                $q->where('name', 'like', $term)
                    ->orWhere('email', 'like', $term)
                    ->orWhere('phone', 'like', $term);
            });
        }

        $perPage = min(200, max(10, (int) $request->integer('per_page', 100)));

        return response()->json($query->latest()->paginate($perPage));
    }

    /**
     * FR-9.3, UC-22 — Suspend, Reactivate, or Delete (anonymise) a user with mandatory reason.
     */
    public function updateStatus(Request $request, User $user): JsonResponse
    {
        if ($user->id === $request->user()->id) {
            return response()->json(['message' => 'You cannot modify your own admin account status.'], 422);
        }

        $validated = $request->validate([
            'action' => ['required', 'in:Suspend,Activate,Delete'],
            'reason' => ['required', 'string', 'max:500'],
            'force' => ['sometimes', 'boolean'],
        ]);

        // UC-22 Alt 4a — Warn if owner has upcoming confirmed bookings
        if ($user->isOwner() && in_array($validated['action'], ['Suspend', 'Delete'], true) && !($validated['force'] ?? false)) {
            $hallIds = Hall::whereIn(
                'venue_id',
                Venue::where('vendor_profile_id', $user->vendorProfile?->id)->pluck('id')
            )->pluck('id');

            $upcomingConfirmed = Booking::whereIn('hall_id', $hallIds)
                ->where('status', Booking::STATUS_CONFIRMED)
                ->whereDate('event_date', '>=', now()->toDateString())
                ->count();

            if ($upcomingConfirmed > 0) {
                return response()->json([
                    'message' => "Owner has {$upcomingConfirmed} upcoming confirmed booking(s). Pass force=true to confirm.",
                    'upcoming_confirmed_bookings' => $upcomingConfirmed,
                ], 409);
            }
        }

        $oldStatus = $user->status;

        DB::transaction(function () use ($request, $user, $validated, $oldStatus) {
            if ($validated['action'] === 'Suspend') {
                $user->update([
                    'status' => User::STATUS_SUSPENDED,
                    'status_reason' => $validated['reason'],
                ]);
                $user->tokens()->delete();

                // Hide listings of suspended owner
                if ($user->vendorProfile) {
                    $user->vendorProfile->venues()->update(['status' => Venue::STATUS_SUSPENDED]);
                    Hall::whereIn('venue_id', $user->vendorProfile->venues()->pluck('id'))
                        ->update(['status' => Hall::STATUS_SUSPENDED]);
                }
            } elseif ($validated['action'] === 'Activate') {
                $user->update([
                    'status' => User::STATUS_ACTIVE,
                    'status_reason' => null,
                ]);
                if ($user->vendorProfile) {
                    $user->vendorProfile->venues()
                        ->where('status', Venue::STATUS_SUSPENDED)
                        ->update(['status' => Venue::STATUS_ACTIVE]);
                    Hall::whereIn('venue_id', $user->vendorProfile->venues()->pluck('id'))
                        ->where('status', Hall::STATUS_SUSPENDED)
                        ->update(['status' => Hall::STATUS_ACTIVE]);
                }
            } else {
                // Delete = revoke tokens, hide venues/halls, anonymise + soft delete while retaining financial records (UC-22)
                $user->tokens()->delete();
                if ($user->vendorProfile) {
                    $venueIds = $user->vendorProfile->venues()->pluck('id');
                    $user->vendorProfile->venues()->update(['status' => Venue::STATUS_SUSPENDED]);
                    Hall::whereIn('venue_id', $venueIds)->update(['status' => Hall::STATUS_SUSPENDED]);
                }
                $user->update([
                    'name' => "Deleted User #{$user->id}",
                    'email' => "deleted_{$user->id}@wedora.local",
                    'phone' => "deleted_{$user->id}",
                    'status' => User::STATUS_DELETED,
                    'status_reason' => $validated['reason'],
                ]);
                $user->delete();
            }

            AuditLog::record(
                $request->user()->id,
                'admin_user_' . strtolower($validated['action']),
                'User',
                $user->id,
                ['status' => $oldStatus],
                ['status' => $user->status],
                $validated['reason'],
                $request->ip()
            );

            if ($validated['action'] !== 'Delete') {
                AppNotification::notifyUser(
                    $user->id,
                    "Account Status Updated: {$user->status}",
                    "An administrator updated your account status to {$user->status}. Reason: {$validated['reason']}",
                    'Email'
                );
            }
        });

        return response()->json([
            'message' => "User action '{$validated['action']}' applied successfully.",
        ]);
    }

    /**
     * FR-9.3, UC-22 — Direct DELETE endpoint for removing a user account.
     */
    public function destroy(Request $request, User $user): JsonResponse
    {
        if ($user->id === $request->user()->id) {
            return response()->json(['message' => 'You cannot delete your own admin account.'], 422);
        }

        $reason = (string) ($request->input('reason') ?: 'Account deleted by Super Admin');
        $oldStatus = $user->status;
        $deletedName = $user->name;
        $deletedEmail = $user->email;

        DB::transaction(function () use ($request, $user, $reason, $oldStatus) {
            $user->tokens()->delete();

            if ($user->vendorProfile) {
                $venueIds = $user->vendorProfile->venues()->pluck('id');
                $user->vendorProfile->venues()->update(['status' => Venue::STATUS_SUSPENDED]);
                Hall::whereIn('venue_id', $venueIds)->update(['status' => Hall::STATUS_SUSPENDED]);
            }

            $user->update([
                'name' => "Deleted User #{$user->id}",
                'email' => "deleted_{$user->id}@wedora.local",
                'phone' => "deleted_{$user->id}",
                'status' => User::STATUS_DELETED,
                'status_reason' => $reason,
            ]);
            $user->delete();

            AuditLog::record(
                $request->user()->id,
                'admin_user_delete',
                'User',
                $user->id,
                ['status' => $oldStatus],
                ['status' => User::STATUS_DELETED],
                $reason,
                $request->ip()
            );
        });

        return response()->json([
            'message' => "Account for {$deletedName} ({$deletedEmail}) has been deleted.",
        ]);
    }

    /**
     * FR-9.3 — Approve, suspend, or reactivate a hall (e.g., after critical edit re-verification).
     */
    public function updateHallStatus(Request $request, Hall $hall): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:Active,Suspended,Inactive'],
            'reason' => ['required', 'string', 'max:500'],
        ]);

        $oldStatus = $hall->status;
        $hall->update(['status' => $validated['status']]);

        AuditLog::record(
            $request->user()->id,
            'admin_hall_status_update',
            'Hall',
            $hall->id,
            ['status' => $oldStatus],
            ['status' => $validated['status']],
            $validated['reason'],
            $request->ip()
        );

        return response()->json([
            'message' => "Hall status updated to {$validated['status']}.",
            'hall' => $hall->fresh(),
        ]);
    }
}

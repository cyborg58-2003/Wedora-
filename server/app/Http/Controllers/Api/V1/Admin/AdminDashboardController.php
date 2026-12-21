<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\AppNotification;
use App\Models\AuditLog;
use App\Models\Booking;
use App\Models\Hall;
use App\Models\User;
use App\Models\VerificationRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminDashboardController extends Controller
{
    /**
     * FR-9.1, UC-20 — Main Admin KPI dashboard.
     */
    public function dashboard(Request $request): JsonResponse
    {
        $from = $request->query('from');
        $to = $request->query('to');

        $bookingsQuery = Booking::query();
        if ($from) {
            $bookingsQuery->whereDate('created_at', '>=', $from);
        }
        if ($to) {
            $bookingsQuery->whereDate('created_at', '<=', $to);
        }

        $confirmedOrCompleted = (clone $bookingsQuery)
            ->whereIn('status', [Booking::STATUS_CONFIRMED, Booking::STATUS_COMPLETED]);

        $verifications = VerificationRequest::with(['vendorProfile.user:id,name'])
            ->where('status', VerificationRequest::STATUS_SUBMITTED)
            ->latest()
            ->limit(20)
            ->get();

        $auditLogs = AuditLog::with(['user:id,name'])
            ->latest()
            ->limit(15)
            ->get();

        return response()->json([
            'kpis' => [
                'total_users' => User::count(),
                'customers_count' => User::where('role', User::ROLE_CUSTOMER)->count(),
                'owners_count' => User::where('role', User::ROLE_OWNER)->count(),
                'active_halls' => Hall::where('status', Hall::STATUS_ACTIVE)->count(),
                'pending_verifications' => VerificationRequest::whereIn('status', [
                    VerificationRequest::STATUS_SUBMITTED,
                    VerificationRequest::STATUS_UNDER_REVIEW,
                ])->count(),
                'total_bookings' => (clone $bookingsQuery)->count(),
                'confirmed_bookings' => (clone $bookingsQuery)->where('status', Booking::STATUS_CONFIRMED)->count(),
                'cancelled_bookings' => (clone $bookingsQuery)->where('status', Booking::STATUS_CANCELLED)->count(),
                'gross_revenue_pkr' => round((float) (clone $confirmedOrCompleted)->sum('total_amount'), 2),
                'platform_commission_pkr' => round((float) (clone $confirmedOrCompleted)->sum('platform_commission'), 2),
            ],
            'verifications' => $verifications,
            'audit_logs' => $auditLogs,
        ]);
    }

    /**
     * FR-9.4 — Oversee all bookings & cancellations.
     */
    public function bookings(Request $request): JsonResponse
    {
        $query = Booking::with([
            'customer:id,name,email,phone',
            'hall:id,venue_id,name,type',
            'hall.venue:id,name,city',
            'latestContract',
        ]);

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }
        if ($request->filled('from')) {
            $query->whereDate('event_date', '>=', $request->string('from'));
        }
        if ($request->filled('to')) {
            $query->whereDate('event_date', '<=', $request->string('to'));
        }

        return response()->json($query->latest()->paginate(25));
    }

    /**
     * FR-9.7 — Revenue analytics grouped by city and hall.
     */
    public function revenueAnalytics(Request $request): JsonResponse
    {
        $bookings = Booking::with(['hall.venue'])
            ->whereIn('status', [Booking::STATUS_CONFIRMED, Booking::STATUS_COMPLETED])
            ->when($request->filled('from'), fn ($q) => $q->whereDate('event_date', '>=', $request->string('from')))
            ->when($request->filled('to'), fn ($q) => $q->whereDate('event_date', '<=', $request->string('to')))
            ->get();

        $byCity = $bookings->groupBy(fn ($b) => $b->hall->venue->city ?? 'Unknown')
            ->map(fn ($group, $city) => [
                'city' => $city,
                'bookings' => $group->count(),
                'revenue_pkr' => round((float) $group->sum('total_amount'), 2),
                'commission_pkr' => round((float) $group->sum('platform_commission'), 2),
            ])->values();

        $byHall = $bookings->groupBy('hall_id')
            ->map(fn ($group) => [
                'hall_id' => $group->first()->hall_id,
                'hall_name' => $group->first()->hall->name,
                'venue_name' => $group->first()->hall->venue->name,
                'city' => $group->first()->hall->venue->city,
                'bookings' => $group->count(),
                'revenue_pkr' => round((float) $group->sum('total_amount'), 2),
                'commission_pkr' => round((float) $group->sum('platform_commission'), 2),
            ])->values();

        return response()->json([
            'currency' => 'PKR',
            'by_city' => $byCity,
            'by_hall' => $byHall,
        ]);
    }

    /**
     * FR-9.7 — Export revenue report as CSV.
     */
    public function exportRevenueCsv(Request $request): StreamedResponse
    {
        $bookings = Booking::with(['hall.venue', 'customer'])
            ->whereIn('status', [Booking::STATUS_CONFIRMED, Booking::STATUS_COMPLETED])
            ->latest()
            ->get();

        return response()->streamDownload(function () use ($bookings) {
            $out = fopen('php://output', 'w');
            fputcsv($out, [
                'Booking Code', 'Event Date', 'City', 'Venue', 'Hall',
                'Customer', 'Status', 'Total (PKR)', 'Commission (PKR)', 'Owner Share (PKR)',
            ]);
            foreach ($bookings as $b) {
                fputcsv($out, [
                    $b->booking_code,
                    $b->event_date->format('Y-m-d'),
                    $b->hall->venue->city ?? '',
                    $b->hall->venue->name ?? '',
                    $b->hall->name ?? '',
                    $b->customer->name ?? '',
                    $b->status,
                    $b->total_amount,
                    $b->platform_commission,
                    $b->owner_share,
                ]);
            }
            fclose($out);
        }, 'wedora-revenue-report.csv', ['Content-Type' => 'text/csv']);
    }

    /**
     * FR-9.8 — Append-only chronological audit log.
     */
    public function auditLogs(Request $request): JsonResponse
    {
        $logs = AuditLog::with('user:id,name,email,role')
            ->latest('created_at')
            ->paginate(30);

        return response()->json($logs);
    }

    /**
     * FR-9.9 — Broadcast announcement.
     */
    public function broadcastAnnouncement(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'target_role' => ['required', 'in:All,Customer,Owner'],
            'title' => ['required', 'string', 'max:200'],
            'body' => ['required', 'string', 'max:3000'],
        ]);

        $announcement = Announcement::create([
            'created_by' => $request->user()->id,
            'target_role' => $validated['target_role'],
            'title' => $validated['title'],
            'body' => $validated['body'],
            'published_at' => now(),
        ]);

        $recipients = User::where('status', User::STATUS_ACTIVE)
            ->when($validated['target_role'] !== 'All', fn ($q) => $q->where('role', $validated['target_role']))
            ->pluck('id');

        foreach ($recipients as $userId) {
            AppNotification::notifyUser($userId, $announcement->title, $announcement->body, 'InApp', [
                'announcement_id' => $announcement->id,
            ]);
        }

        AuditLog::record(
            $request->user()->id,
            'broadcast_announcement',
            'Announcement',
            $announcement->id,
            null,
            $validated,
            null,
            $request->ip()
        );

        return response()->json([
            'message' => 'Announcement broadcasted successfully.',
            'announcement' => $announcement,
            'recipients_count' => $recipients->count(),
        ], 201);
    }
}

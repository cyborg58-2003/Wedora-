<?php

use App\Http\Controllers\Api\V1\Admin\AdminDashboardController;
use App\Http\Controllers\Api\V1\Admin\AdminSettingsController;
use App\Http\Controllers\Api\V1\Admin\AdminUserController;
use App\Http\Controllers\Api\V1\Admin\AdminVerificationController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\BookingController;
use App\Http\Controllers\Api\V1\HallController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\OwnerDashboardController;
use App\Http\Controllers\Api\V1\PublicVenueController;
use App\Http\Controllers\Api\V1\VendorVerificationController;
use App\Http\Controllers\Api\V1\VenueController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', function () {
        return response()->json([
            'status' => 'ok',
            'service' => 'wedora-api',
            'database' => config('database.default'),
            'timestamp' => now()->toIso8601String(),
        ]);
    });

    // Local-only HTML preview of the OTP email template
    if (app()->environment('local')) {
        Route::get('/dev/preview-otp-email', function () {
            return new \App\Mail\OtpVerificationMail('Hamza Tariq', '593890', 'verification');
        });
    }

    // Public browsing (Active venues & real-time hall calendar)
    Route::get('/venues', [PublicVenueController::class, 'index']);
    Route::get('/venues/{venue}', [PublicVenueController::class, 'show']);
    Route::get('/halls/{hall}/calendar', [BookingController::class, 'hallCalendar']);

    // M1: Public Authentication & OTP (Rate limited)
    Route::prefix('auth')->middleware('throttle:30,1')->group(function () {
        Route::post('/register', [AuthController::class, 'register']);
        Route::post('/verify-otp', [AuthController::class, 'verifyOtp']);
        Route::post('/resend-otp', [AuthController::class, 'resendOtp']);
        Route::post('/login', [AuthController::class, 'login']);
        Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
        Route::post('/reset-password', [AuthController::class, 'resetPassword']);
    });

    // Authenticated routes (All roles)
    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::get('/profile', [AuthController::class, 'profile']);
        Route::post('/profile', [AuthController::class, 'updateProfile']);

        Route::get('/notifications', [NotificationController::class, 'index']);
        Route::patch('/notifications/{notification}/read', [NotificationController::class, 'markRead']);

        // M6: Booking & Contract routes (Customer / Owner / Admin access enforced in controller)
        Route::get('/bookings/{booking}', [BookingController::class, 'show']);
        Route::put('/bookings/{booking}', [BookingController::class, 'update']);
        Route::delete('/bookings/{booking}', [BookingController::class, 'destroy']);
        Route::post('/bookings/{booking}/confirm', [BookingController::class, 'confirm']);
        Route::post('/bookings/{booking}/cancel', [BookingController::class, 'cancel']);
        Route::post('/contracts/{contract}/accept', [BookingController::class, 'acceptContract']);
        Route::get('/contracts/{contract}/download', [BookingController::class, 'downloadContract']);

        // Customer-only routes
        Route::middleware('role:Customer')->group(function () {
            Route::get('/my-bookings', [BookingController::class, 'myBookings']);
            Route::post('/bookings', [BookingController::class, 'store']);
            Route::post('/bookings/{booking}/reschedule', [BookingController::class, 'requestReschedule']);
        });

        // M1 (Vendor Verification) & M2 (Multi-Hall Owner Dashboard)
        Route::prefix('owner')->middleware('role:Owner')->group(function () {
            Route::get('/dashboard', [OwnerDashboardController::class, 'summary']);
            Route::get('/bookings', [OwnerDashboardController::class, 'bookings']);

            Route::get('/verification', [VendorVerificationController::class, 'status']);
            Route::post('/verification', [VendorVerificationController::class, 'submit']);

            Route::get('/venues', [VenueController::class, 'index']);
            Route::post('/venues', [VenueController::class, 'store']);
            Route::get('/venues/{venue}', [VenueController::class, 'show']);
            Route::put('/venues/{venue}', [VenueController::class, 'update']);
            Route::post('/venues/{venue}/publish', [VenueController::class, 'publish']);
            Route::post('/venues/{venue}/photos', [VenueController::class, 'uploadPhotos']);
            Route::put('/venues/{venue}/photos/reorder', [VenueController::class, 'reorderPhotos']);
            Route::delete('/venues/{venue}/photos/{photo}', [VenueController::class, 'deletePhoto']);

            Route::get('/venues/{venue}/halls', [HallController::class, 'index']);
            Route::post('/venues/{venue}/halls', [HallController::class, 'store']);
            Route::get('/halls/{hall}', [HallController::class, 'show']);
            Route::put('/halls/{hall}', [HallController::class, 'update']);
            Route::delete('/halls/{hall}', [HallController::class, 'destroy']);
            Route::patch('/halls/{hall}/status', [HallController::class, 'toggleStatus']);
            Route::post('/halls/{hall}/block-dates', [HallController::class, 'blockDates']);
            Route::post('/halls/{hall}/unblock-dates', [HallController::class, 'unblockDates']);

            Route::post('/reschedules/{reschedule}/respond', [BookingController::class, 'respondReschedule']);
        });

        // M9: Main Admin Panel
        Route::prefix('admin')->middleware('role:Admin')->group(function () {
            Route::get('/dashboard', [AdminDashboardController::class, 'dashboard']);
            Route::get('/bookings', [AdminDashboardController::class, 'bookings']);
            Route::get('/analytics/revenue', [AdminDashboardController::class, 'revenueAnalytics']);
            Route::get('/reports/revenue.csv', [AdminDashboardController::class, 'exportRevenueCsv']);
            Route::get('/audit-logs', [AdminDashboardController::class, 'auditLogs']);
            Route::post('/announcements', [AdminDashboardController::class, 'broadcastAnnouncement']);

            Route::get('/verifications', [AdminVerificationController::class, 'index']);
            Route::get('/verifications/{verificationRequest}', [AdminVerificationController::class, 'show']);
            Route::post('/verifications/{verificationRequest}/decision', [AdminVerificationController::class, 'decide']);

            Route::get('/users', [AdminUserController::class, 'index']);
            Route::patch('/users/{user}/status', [AdminUserController::class, 'updateStatus']);
            Route::delete('/users/{user}', [AdminUserController::class, 'destroy']);
            Route::patch('/halls/{hall}/status', [AdminUserController::class, 'updateHallStatus']);

            Route::get('/settings', [AdminSettingsController::class, 'index']);
            Route::put('/settings', [AdminSettingsController::class, 'update']);
        });
    });
});

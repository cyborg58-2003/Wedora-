<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Mail\OtpVerificationMail;
use App\Models\AppNotification;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class AuthController extends Controller
{
    /**
     * FR-1.1, FR-1.2, FR-1.3 — Register Customer or Hall Owner and issue 6-digit OTP.
     */
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'phone' => ['required', 'string', 'max:30', 'unique:users,phone'],
            'password' => ['required', 'string', 'min:8', 'regex:/[A-Za-z]/', 'regex:/[0-9]/'],
            'role' => ['required', Rule::in([User::ROLE_CUSTOMER, User::ROLE_OWNER])],
            'city' => ['nullable', 'string', 'max:100'],
        ], [
            'password.regex' => 'Password must be at least 8 characters and include both letters and digits.',
        ]);

        $otp = (string) random_int(100000, 999999);

        $user = User::create([
            'name' => $validated['name'],
            'email' => strtolower($validated['email']),
            'phone' => $validated['phone'],
            'password' => $validated['password'],
            'role' => $validated['role'],
            'city' => $validated['city'] ?? null,
            'status' => User::STATUS_UNVERIFIED,
            'otp_code' => $otp,
            'otp_expires_at' => now()->addMinutes(15),
            'otp_resend_count' => 1,
            'otp_last_sent_at' => now(),
        ]);

        AppNotification::notifyUser(
            $user->id,
            'Verify your Wedora account',
            "Your verification OTP is {$otp}. It expires in 15 minutes.",
            'Email'
        );

        $emailSent = $this->sendOtpEmail($user, $otp, 'verification');

        $response = [
            'message' => $emailSent
                ? 'Registration successful. A 6-digit OTP has been emailed to you.'
                : 'Registration successful. Please verify your account using your 6-digit OTP.',
            'email_sent' => $emailSent,
            'user' => $user->only(['id', 'name', 'email', 'phone', 'role', 'status']),
        ];

        return response()->json($response, 201);
    }

    /**
     * FR-1.3 — Verify 6-digit OTP; Customer -> Active, Owner -> Pending Verification.
     */
    public function verifyOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => ['required', 'string'], // email or phone
            'otp' => ['required', 'string', 'size:6'],
        ]);

        $user = $this->findByIdentifier($validated['identifier']);

        if (!$user || $user->otp_code !== $validated['otp']) {
            return response()->json(['message' => 'Invalid OTP or account not found.'], 422);
        }

        if (!$user->otp_expires_at || $user->otp_expires_at->isPast()) {
            return response()->json(['message' => 'OTP has expired. Please request a new OTP.'], 422);
        }

        $nextStatus = $user->isOwner()
            ? User::STATUS_PENDING_VERIFICATION
            : User::STATUS_ACTIVE;

        $user->update([
            'status' => $nextStatus,
            'email_verified_at' => now(),
            'otp_code' => null,
            'otp_expires_at' => null,
        ]);

        $token = $user->createToken('wedora-auth')->plainTextToken;

        return response()->json([
            'message' => $user->isOwner()
                ? 'Account verified. Please submit your vendor verification documents.'
                : 'Account verified and activated.',
            'token' => $token,
            'user' => $user->fresh()->load('vendorProfile'),
        ]);
    }

    /**
     * UC-01 Alternate 5a — Resend OTP (max 3 per hour).
     */
    public function resendOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => ['required', 'string'],
        ]);

        $user = $this->findByIdentifier($validated['identifier']);
        if (!$user) {
            return response()->json(['message' => 'Account not found.'], 404);
        }

        $withinHour = $user->otp_last_sent_at && $user->otp_last_sent_at->gt(now()->subHour());
        $resendCount = $withinHour ? $user->otp_resend_count : 0;

        if ($resendCount >= 3) {
            return response()->json([
                'message' => 'Maximum OTP resend limit (3 per hour) reached. Please try again later.',
            ], 429);
        }

        $otp = (string) random_int(100000, 999999);
        $user->update([
            'otp_code' => $otp,
            'otp_expires_at' => now()->addMinutes(15),
            'otp_resend_count' => $resendCount + 1,
            'otp_last_sent_at' => now(),
        ]);

        $emailSent = $this->sendOtpEmail($user, $otp, 'verification');

        $payload = [
            'message' => $emailSent ? 'A new OTP has been emailed to you.' : 'A new OTP has been generated.',
            'email_sent' => $emailSent,
        ];

        return response()->json($payload);
    }

    /**
     * FR-1.5, FR-1.6, Listing 8 — Login with email or phone; 5 failures -> 15 min lockout.
     */
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => ['required', 'string'], // email or phone
            'password' => ['required', 'string'],
        ]);

        $user = $this->findByIdentifier($validated['identifier']);

        if (!$user) {
            return response()->json(['message' => 'Invalid credentials.'], 401);
        }

        if (in_array($user->status, [User::STATUS_SUSPENDED, User::STATUS_DELETED], true)) {
            return response()->json([
                'message' => 'Your account is suspended. Please contact support.',
            ], 403);
        }

        if ($user->status === User::STATUS_UNVERIFIED) {
            return response()->json([
                'message' => 'Account not verified yet. Please verify your OTP first.',
            ], 403);
        }

        if ($user->locked_until && $user->locked_until->isFuture()) {
            return response()->json([
                'message' => 'Account temporarily locked due to failed login attempts. Try again later.',
                'locked_until' => $user->locked_until->toIso8601String(),
            ], 423);
        }

        if (!Hash::check($validated['password'], $user->password)) {
            $attempts = $user->failed_login_attempts + 1;
            $updates = ['failed_login_attempts' => $attempts];
            if ($attempts >= 5) {
                $updates['locked_until'] = now()->addMinutes(15);
            }
            $user->update($updates);

            return response()->json([
                'message' => $attempts >= 5
                    ? 'Account locked for 15 minutes after 5 consecutive failed login attempts.'
                    : 'Invalid credentials.',
                'attempts_remaining' => max(0, 5 - $attempts),
            ], $attempts >= 5 ? 423 : 401);
        }

        $user->update([
            'failed_login_attempts' => 0,
            'locked_until' => null,
        ]);

        $token = $user->createToken('wedora-auth')->plainTextToken;

        return response()->json([
            'message' => 'Login successful.',
            'token' => $token,
            'user' => $user->load('vendorProfile'),
        ]);
    }

    /**
     * FR-1.5 — Logout and revoke current bearer token.
     */
    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json(['message' => 'Logged out successfully.']);
    }

    /**
     * FR-1.5 — Request password reset OTP.
     */
    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => ['required', 'string'],
        ]);

        $user = $this->findByIdentifier($validated['identifier']);
        if (!$user) {
            return response()->json(['message' => 'If the account exists, a reset OTP has been sent.']);
        }

        $otp = (string) random_int(100000, 999999);
        $user->update([
            'otp_code' => $otp,
            'otp_expires_at' => now()->addMinutes(15),
        ]);

        AppNotification::notifyUser(
            $user->id,
            'Password Reset OTP',
            "Use OTP {$otp} to reset your Wedora password. Valid for 15 minutes.",
            'Email'
        );

        $this->sendOtpEmail($user, $otp, 'reset');

        $payload = ['message' => 'If the account exists, a reset OTP has been sent.'];

        return response()->json($payload);
    }

    /**
     * FR-1.5 — Reset password using OTP and revoke all existing tokens.
     */
    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => ['required', 'string'],
            'otp' => ['required', 'string', 'size:6'],
            'password' => ['required', 'string', 'min:8', 'regex:/[A-Za-z]/', 'regex:/[0-9]/', 'confirmed'],
        ]);

        $user = $this->findByIdentifier($validated['identifier']);
        if (!$user || $user->otp_code !== $validated['otp'] || !$user->otp_expires_at || $user->otp_expires_at->isPast()) {
            return response()->json(['message' => 'Invalid or expired reset OTP.'], 422);
        }

        $user->update([
            'password' => $validated['password'],
            'otp_code' => null,
            'otp_expires_at' => null,
            'failed_login_attempts' => 0,
            'locked_until' => null,
        ]);

        // Close all active sessions per UC-02
        $user->tokens()->delete();

        return response()->json(['message' => 'Password reset successful. Please log in again.']);
    }

    /**
     * FR-1.11 — Get authenticated user profile.
     */
    public function profile(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $request->user()->load('vendorProfile'),
        ]);
    }

    /**
     * FR-1.11 — Update authenticated user profile (name, phone, city, photo, password).
     */
    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'phone' => ['sometimes', 'string', 'max:30', Rule::unique('users', 'phone')->ignore($user->id)],
            'city' => ['sometimes', 'nullable', 'string', 'max:100'],
            'password' => ['sometimes', 'string', 'min:8', 'regex:/[A-Za-z]/', 'regex:/[0-9]/', 'confirmed'],
            'photo' => ['sometimes', 'image', 'mimes:jpg,jpeg,png', 'max:5120'],
        ]);

        if ($request->hasFile('photo')) {
            if ($user->profile_photo) {
                Storage::disk('public')->delete($user->profile_photo);
            }
            $validated['profile_photo'] = $request->file('photo')->store('profile-photos', 'public');
            unset($validated['photo']);
        }

        $user->update($validated);

        return response()->json([
            'message' => 'Profile updated successfully.',
            'user' => $user->fresh()->load('vendorProfile'),
        ]);
    }

    private function sendOtpEmail(User $user, string $otp, string $purpose = 'verification'): bool
    {
        try {
            Mail::to($user->email)->send(new OtpVerificationMail($user->name, $otp, $purpose));
            return config('mail.default') !== 'log';
        } catch (\Throwable $e) {
            Log::warning('Wedora OTP email failed to dispatch via ' . config('mail.default') . ': ' . $e->getMessage());
            return false;
        }
    }

    private function findByIdentifier(string $identifier): ?User
    {
        $clean = trim($identifier);
        return User::where('email', strtolower($clean))
            ->orWhere('phone', $clean)
            ->first();
    }
}

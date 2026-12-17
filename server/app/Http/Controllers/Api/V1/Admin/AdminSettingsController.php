<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\PlatformSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminSettingsController extends Controller
{
    /**
     * FR-9.6, UC-21 — Get current platform configuration.
     */
    public function index(): JsonResponse
    {
        return response()->json([
            'settings' => [
                'commission_rate' => (float) PlatformSetting::getValue('commission_rate', 10),
                'tax_rate' => (float) PlatformSetting::getValue('tax_rate', 5),
                'advance_percent' => (float) PlatformSetting::getValue('advance_percent', 25),
                'hold_minutes' => (int) PlatformSetting::getValue('hold_minutes', 30),
                'refund_tiers' => PlatformSetting::getValue('refund_tiers', [
                    '30_plus_days' => 80,
                    '15_to_29_days' => 50,
                    '7_to_14_days' => 25,
                    'under_7_days' => 0,
                ]),
            ],
        ]);
    }

    /**
     * FR-9.6, UC-21 — Update commission, tax, hold duration, and refund tiers (applies to new bookings only).
     */
    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'commission_rate' => ['sometimes', 'numeric', 'min:0', 'max:100'],
            'tax_rate' => ['sometimes', 'numeric', 'min:0', 'max:100'],
            'advance_percent' => ['sometimes', 'numeric', 'min:1', 'max:100'],
            'hold_minutes' => ['sometimes', 'integer', 'min:5', 'max:180'],
            'refund_tiers' => ['sometimes', 'array'],
            'refund_tiers.30_plus_days' => ['required_with:refund_tiers', 'numeric', 'min:0', 'max:100'],
            'refund_tiers.15_to_29_days' => ['required_with:refund_tiers', 'numeric', 'min:0', 'max:100'],
            'refund_tiers.7_to_14_days' => ['required_with:refund_tiers', 'numeric', 'min:0', 'max:100'],
            'refund_tiers.under_7_days' => ['required_with:refund_tiers', 'numeric', 'min:0', 'max:100'],
            'effective_from' => ['sometimes', 'date'],
        ]);

        $effectiveFrom = $validated['effective_from'] ?? now()->toDateString();
        unset($validated['effective_from']);

        $oldValues = [];
        foreach ($validated as $key => $value) {
            $oldValues[$key] = PlatformSetting::getValue($key);
            PlatformSetting::setValue($key, $value, $request->user()->id, $effectiveFrom);
        }

        AuditLog::record(
            $request->user()->id,
            'update_platform_settings',
            'PlatformSetting',
            null,
            $oldValues,
            $validated,
            'Platform policy updated (effective ' . $effectiveFrom . ')',
            $request->ip()
        );

        return response()->json([
            'message' => 'Platform settings updated. Changes apply to new bookings only.',
            'effective_from' => $effectiveFrom,
        ]);
    }
}

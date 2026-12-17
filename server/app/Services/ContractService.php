<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Contract;
use App\Models\PlatformSetting;
use Illuminate\Support\Facades\Storage;

class ContractService
{
    /**
     * FR-6.6, FR-6.7, Listing 10 — Generate and store a versioned digital contract.
     */
    public function generate(Booking $booking): Contract
    {
        $booking->loadMissing(['customer', 'hall.venue.vendorProfile.user']);

        $owner = $booking->hall->venue->vendorProfile->user;
        $nextVersion = ($booking->contracts()->max('version') ?? 0) + 1;

        $refundPolicy = PlatformSetting::getValue('refund_tiers', [
            '30_plus_days' => 80,
            '15_to_29_days' => 50,
            '7_to_14_days' => 25,
            'under_7_days' => 0,
        ]);

        $terms = $booking->hall->terms
            ?? $booking->hall->venue->terms
            ?? 'Standard Wedora venue booking terms apply. Remaining balance is due before the event date as agreed.';

        $html = $this->renderContractHtml($booking, $owner->name, $nextVersion, $terms, $refundPolicy);

        $filePath = "private/contracts/{$booking->booking_code}_v{$nextVersion}.html";
        Storage::disk('local')->put($filePath, $html);

        return Contract::create([
            'booking_id' => $booking->id,
            'version' => $nextVersion,
            'file_path' => $filePath,
            'terms_snapshot' => $terms,
            'cancellation_policy_snapshot' => $refundPolicy,
        ]);
    }

    private function renderContractHtml(
        Booking $booking,
        string $ownerName,
        int $version,
        string $terms,
        array $refundPolicy
    ): string {
        $venueName = e($booking->hall->venue->name);
        $hallName = e($booking->hall->name);
        $customerName = e($booking->customer->name);
        $customerPhone = e($booking->customer->phone);
        $ownerEscaped = e($ownerName);
        $termsEscaped = nl2br(e($terms));
        $remaining = number_format((float) $booking->total_amount - (float) $booking->advance_amount, 2);

        return <<<HTML
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Wedora Digital Contract — {$booking->booking_code} (v{$version})</title>
  <style>
    body { font-family: Georgia, serif; color: #0b132b; max-width: 800px; margin: 24px auto; padding: 24px; border: 1px solid #d4af37; }
    h1 { margin: 0 0 4px; color: #0b132b; }
    .meta { color: #475569; font-size: 13px; margin-bottom: 20px; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; }
    th { background: #f8fafc; }
    .section { margin-top: 20px; }
  </style>
</head>
<body>
  <h1>Wedora Digital Booking Agreement</h1>
  <div class="meta">Booking Code: <strong>{$booking->booking_code}</strong> | Contract Version: <strong>v{$version}</strong> | Generated: {$booking->confirmed_at}</div>

  <div class="section">
    <h3>1. Parties &amp; Venue</h3>
    <p><strong>Customer:</strong> {$customerName} ({$customerPhone})</p>
    <p><strong>Hall Owner:</strong> {$ownerEscaped}</p>
    <p><strong>Venue &amp; Hall:</strong> {$venueName} — {$hallName} ({$booking->hall->type})</p>
    <p><strong>Event Date &amp; Slot:</strong> {$booking->event_date->format('Y-m-d')} ({$booking->time_slot}) | <strong>Guests:</strong> {$booking->guest_count}</p>
  </div>

  <div class="section">
    <h3>2. Itemised Financial Summary (PKR)</h3>
    <table>
      <tr><th>Component</th><th>Amount (PKR)</th></tr>
      <tr><td>Venue Rent</td><td>{$booking->venue_rent}</td></tr>
      <tr><td>Catering</td><td>{$booking->catering_cost}</td></tr>
      <tr><td>Extra Services</td><td>{$booking->extras_cost}</td></tr>
      <tr><td>Applicable Tax</td><td>{$booking->tax_amount}</td></tr>
      <tr><th>Grand Total</th><th>{$booking->total_amount}</th></tr>
      <tr><td>Advance Paid (Confirmation)</td><td>{$booking->advance_amount}</td></tr>
      <tr><td>Remaining Balance (Before Event)</td><td>{$remaining}</td></tr>
    </table>
  </div>

  <div class="section">
    <h3>3. Cancellation &amp; Refund Policy</h3>
    <ul>
      <li>30+ days before event: {$refundPolicy['30_plus_days']}% refund of amount paid</li>
      <li>15 to 29 days before event: {$refundPolicy['15_to_29_days']}% refund of amount paid</li>
      <li>7 to 14 days before event: {$refundPolicy['7_to_14_days']}% refund of amount paid</li>
      <li>Under 7 days before event: {$refundPolicy['under_7_days']}% refund</li>
    </ul>
  </div>

  <div class="section">
    <h3>4. Terms &amp; Conditions</h3>
    <p>{$termsEscaped}</p>
  </div>
</body>
</html>
HTML;
    }
}

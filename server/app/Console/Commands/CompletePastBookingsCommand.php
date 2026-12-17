<?php

namespace App\Console\Commands;

use App\Services\BookingService;
use Illuminate\Console\Command;

class CompletePastBookingsCommand extends Command
{
    protected $signature = 'wedora:complete-bookings';
    protected $description = 'Mark confirmed bookings whose event date has passed as Completed (FR-6.9)';

    public function handle(BookingService $bookingService): int
    {
        $count = $bookingService->completePastBookings();
        $this->info("Marked {$count} past booking(s) as Completed.");
        return self::SUCCESS;
    }
}

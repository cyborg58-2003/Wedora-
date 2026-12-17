<?php

namespace App\Console\Commands;

use App\Services\BookingService;
use Illuminate\Console\Command;

class ExpireBookingHoldsCommand extends Command
{
    protected $signature = 'wedora:expire-holds';
    protected $description = 'Expire unpaid booking holds and release their calendar slots (M6)';

    public function handle(BookingService $bookingService): int
    {
        $count = $bookingService->expireHolds();
        $this->info("Expired {$count} unpaid booking hold(s).");
        return self::SUCCESS;
    }
}

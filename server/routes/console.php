<?php

use Illuminate\Support\Facades\Schedule;

// M6 Scheduler Jobs (SRDS Section 5.6.2 & FR-6.9)
Schedule::command('wedora:expire-holds')->everyMinute();
Schedule::command('wedora:complete-bookings')->dailyAt('00:15');

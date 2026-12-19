<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->string('booking_group', 30)->nullable()->after('booking_code')->index();
            $table->string('event_type', 40)->nullable()->after('time_slot'); // Mehndi, Baraat, Walima, Nikah
            $table->string('menu_name', 120)->nullable()->after('event_type');
        });
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropColumn(['booking_group', 'event_type', 'menu_name']);
        });
    }
};

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->string('booking_code', 30)->unique();
            $table->foreignId('customer_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('hall_id')->constrained('halls')->cascadeOnDelete();
            $table->unsignedBigInteger('package_id')->nullable(); // For M3 integration
            $table->date('event_date')->index();
            $table->string('time_slot', 30); // day, evening
            $table->unsignedInteger('guest_count');
            $table->decimal('venue_rent', 12, 2)->default(0);
            $table->decimal('catering_cost', 12, 2)->default(0);
            $table->decimal('extras_cost', 12, 2)->default(0);
            $table->decimal('tax_amount', 12, 2)->default(0);
            $table->decimal('total_amount', 12, 2);
            $table->decimal('advance_amount', 12, 2);
            $table->decimal('commission_rate', 5, 2)->default(10.00);
            $table->decimal('platform_commission', 12, 2)->default(0);
            $table->decimal('owner_share', 12, 2)->default(0);
            $table->string('status', 30)->default('Pending Payment')->index();
            // Pending Payment, Confirmed, Expired, Cancelled, Completed, Disputed
            $table->timestamp('hold_expires_at')->nullable()->index();
            $table->text('special_requests')->nullable();
            $table->text('cancellation_reason')->nullable();
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('calendar_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('hall_id')->constrained('halls')->cascadeOnDelete();
            $table->foreignId('booking_id')->nullable()->constrained('bookings')->nullOnDelete();
            $table->date('entry_date')->index();
            $table->string('slot', 30); // day, evening
            $table->string('state', 20)->default('Free')->index(); // Free, Held, Booked, Blocked
            $table->string('block_reason')->nullable();
            $table->timestamps();

            $table->unique(['hall_id', 'entry_date', 'slot']);
        });

        Schema::create('contracts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained('bookings')->cascadeOnDelete();
            $table->unsignedInteger('version')->default(1);
            $table->string('file_path');
            $table->longText('terms_snapshot');
            $table->json('cancellation_policy_snapshot')->nullable();
            $table->timestamp('accepted_at')->nullable();
            $table->string('accepted_ip', 45)->nullable();
            $table->timestamps();

            $table->unique(['booking_id', 'version']);
        });

        Schema::create('reschedule_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('booking_id')->constrained('bookings')->cascadeOnDelete();
            $table->foreignId('requested_by')->constrained('users')->cascadeOnDelete();
            $table->date('new_event_date');
            $table->string('new_time_slot', 30);
            $table->text('reason')->nullable();
            $table->string('status', 20)->default('Pending')->index(); // Pending, Approved, Rejected
            $table->text('owner_response')->nullable();
            $table->timestamp('responded_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reschedule_requests');
        Schema::dropIfExists('contracts');
        Schema::dropIfExists('calendar_entries');
        Schema::dropIfExists('bookings');
    }
};

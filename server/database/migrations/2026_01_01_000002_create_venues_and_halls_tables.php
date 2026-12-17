<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('venues', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vendor_profile_id')->constrained('vendor_profiles')->cascadeOnDelete();
            $table->string('name');
            $table->text('description')->nullable();
            $table->text('address');
            $table->string('city', 100)->index();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->json('facilities')->nullable();
            $table->string('parking_info')->nullable();
            $table->string('contact_phone', 30)->nullable();
            $table->text('terms')->nullable();
            $table->string('status', 30)->default('Draft')->index();
            // Draft, Pending Verification, Active, Inactive, Suspended
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('venue_photos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('venue_id')->constrained('venues')->cascadeOnDelete();
            $table->string('file_path');
            $table->string('caption')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_primary')->default(false);
            $table->timestamps();
        });

        Schema::create('halls', function (Blueprint $table) {
            $table->id();
            $table->foreignId('venue_id')->constrained('venues')->cascadeOnDelete();
            $table->string('name');
            $table->string('type', 30)->default('Hall'); // Hall, Marquee, Lawn
            $table->unsignedInteger('capacity');
            $table->decimal('base_price', 12, 2);
            $table->text('description')->nullable();
            $table->json('working_slots')->nullable(); // e.g. ["day", "evening"]
            $table->text('terms')->nullable();
            $table->string('status', 30)->default('Active')->index(); // Active, Pending Verification, Inactive, Suspended
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['venue_id', 'name']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('halls');
        Schema::dropIfExists('venue_photos');
        Schema::dropIfExists('venues');
    }
};

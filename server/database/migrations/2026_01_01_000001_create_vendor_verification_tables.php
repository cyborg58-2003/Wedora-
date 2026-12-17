<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vendor_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->string('legal_name');
            $table->string('business_name');
            $table->text('cnic'); // Stored encrypted via Eloquent cast
            $table->string('contact_phone', 30);
            $table->text('address');
            $table->string('city', 100)->nullable();
            $table->unsignedInteger('seating_capacity')->nullable();
            $table->decimal('base_pricing', 12, 2)->nullable();
            $table->json('facilities')->nullable();
            $table->string('verification_status', 30)->default('Registered')->index();
            // Registered, Documents Submitted, Under Review, Approved, Rejected, Need Info, Suspended
            $table->timestamps();
        });

        Schema::create('verification_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vendor_profile_id')->constrained('vendor_profiles')->cascadeOnDelete();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedInteger('version')->default(1);
            $table->string('status', 30)->default('Submitted')->index();
            // Submitted, Under Review, Approved, Rejected, Need Info
            $table->text('rejection_reason')->nullable();
            $table->text('admin_notes')->nullable();
            $table->timestamp('submitted_at')->useCurrent();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('verification_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('verification_request_id')->constrained('verification_requests')->cascadeOnDelete();
            $table->string('doc_type', 50); // cnic, ownership_proof, rent_proof, venue_photo
            $table->string('original_name');
            $table->string('file_path');
            $table->string('mime_type', 100)->nullable();
            $table->unsignedBigInteger('file_size')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('verification_documents');
        Schema::dropIfExists('verification_requests');
        Schema::dropIfExists('vendor_profiles');
    }
};

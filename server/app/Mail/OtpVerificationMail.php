<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class OtpVerificationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $userName,
        public string $otpCode,
        public string $purpose = 'verification'
    ) {}

    public function envelope(): Envelope
    {
        $subject = $this->purpose === 'reset'
            ? "Reset Your Wedora Password — Code: {$this->otpCode}"
            : "Verify Your Wedora Account — Code: {$this->otpCode}";

        return new Envelope(
            subject: $subject,
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.otp-verification',
        );
    }
}

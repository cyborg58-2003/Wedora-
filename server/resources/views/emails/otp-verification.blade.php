<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <title>Wedora Verification Code</title>
</head>
<body style="margin:0;padding:0;background-color:#F5F5F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1D1D1F;-webkit-font-smoothing:antialiased;">
  <!-- Inbox Preview Text -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
    Your Wedora verification code is {{ $otpCode }}. Valid for 15 minutes.
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F5F5F7;padding:40px 16px;">
    <tr>
      <td align="center">
        <!-- Main Elevated Card -->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px;background-color:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #E5E5EA;box-shadow:0 12px 36px rgba(0,0,0,0.06);">
          <!-- Luxury Top Accent Bar -->
          <tr>
            <td style="height:5px;background-color:#E11D48;font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Brand Header -->
          <tr>
            <td style="background-color:#1D1D1F;padding:28px 36px;text-align:center;">
              <table role="presentation" cellspacing="0" cellpadding="0" align="center">
                <tr>
                  <td style="width:40px;height:40px;border-radius:12px;background-color:#E11D48;color:#FFFFFF;font-size:20px;font-weight:800;text-align:center;vertical-align:middle;">
                    W
                  </td>
                  <td style="padding-left:12px;text-align:left;vertical-align:middle;">
                    <div style="font-size:22px;font-weight:800;letter-spacing:-0.03em;color:#FFFFFF;line-height:1;">
                      wedora
                    </div>
                    <div style="font-size:10px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#A1A1A6;margin-top:4px;">
                      Verified Marriage Halls &amp; Venues
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:36px 36px 28px;text-align:center;">
              <span style="display:inline-block;padding:6px 14px;border-radius:999px;background-color:#FFF1F2;color:#E11D48;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;">
                {{ $purpose === 'reset' ? 'Security · Password Reset' : 'Account Verification' }}
              </span>

              <h1 style="margin:18px 0 0;font-size:26px;font-weight:700;letter-spacing:-0.03em;color:#1D1D1F;line-height:1.2;">
                {{ $purpose === 'reset' ? 'Reset your password' : 'Confirm your email address' }}
              </h1>

              <p style="margin:12px 0 0;font-size:14px;line-height:1.65;color:#6E6E73;">
                Assalam-o-Alaikum <strong style="color:#1D1D1F;">{{ $userName }}</strong>,<br />
                Enter the 6-digit verification code below to {{ $purpose === 'reset' ? 'reset your password' : 'activate your Wedora account' }}.
              </p>

              <!-- 6 Individual Tactile OTP Digit Tiles -->
              <table role="presentation" cellspacing="0" cellpadding="0" align="center" style="margin:28px auto 22px;">
                <tr>
                  @foreach(str_split($otpCode) as $digit)
                    <td style="padding:0 4px;">
                      <div style="width:46px;height:56px;line-height:56px;border-radius:14px;background-color:#F5F5F7;border:1.5px solid #E5E5EA;font-size:28px;font-weight:800;color:#1D1D1F;text-align:center;font-family:'SF Mono',ui-monospace,Menlo,Consolas,monospace;">
                        {{ $digit }}
                      </div>
                    </td>
                  @endforeach
                </tr>
              </table>

              <!-- Expiry Pill -->
              <p style="margin:0;font-size:12px;font-weight:600;color:#E11D48;">
                This code expires in 15 minutes
              </p>

              <!-- Security Notice Card -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:26px;">
                <tr>
                  <td style="background-color:#FAFAFC;border:1px solid #F0F0F2;border-radius:16px;padding:16px 20px;text-align:left;">
                    <p style="margin:0;font-size:12px;line-height:1.6;color:#6E6E73;">
                      <strong style="color:#1D1D1F;">Security tip:</strong> Wedora staff will never ask for this code by phone or WhatsApp. If you did not create an account, you can safely ignore this email.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Clean Apple Footer -->
          <tr>
            <td style="padding:20px 36px;background-color:#FAFAFC;border-top:1px solid #F0F0F2;text-align:center;">
              <p style="margin:0;font-size:11px;font-weight:600;color:#6E6E73;">
                Wedora &middot; Wah Cantt &middot; Islamabad &middot; Rawalpindi &middot; Lahore
              </p>
              <p style="margin:6px 0 0;font-size:11px;color:#86868B;">
                &copy; {{ date('Y') }} Wedora Platform. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>

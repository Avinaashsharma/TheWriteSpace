import { BrevoClient } from '@getbrevo/brevo';

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Send a 6-digit email verification OTP via Brevo's transactional email API.
 */
export const sendOtpEmail = async ({ toEmail, toName, otp, expiresInMinutes = 10 }) => {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();
  const senderName = process.env.BREVO_SENDER_NAME?.trim() || 'WriteSpace';

  if (!apiKey || !senderEmail) {
    throw new Error('Email service is not configured');
  }

  const client = new BrevoClient({
    apiKey,
    timeoutInSeconds: 10,
    maxRetries: 1,
  });

  const safeName = escapeHtml(toName || 'there');
  const safeOtp = escapeHtml(otp);

  return client.transactionalEmails.sendTransacEmail({
    sender: {
      email: senderEmail,
      name: senderName,
    },
    to: [{ email: toEmail, name: toName || toEmail }],
    subject: 'Verify your TheWriteSpace email address',
    htmlContent: `
      <div style="font-family: Arial, sans-serif; color: #12271f; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e7e4d8; border-radius: 12px; background: #faf8f1;">
        <h2 style="margin: 0 0 12px; color: #163c2e;">Verify your TheWriteSpace email</h2>
        <p style="margin: 0 0 16px; line-height: 1.6;">Hi ${safeName},</p>
        <p style="margin: 0 0 16px; line-height: 1.6;">Use the 6-digit verification code below to activate your TheWriteSpace account:</p>
        <div style="margin: 20px 0; padding: 16px; text-align: center; background: #163c2e; color: #c8ee6b; font-size: 28px; font-weight: 700; letter-spacing: 8px; border-radius: 8px;">
          ${safeOtp}
        </div>
        <p style="margin: 0 0 12px; font-size: 14px; color: #5b6b60;">This code expires in ${expiresInMinutes} minutes. If you did not create a TheWriteSpace account, you can safely ignore this email.</p>
      </div>
    `,
    textContent: `Hi ${toName || 'there'},\n\nYour TheWriteSpace verification code is: ${otp}\n\nThis code expires in ${expiresInMinutes} minutes.\n\nIf you did not create a TheWriteSpace account, you can safely ignore this email.`,
  });
};

import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { getApiErrorMessage } from '../api/axios';
import ErrorMessage from '../components/common/ErrorMessage';
import useAuth from '../hooks/useAuth';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_REGEX = /^\d{6}$/;

const VerifyEmail = () => {
  const { isAuthenticated, verifyEmail, resendOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const initialEmail = location.state?.email || searchParams.get('email') || '';
  const initialNotice = location.state?.notice || '';
  const initialNoticeType = location.state?.noticeType || 'success';
  const initialCooldown = Math.max(0, Number(location.state?.cooldownSeconds) || 0);

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState(initialNoticeType === 'error' ? initialNotice : '');
  const [statusMessage, setStatusMessage] = useState(
    initialNoticeType === 'success' ? initialNotice : ''
  );
  const [cooldown, setCooldown] = useState(initialCooldown);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleVerifySubmit = async (event) => {
    event.preventDefault();
    setError('');
    setStatusMessage('');

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedOtp = otp.trim();

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (!OTP_REGEX.test(normalizedOtp)) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    setIsVerifying(true);
    try {
      await verifyEmail(normalizedEmail, normalizedOtp);
      navigate('/', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Verification failed. Please check your code.'));
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setStatusMessage('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      setError('Please enter a valid email address to resend the code.');
      return;
    }

    setIsResending(true);
    try {
      const data = await resendOtp(normalizedEmail);
      setStatusMessage(data.message || 'A new verification code has been sent to your email.');
      setCooldown(Math.max(0, Number(data.cooldownSeconds) || 60));
      setOtp('');
    } catch (err) {
      const retryAfter = Number(err?.response?.data?.retryAfterSeconds);
      if (retryAfter > 0) {
        setCooldown(retryAfter);
      }
      setError(getApiErrorMessage(err, 'Failed to resend verification code.'));
    } finally {
      setIsResending(false);
    }
  };

  return (
    <section className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h1>Verify your email</h1>
          <p>Enter the 6-digit code sent to your inbox to activate your TheWriteSpace account.</p>
        </div>

        <ErrorMessage message={error} />

        {statusMessage && (
          <div className="success-banner" role="status">
            <span>{statusMessage}</span>
          </div>
        )}

        <form onSubmit={handleVerifySubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="verify-email">Email</label>
            <input
              id="verify-email"
              name="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="verify-otp">Verification Code</label>
            <input
              id="verify-otp"
              name="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              className="otp-input"
              value={otp}
              onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={isVerifying || isResending}
          >
            {isVerifying ? 'Verifying...' : 'Verify email'}
          </button>
        </form>

        <div className="verify-resend-row">
          <span className="verify-resend-text">Didn&apos;t receive the code?</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleResend}
            disabled={isResending || isVerifying || cooldown > 0}
          >
            {isResending
              ? 'Sending...'
              : cooldown > 0
                ? `Resend in ${cooldown}s`
                : 'Resend code'}
          </button>
        </div>

        <p className="auth-footer">
          Already verified?{' '}
          <Link to="/login" className="text-link">
            Log in
          </Link>
        </p>
      </div>
    </section>
  );
};

export default VerifyEmail;

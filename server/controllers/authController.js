import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import formatUser from '../utils/formatUser.js';
import generateToken from '../utils/generateToken.js';
import { sendOtpEmail } from '../utils/sendEmail.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_REGEX = /^\d{6}$/;

const OTP_TTL_MINUTES = 10;
const OTP_TTL_MS = OTP_TTL_MINUTES * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OTP_RESEND_COOLDOWN_MS = OTP_RESEND_COOLDOWN_SECONDS * 1000;
const OTP_RESEND_LIMIT = 5;
const OTP_RESEND_WINDOW_MS = 60 * 60 * 1000;

const OTP_FIELDS_SELECT = '+otpHash +otpExpires +otpAttempts +otpLastSentAt +otpResendCount +otpResendWindowStart';

const generateOtp = () => crypto.randomInt(100000, 1000000).toString();

const clearOtpFields = (user) => {
  user.otpHash = undefined;
  user.otpExpires = undefined;
  user.otpAttempts = 0;
  user.otpLastSentAt = undefined;
  user.otpResendCount = 0;
  user.otpResendWindowStart = undefined;
};

/**
 * Register a new unverified user account, hash a 6-digit OTP, and send it via Brevo.
 * POST /api/auth/register (Public)
 */
export const registerUser = async (req, res) => {
  const { name, email, password } = req.body || {};

  if (
    typeof name !== 'string' ||
    !name.trim() ||
    typeof email !== 'string' ||
    !email.trim() ||
    typeof password !== 'string' ||
    !password
  ) {
    return res.status(400).json({ message: 'Name, email, and password are required' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    return res.status(400).json({ message: 'Please provide a valid email address' });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    if (existingUser.isVerified === false) {
      return res.status(409).json({
        message:
          'This email is already registered but not verified yet. Enter your code or click "Resend code" below to get a fresh one.',
        requiresVerification: true,
        email: existingUser.email,
      });
    }
    return res.status(409).json({ message: 'User with this email already exists' });
  }

  const otp = generateOtp();
  const otpHash = await bcrypt.hash(otp, 10);
  const now = new Date();

  let user;
  try {
    user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      isVerified: false,
      otpHash,
      otpExpires: new Date(now.getTime() + OTP_TTL_MS),
      otpAttempts: 0,
      otpLastSentAt: now,
      otpResendCount: 0,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'User with this email already exists' });
    }
    throw error;
  }

  try {
    await sendOtpEmail({
      toEmail: user.email,
      toName: user.name,
      otp,
      expiresInMinutes: OTP_TTL_MINUTES,
    });
  } catch (error) {
    console.error(`Failed to send verification email: ${error.message}`);
    // Roll back the newly created unverified account so a failed email send never strands the email.
    await User.deleteOne({ _id: user._id, isVerified: false });

    return res.status(502).json({
      message: 'We could not send the verification email right now. Please try signing up again.',
    });
  }

  return res.status(201).json({
    message: 'Verification code sent to your email address.',
    requiresVerification: true,
    email: user.email,
    cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
  });
};

/**
 * Verify a user's email with the 6-digit OTP, activate the account, and return a JWT.
 * POST /api/auth/verify-email (Public)
 */
export const verifyEmail = async (req, res) => {
  const { email, otp } = req.body || {};

  if (typeof email !== 'string' || !email.trim() || typeof otp !== 'string') {
    return res.status(400).json({ message: 'Email and 6-digit verification code are required' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const normalizedOtp = otp.trim();

  if (!EMAIL_REGEX.test(normalizedEmail)) {
    return res.status(400).json({ message: 'Please provide a valid email address' });
  }

  if (!OTP_REGEX.test(normalizedOtp)) {
    return res.status(400).json({ message: 'Verification code must be a 6-digit number' });
  }

  const user = await User.findOne({ email: normalizedEmail }).select(OTP_FIELDS_SELECT);
  if (!user) {
    return res.status(404).json({ message: 'No account found for this email address' });
  }

  if (user.isVerified !== false) {
    return res.status(400).json({ message: 'Email is already verified. You can log in.' });
  }

  if (!user.otpHash || !user.otpExpires) {
    return res.status(400).json({ message: 'No active verification code. Please request a new code.' });
  }

  if (user.otpExpires.getTime() < Date.now()) {
    user.otpHash = undefined;
    user.otpExpires = undefined;
    user.otpAttempts = 0;
    await user.save();
    return res.status(400).json({ message: 'Verification code has expired. Please request a new code.' });
  }

  if ((user.otpAttempts || 0) >= OTP_MAX_ATTEMPTS) {
    user.otpHash = undefined;
    user.otpExpires = undefined;
    await user.save();
    return res.status(429).json({ message: 'Too many incorrect attempts. Please request a new verification code.' });
  }

  const isMatch = await bcrypt.compare(normalizedOtp, user.otpHash);
  if (!isMatch) {
    const nextAttempts = (user.otpAttempts || 0) + 1;
    user.otpAttempts = nextAttempts;

    if (nextAttempts >= OTP_MAX_ATTEMPTS) {
      user.otpHash = undefined;
      user.otpExpires = undefined;
      await user.save();
      return res.status(429).json({
        message: 'Too many incorrect attempts. Please request a new verification code.',
      });
    }

    await user.save();
    const remaining = OTP_MAX_ATTEMPTS - nextAttempts;
    return res.status(400).json({
      message: `Invalid verification code. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} remaining.`,
    });
  }

  user.isVerified = true;
  clearOtpFields(user);
  await user.save();

  return res.status(200).json({
    message: 'Email verified successfully.',
    token: generateToken(user._id),
    user: formatUser(user),
  });
};

/**
 * Resend a fresh 6-digit verification OTP with cooldown and hourly rate limits.
 * POST /api/auth/resend-otp (Public)
 */
export const resendOtp = async (req, res) => {
  const { email } = req.body || {};

  if (typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ message: 'Email is required' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    return res.status(400).json({ message: 'Please provide a valid email address' });
  }

  const user = await User.findOne({ email: normalizedEmail }).select(OTP_FIELDS_SELECT);
  if (!user) {
    return res.status(404).json({ message: 'No account found for this email address' });
  }

  if (user.isVerified !== false) {
    return res.status(400).json({ message: 'Email is already verified. You can log in.' });
  }

  const nowMs = Date.now();
  if (user.otpLastSentAt) {
    const elapsed = nowMs - user.otpLastSentAt.getTime();
    if (elapsed < OTP_RESEND_COOLDOWN_MS) {
      const retryAfterSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
      return res.status(429).json({
        message: `Please wait ${retryAfterSeconds}s before requesting a new code.`,
        retryAfterSeconds,
      });
    }
  }

  const windowExpired =
    !user.otpResendWindowStart || nowMs - user.otpResendWindowStart.getTime() >= OTP_RESEND_WINDOW_MS;
  const currentCount = windowExpired ? 0 : user.otpResendCount || 0;

  if (currentCount >= OTP_RESEND_LIMIT) {
    const retryAfterSeconds = Math.ceil(
      (OTP_RESEND_WINDOW_MS - (nowMs - user.otpResendWindowStart.getTime())) / 1000
    );
    return res.status(429).json({
      message: 'Resend limit reached. Please try again later.',
      retryAfterSeconds,
    });
  }

  const previousState = {
    otpHash: user.otpHash,
    otpExpires: user.otpExpires,
    otpAttempts: user.otpAttempts,
    otpLastSentAt: user.otpLastSentAt,
    otpResendCount: user.otpResendCount,
    otpResendWindowStart: user.otpResendWindowStart,
  };

  const otp = generateOtp();
  user.otpHash = await bcrypt.hash(otp, 10);
  user.otpExpires = new Date(nowMs + OTP_TTL_MS);
  user.otpAttempts = 0;
  user.otpLastSentAt = new Date(nowMs);
  user.otpResendWindowStart = windowExpired ? new Date(nowMs) : user.otpResendWindowStart;
  user.otpResendCount = currentCount + 1;
  await user.save();

  try {
    await sendOtpEmail({
      toEmail: user.email,
      toName: user.name,
      otp,
      expiresInMinutes: OTP_TTL_MINUTES,
    });
  } catch (error) {
    console.error(`Failed to resend verification email: ${error.message}`);
    Object.assign(user, previousState);
    await user.save();

    return res.status(502).json({
      message: 'Failed to send verification email. Please try again.',
    });
  }

  return res.status(200).json({
    message: 'A new verification code has been sent to your email.',
    email: user.email,
    cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
  });
};

/**
 * Authenticate a verified (or legacy pre-OTP) user and return a JWT.
 * POST /api/auth/login (Public)
 */
export const loginUser = async (req, res) => {
  const { email, password } = req.body || {};

  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user || !(await user.matchPassword(password))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  if (user.isVerified === false) {
    return res.status(403).json({
      message: 'Please verify your email address before logging in.',
      requiresVerification: true,
      email: user.email,
    });
  }

  return res.status(200).json({
    token: generateToken(user._id),
    user: formatUser(user),
  });
};

/**
 * Return the currently logged-in user's profile.
 * GET /api/auth/me (Protected)
 */
export const getMe = (req, res) => {
  return res.status(200).json({ user: formatUser(req.user) });
};

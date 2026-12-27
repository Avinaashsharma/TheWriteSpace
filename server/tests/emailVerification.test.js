import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = `mongodb://127.0.0.1:27017/writespace_otp_test_${process.pid}`;
process.env.JWT_SECRET = 'test-only-otp-secret';
process.env.BREVO_API_KEY = 'test-brevo-api-key';
process.env.BREVO_SENDER_EMAIL = 'noreply@writespace.test';
process.env.BREVO_SENDER_NAME = 'WriteSpace Test';

const { default: app } = await import('../server.js');
const { default: connectDB } = await import('../config/db.js');
const { default: User } = await import('../models/User.js');
const { default: generateToken } = await import('../utils/generateToken.js');

const realFetch = globalThis.fetch;
let server;
let baseUrl;
let sentEmails = [];
let brevoMode = 'ok';

const extractOtp = (emailPayload) => {
  const match = String(emailPayload.textContent || emailPayload.htmlContent || '').match(/\b(\d{6})\b/);
  assert.ok(match, 'Expected 6-digit OTP in transactional email payload');
  return match[1];
};

const apiRequest = async (urlPath, { method = 'GET', token, body } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await realFetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
};

before(async () => {
  globalThis.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    if (url.includes('api.brevo.com')) {
      const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
      const rawBody =
        typeof init?.body === 'string'
          ? init.body
          : input instanceof Request
            ? await input.clone().text()
            : '{}';
      const parsedBody = JSON.parse(rawBody || '{}');

      if (brevoMode === 'fail') {
        return new Response(JSON.stringify({ message: 'Simulated Brevo outage' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      sentEmails.push({ url, apiKey: headers.get('api-key'), body: parsedBody });
      return new Response(JSON.stringify({ messageId: `<mock-${sentEmails.length}@writespace.test>` }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return realFetch(input, init);
  };

  await connectDB();
  server = await new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

beforeEach(async () => {
  sentEmails = [];
  brevoMode = 'ok';
  await User.deleteMany({});
});

after(async () => {
  globalThis.fetch = realFetch;
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
  if (server) {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
});

describe('Email OTP verification flow (Brevo SDK)', () => {
  test('register creates unverified user, hashes OTP, sends via Brevo, and does not issue JWT', async () => {
    const res = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { name: 'Asha Writer', email: 'Asha@WriteSpace.dev', password: 'Password123' },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.requiresVerification, true);
    assert.equal(res.data.email, 'asha@writespace.dev');
    assert.equal(res.data.token, undefined);
    assert.equal(res.data.cooldownSeconds, 60);

    assert.equal(sentEmails.length, 1);
    assert.equal(sentEmails[0].apiKey, 'test-brevo-api-key');
    assert.equal(sentEmails[0].body.sender.email, 'noreply@writespace.test');
    assert.equal(sentEmails[0].body.sender.name, 'WriteSpace Test');
    assert.equal(sentEmails[0].body.to[0].email, 'asha@writespace.dev');
    const otp = extractOtp(sentEmails[0].body);

    const rawUser = await mongoose.connection.collection('users').findOne({ email: 'asha@writespace.dev' });
    assert.equal(rawUser.isVerified, false);
    assert.notEqual(rawUser.password, 'Password123');
    assert.match(rawUser.password, /^\$2[aby]\$/);
    assert.notEqual(rawUser.otpHash, otp);
    assert.match(rawUser.otpHash, /^\$2[aby]\$/);
    assert.equal(await bcrypt.compare(otp, rawUser.otpHash), true);
    assert.ok(rawUser.otpExpires instanceof Date);
    const ttlMs = rawUser.otpExpires.getTime() - Date.now();
    assert.ok(ttlMs > 9 * 60 * 1000 && ttlMs <= 10 * 60 * 1000 + 2000);

    // Duplicate registration returns 409 with requiresVerification hint
    const dup = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { name: 'Asha Again', email: 'asha@writespace.dev', password: 'Password123' },
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.data.requiresVerification, true);

    // Unverified user cannot log in or access protected routes with a forged/issued token
    const loginBlocked = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email: 'asha@writespace.dev', password: 'Password123' },
    });
    assert.equal(loginBlocked.status, 403);
    assert.equal(loginBlocked.data.requiresVerification, true);
    assert.equal(loginBlocked.data.token, undefined);

    const unverifiedJwt = generateToken(rawUser._id);
    const meBlocked = await apiRequest('/api/auth/me', { token: unverifiedJwt });
    assert.equal(meBlocked.status, 403);
  });

  test('valid OTP verifies user, clears OTP fields, issues JWT, and enables login', async () => {
    await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { name: 'Rohan Dev', email: 'rohan@writespace.dev', password: 'Password123' },
    });
    const otp = extractOtp(sentEmails[0].body);

    const badFormat = await apiRequest('/api/auth/verify-email', {
      method: 'POST',
      body: { email: 'rohan@writespace.dev', otp: '12ab' },
    });
    assert.equal(badFormat.status, 400);

    const verifyRes = await apiRequest('/api/auth/verify-email', {
      method: 'POST',
      body: { email: 'rohan@writespace.dev', otp },
    });
    assert.equal(verifyRes.status, 200);
    assert.ok(verifyRes.data.token);
    assert.equal(verifyRes.data.user.isVerified, true);
    assert.equal('password' in verifyRes.data.user, false);
    assert.equal('otpHash' in verifyRes.data.user, false);

    const rawUser = await mongoose.connection.collection('users').findOne({ email: 'rohan@writespace.dev' });
    assert.equal(rawUser.isVerified, true);
    assert.equal(rawUser.otpHash, undefined);
    assert.equal(rawUser.otpExpires, undefined);
    assert.equal(rawUser.otpAttempts, 0);

    const meRes = await apiRequest('/api/auth/me', { token: verifyRes.data.token });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.user.email, 'rohan@writespace.dev');

    const loginRes = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email: 'rohan@writespace.dev', password: 'Password123' },
    });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.data.token);

    // Duplicate registration for verified user does NOT suggest verification
    const dupVerified = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { name: 'Rohan 2', email: 'rohan@writespace.dev', password: 'Password123' },
    });
    assert.equal(dupVerified.status, 409);
    assert.equal(dupVerified.data.requiresVerification, undefined);

    // Verifying an already verified user fails cleanly
    const reVerify = await apiRequest('/api/auth/verify-email', {
      method: 'POST',
      body: { email: 'rohan@writespace.dev', otp },
    });
    assert.equal(reVerify.status, 400);
  });

  test('expired OTP is rejected and cleared', async () => {
    await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { name: 'Expired User', email: 'exp@writespace.dev', password: 'Password123' },
    });
    const otp = extractOtp(sentEmails[0].body);

    await mongoose.connection.collection('users').updateOne(
      { email: 'exp@writespace.dev' },
      { $set: { otpExpires: new Date(Date.now() - 1000) } }
    );

    const res = await apiRequest('/api/auth/verify-email', {
      method: 'POST',
      body: { email: 'exp@writespace.dev', otp },
    });
    assert.equal(res.status, 400);
    assert.match(res.data.message, /expired/i);

    const rawUser = await mongoose.connection.collection('users').findOne({ email: 'exp@writespace.dev' });
    assert.equal(rawUser.isVerified, false);
    assert.equal(rawUser.otpHash, undefined);
    assert.equal(rawUser.otpExpires, undefined);
  });

  test('incorrect OTP tracks attempts and invalidates code after 5 failures', async () => {
    await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { name: 'Attempt User', email: 'attempts@writespace.dev', password: 'Password123' },
    });
    const realOtp = extractOtp(sentEmails[0].body);
    const wrongOtp = realOtp === '000000' ? '111111' : '000000';

    for (let i = 1; i <= 4; i += 1) {
      const failRes = await apiRequest('/api/auth/verify-email', {
        method: 'POST',
        body: { email: 'attempts@writespace.dev', otp: wrongOtp },
      });
      assert.equal(failRes.status, 400);
      assert.match(failRes.data.message, new RegExp(`${5 - i} attempt`));
    }

    const fifthFail = await apiRequest('/api/auth/verify-email', {
      method: 'POST',
      body: { email: 'attempts@writespace.dev', otp: wrongOtp },
    });
    assert.equal(fifthFail.status, 429);

    // Even the real OTP is now rejected because the code was invalidated
    const realAfterLock = await apiRequest('/api/auth/verify-email', {
      method: 'POST',
      body: { email: 'attempts@writespace.dev', otp: realOtp },
    });
    assert.equal(realAfterLock.status, 400);
  });

  test('resend OTP enforces cooldown and hourly limit and invalidates previous OTP', async () => {
    await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { name: 'Resend User', email: 'resend@writespace.dev', password: 'Password123' },
    });
    const firstOtp = extractOtp(sentEmails[0].body);

    // Immediate resend blocked by 60s cooldown
    const tooSoon = await apiRequest('/api/auth/resend-otp', {
      method: 'POST',
      body: { email: 'resend@writespace.dev' },
    });
    assert.equal(tooSoon.status, 429);
    assert.ok(tooSoon.data.retryAfterSeconds > 0);

    // Move cooldown back and resend 5 times up to limit
    let latestOtp = firstOtp;
    for (let i = 1; i <= 5; i += 1) {
      await mongoose.connection.collection('users').updateOne(
        { email: 'resend@writespace.dev' },
        { $set: { otpLastSentAt: new Date(Date.now() - 61 * 1000) } }
      );
      const okResend = await apiRequest('/api/auth/resend-otp', {
        method: 'POST',
        body: { email: 'resend@writespace.dev' },
      });
      assert.equal(okResend.status, 200);
      latestOtp = extractOtp(sentEmails[sentEmails.length - 1].body);
    }

    // 6th resend within the hour is blocked
    await mongoose.connection.collection('users').updateOne(
      { email: 'resend@writespace.dev' },
      { $set: { otpLastSentAt: new Date(Date.now() - 61 * 1000) } }
    );
    const overLimit = await apiRequest('/api/auth/resend-otp', {
      method: 'POST',
      body: { email: 'resend@writespace.dev' },
    });
    assert.equal(overLimit.status, 429);
    assert.match(overLimit.data.message, /limit/i);

    // If new OTP differs from first OTP, old OTP must fail
    if (latestOtp !== firstOtp) {
      const oldOtpRes = await apiRequest('/api/auth/verify-email', {
        method: 'POST',
        body: { email: 'resend@writespace.dev', otp: firstOtp },
      });
      assert.equal(oldOtpRes.status, 400);
    }

    const verifyLatest = await apiRequest('/api/auth/verify-email', {
      method: 'POST',
      body: { email: 'resend@writespace.dev', otp: latestOtp },
    });
    assert.equal(verifyLatest.status, 200);
    assert.ok(verifyLatest.data.token);
  });

  test('email delivery failure rolls back initial signup and preserves OTP on failed resend', async () => {
    brevoMode = 'fail';
    const regFail = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { name: 'Brevo Down', email: 'down@writespace.dev', password: 'Password123' },
    });
    assert.equal(regFail.status, 502);
    assert.equal(regFail.data.requiresVerification, undefined);

    // Failed initial email send must not strand an unverified user in MongoDB
    const stranded = await mongoose.connection.collection('users').findOne({ email: 'down@writespace.dev' });
    assert.equal(stranded, null);

    // User can sign up cleanly again once Brevo recovers
    brevoMode = 'ok';
    const recoverReg = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { name: 'Brevo Down', email: 'down@writespace.dev', password: 'Password123' },
    });
    assert.equal(recoverReg.status, 201);
    assert.equal(recoverReg.data.requiresVerification, true);
    const validOtp = extractOtp(sentEmails[0].body);

    // If a subsequent resend fails, previous valid OTP stays intact
    await mongoose.connection.collection('users').updateOne(
      { email: 'down@writespace.dev' },
      { $set: { otpLastSentAt: new Date(Date.now() - 61 * 1000) } }
    );
    brevoMode = 'fail';
    const failResend = await apiRequest('/api/auth/resend-otp', {
      method: 'POST',
      body: { email: 'down@writespace.dev' },
    });
    assert.equal(failResend.status, 502);

    const verifyPrev = await apiRequest('/api/auth/verify-email', {
      method: 'POST',
      body: { email: 'down@writespace.dev', otp: validOtp },
    });
    assert.equal(verifyPrev.status, 200);
    assert.ok(verifyPrev.data.token);
  });

  test('legacy users without isVerified field can still log in and access /api/auth/me', async () => {
    const legacyHash = await bcrypt.hash('LegacyPass123', 10);
    await mongoose.connection.collection('users').insertOne({
      name: 'Legacy Author',
      email: 'legacy@writespace.dev',
      password: legacyHash,
      bio: 'Created before OTP verification',
      avatarUrl: '',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const loginRes = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email: 'legacy@writespace.dev', password: 'LegacyPass123' },
    });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.data.token);
    assert.equal(loginRes.data.user.isVerified, true);

    const meRes = await apiRequest('/api/auth/me', { token: loginRes.data.token });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.user.email, 'legacy@writespace.dev');
  });
});

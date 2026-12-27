import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { isValidHttpUrl } from '../utils/validateUrl.js';

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const testPort = '5069';
const testUri = `mongodb://127.0.0.1:27017/writespace_test_${process.pid}`;
const baseUrl = `http://127.0.0.1:${testPort}`;

let serverProcess;
let aliceToken;
let aliceId;
let bobToken;

const apiRequest = async (urlPath, { method = 'GET', token, body } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
};

before(async () => {
  serverProcess = spawn(process.execPath, ['server.js'], {
    cwd: serverDir,
    env: {
      ...process.env,
      PORT: testPort,
      NODE_ENV: 'production',
      MONGO_URI: testUri,
      JWT_SECRET: 'test-only-secret-for-automated-suite',
      BREVO_API_KEY: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stdout = '';
  let stderr = '';
  serverProcess.stdout.on('data', (chunk) => {
    stdout += chunk.toString();
  });
  serverProcess.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
  });

  const deadline = Date.now() + 10000;
  while (!stdout.includes('Server running') && Date.now() < deadline) {
    if (serverProcess.exitCode !== null) {
      throw new Error(`Test server exited early (${serverProcess.exitCode}): ${stdout} ${stderr}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  if (!stdout.includes('Server running')) {
    throw new Error(`Timed out starting test server: ${stdout} ${stderr}`);
  }

  await mongoose.connect(testUri);

  const createAndLoginUser = async (name, email, password) => {
    await User.create({ name, email, password, isVerified: false });

    const blockedLogin = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    assert.equal(blockedLogin.status, 403);
    assert.equal(blockedLogin.data.requiresVerification, true);

    await User.updateOne({ email }, { $set: { isVerified: true } });

    const login = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    assert.equal(login.status, 200);
    return login.data;
  };

  const alice = await createAndLoginUser('Alice', 'alice@test.dev', 'Password123');
  aliceToken = alice.token;
  aliceId = alice.user._id;

  const bob = await createAndLoginUser('Bob', 'bob@test.dev', 'Password123');
  bobToken = bob.token;
});

after(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
  if (serverProcess && serverProcess.exitCode === null) {
    serverProcess.kill();
    await new Promise((resolve) => serverProcess.once('exit', resolve));
  }
});

describe('WriteSpace security and regression fixes', () => {
  test('isValidHttpUrl accepts only empty strings and HTTP/HTTPS URLs', () => {
    assert.equal(isValidHttpUrl(''), true);
    assert.equal(isValidHttpUrl('   '), true);
    assert.equal(isValidHttpUrl('https://example.com/image.png'), true);
    assert.equal(isValidHttpUrl('http://localhost:8080/a.jpg'), true);

    assert.equal(isValidHttpUrl('javascript:alert(1)'), false);
    assert.equal(isValidHttpUrl('data:image/svg+xml,<svg></svg>'), false);
    assert.equal(isValidHttpUrl('ftp://example.com/a.png'), false);
    assert.equal(isValidHttpUrl('https:///no-host'), false);
    assert.equal(isValidHttpUrl('https://example.com/has space.png'), false);
    assert.equal(isValidHttpUrl(123), false);
    assert.equal(isValidHttpUrl(null), false);
  });

  test('backend rejects non-HTTP coverImage and avatarUrl values', async () => {
    for (const badUrl of ['javascript:alert(1)', 'data:text/html,hi', 'ftp://files.example/a.png', 'https:///bad', 42]) {
      const postRes = await apiRequest('/api/posts', {
        method: 'POST',
        token: aliceToken,
        body: { title: 'Bad Cover', content: 'Content', coverImage: badUrl, status: 'draft' },
      });
      assert.equal(postRes.status, 400);

      const profileRes = await apiRequest('/api/users/me', {
        method: 'PUT',
        token: aliceToken,
        body: { avatarUrl: badUrl },
      });
      assert.equal(profileRes.status, 400);
    }

    const okPost = await apiRequest('/api/posts', {
      method: 'POST',
      token: aliceToken,
      body: {
        title: 'Valid Cover Post',
        content: 'Content',
        coverImage: 'https://example.com/cover.png',
        status: 'draft',
      },
    });
    assert.equal(okPost.status, 201);
    assert.equal(okPost.data.post.coverImage, 'https://example.com/cover.png');

    const badUpdate = await apiRequest(`/api/posts/${okPost.data.post._id}`, {
      method: 'PUT',
      token: aliceToken,
      body: { coverImage: 'javascript:alert(2)' },
    });
    assert.equal(badUpdate.status, 400);

    const clearCover = await apiRequest(`/api/posts/${okPost.data.post._id}`, {
      method: 'PUT',
      token: aliceToken,
      body: { coverImage: '' },
    });
    assert.equal(clearCover.status, 200);
    assert.equal(clearCover.data.post.coverImage, '');

    const okProfile = await apiRequest('/api/users/me', {
      method: 'PUT',
      token: aliceToken,
      body: { avatarUrl: 'http://example.com/avatar.png' },
    });
    assert.equal(okProfile.status, 200);
    assert.equal(okProfile.data.user.avatarUrl, 'http://example.com/avatar.png');

    const clearProfileAvatar = await apiRequest('/api/users/me', {
      method: 'PUT',
      token: aliceToken,
      body: { avatarUrl: '' },
    });
    assert.equal(clearProfileAvatar.status, 200);
    assert.equal(clearProfileAvatar.data.user.avatarUrl, '');
  });

  test('GET /api/tags hides draft-only tags and updates counts on publish/delete', async () => {
    const draftRes = await apiRequest('/api/posts', {
      method: 'POST',
      token: aliceToken,
      body: {
        title: 'Confidential Draft',
        content: 'Private notes',
        tags: ['draft-secret-tag'],
        status: 'draft',
      },
    });
    assert.equal(draftRes.status, 201);

    const tagsBeforePublish = await apiRequest('/api/tags');
    assert.equal(tagsBeforePublish.status, 200);
    assert.equal(
      tagsBeforePublish.data.tags.some((tag) => tag.name === 'draft-secret-tag'),
      false
    );

    const publishRes = await apiRequest(`/api/posts/${draftRes.data.post._id}`, {
      method: 'PUT',
      token: aliceToken,
      body: { status: 'published' },
    });
    assert.equal(publishRes.status, 200);

    const tagsAfterPublish = await apiRequest('/api/tags');
    const publishedTag = tagsAfterPublish.data.tags.find((tag) => tag.name === 'draft-secret-tag');
    assert.equal(publishedTag?.postCount, 1);

    const deleteRes = await apiRequest(`/api/posts/${draftRes.data.post._id}`, {
      method: 'DELETE',
      token: aliceToken,
    });
    assert.equal(deleteRes.status, 200);

    const tagsAfterDelete = await apiRequest('/api/tags');
    assert.equal(
      tagsAfterDelete.data.tags.some((tag) => tag.name === 'draft-secret-tag'),
      false
    );
  });

  test('published post slug stays stable on title change while draft slug updates', async () => {
    const draft = await apiRequest('/api/posts', {
      method: 'POST',
      token: aliceToken,
      body: { title: 'Initial Draft Title', content: 'Draft content', status: 'draft' },
    });
    assert.equal(draft.status, 201);
    assert.equal(draft.data.post.slug, 'initial-draft-title');

    const renamedDraft = await apiRequest(`/api/posts/${draft.data.post._id}`, {
      method: 'PUT',
      token: aliceToken,
      body: { title: 'Final Published Title', status: 'published' },
    });
    assert.equal(renamedDraft.status, 200);
    assert.equal(renamedDraft.data.post.slug, 'final-published-title');

    const renamedPublished = await apiRequest(`/api/posts/${draft.data.post._id}`, {
      method: 'PUT',
      token: aliceToken,
      body: { title: 'Updated Published Headline' },
    });
    assert.equal(renamedPublished.status, 200);
    assert.equal(renamedPublished.data.post.title, 'Updated Published Headline');
    assert.equal(renamedPublished.data.post.slug, 'final-published-title');

    const fetchByOldSlug = await apiRequest('/api/posts/final-published-title');
    assert.equal(fetchByOldSlug.status, 200);
    assert.equal(fetchByOldSlug.data.post.title, 'Updated Published Headline');
  });

  test('core auth, password hashing, draft isolation, ownership, and prod errors hold', async () => {
    const rawAlice = await mongoose.connection.collection('users').findOne({ email: 'alice@test.dev' });
    assert.match(rawAlice.password, /^\$2[aby]\$/);
    assert.notEqual(rawAlice.password, 'Password123');

    const expiredToken = jwt.sign(
      { id: aliceId },
      'test-only-secret-for-automated-suite',
      { expiresIn: -10 }
    );
    assert.equal((await apiRequest('/api/auth/me', { token: expiredToken })).status, 401);
    assert.equal((await apiRequest('/api/auth/me', { token: 'invalid.jwt' })).status, 401);

    const notFound = await apiRequest('/api/nonexistent');
    assert.equal(notFound.status, 404);
    assert.equal('stack' in notFound.data, false);

    const aliceDraft = await apiRequest('/api/posts', {
      method: 'POST',
      token: aliceToken,
      body: { title: 'Bob Cannot Touch', content: 'Private', status: 'draft' },
    });
    assert.equal((await apiRequest(`/api/posts/${aliceDraft.data.post.slug}`)).status, 404);
    assert.equal(
      (await apiRequest(`/api/posts/${aliceDraft.data.post._id}`, { method: 'PUT', token: bobToken, body: { title: 'Hack' } })).status,
      403
    );
    assert.equal(
      (await apiRequest(`/api/posts/${aliceDraft.data.post._id}`, { method: 'DELETE', token: bobToken })).status,
      403
    );
  });
});

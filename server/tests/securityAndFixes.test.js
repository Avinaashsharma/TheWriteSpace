import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { isValidAvatarUrl, isValidHttpUrl } from '../utils/validateUrl.js';

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const testPort = '5069';
const testUri = `mongodb://127.0.0.1:27017/writespace_test_${process.pid}`;
const baseUrl = `http://127.0.0.1:${testPort}`;

let serverProcess;
let aliceToken;
let aliceId;
let bobToken;

const apiRequest = async (urlPath, { method = 'GET', token, body, headers: extraHeaders = {} } = {}) => {
  const headers = { ...extraHeaders };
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

  test('avatar accepts safe PNG/JPEG/WebP data URLs and blocks SVG, spoofed bytes, and oversized payloads', async () => {
    // 1x1 transparent PNG
    const validPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
    const svgData = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>').toString('base64')}`;
    const spoofedPng = `data:image/png;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`;
    const oversizedPng = `data:image/png;base64,${Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(160_000),
    ]).toString('base64')}`;

    assert.equal(isValidAvatarUrl(validPng), true);
    assert.equal(isValidAvatarUrl(svgData), false);
    assert.equal(isValidAvatarUrl(spoofedPng), false);
    assert.equal(isValidAvatarUrl(oversizedPng), false);
    assert.equal(isValidHttpUrl(validPng), false);

    // coverImage must still reject data URLs
    const badCover = await apiRequest('/api/posts', {
      method: 'POST',
      token: aliceToken,
      body: { title: 'Data Cover', content: 'Body', coverImage: validPng, status: 'draft' },
    });
    assert.equal(badCover.status, 400);

    for (const badAvatar of [svgData, spoofedPng, oversizedPng]) {
      const res = await apiRequest('/api/users/me', {
        method: 'PUT',
        token: aliceToken,
        body: { avatarUrl: badAvatar },
      });
      assert.equal(res.status, 400);
    }

    const okRes = await apiRequest('/api/users/me', {
      method: 'PUT',
      token: aliceToken,
      body: { avatarUrl: validPng },
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.data.user.avatarUrl, validPng);

    // Clear after assertion
    const resetRes = await apiRequest('/api/users/me', {
      method: 'PUT',
      token: aliceToken,
      body: { avatarUrl: '' },
    });
    assert.equal(resetRes.status, 200);
  });

  test('socialLinks validates HTTP(S) URLs, caps count/label, and returns on profile and published post', async () => {
    for (const badPayload of [
      'not-an-array',
      [{ label: 'Bad', url: 'javascript:alert(1)' }],
      [{ label: 'Data', url: 'data:text/html,hi' }],
      [{ label: 'No URL', url: '' }],
      [{ label: 'x'.repeat(41), url: 'https://example.com' }],
      Array.from({ length: 6 }, (_, i) => ({ label: `L${i}`, url: `https://example.com/${i}` })),
    ]) {
      const badRes = await apiRequest('/api/users/me', {
        method: 'PUT',
        token: aliceToken,
        body: { socialLinks: badPayload },
      });
      assert.equal(badRes.status, 400);
    }

    const links = [
      { label: 'GitHub', url: 'https://github.com/alice' },
      { label: '', url: 'https://www.linkedin.com/in/alice' },
    ];
    const saveRes = await apiRequest('/api/users/me', {
      method: 'PUT',
      token: aliceToken,
      body: { socialLinks: links },
    });
    assert.equal(saveRes.status, 200);
    assert.deepEqual(saveRes.data.user.socialLinks, links);

    const profileRes = await apiRequest(`/api/users/${aliceId}`);
    assert.equal(profileRes.status, 200);
    assert.deepEqual(profileRes.data.user.socialLinks, links);

    const pubPost = await apiRequest('/api/posts', {
      method: 'POST',
      token: aliceToken,
      body: { title: 'Post With Author Links', content: 'Body', status: 'published' },
    });
    assert.equal(pubPost.status, 201);
    const detailRes = await apiRequest(`/api/posts/${pubPost.data.post.slug}`);
    assert.equal(detailRes.status, 200);
    assert.deepEqual(detailRes.data.post.author.socialLinks, links);

    // Clean up test post and links
    await apiRequest(`/api/posts/${pubPost.data.post._id}`, { method: 'DELETE', token: aliceToken });
    await apiRequest('/api/users/me', { method: 'PUT', token: aliceToken, body: { socialLinks: [] } });
  });

  test('country validates type/length and returns on profile update and public profile', async () => {
    for (const badCountry of [42, 'x'.repeat(61)]) {
      const badRes = await apiRequest('/api/users/me', {
        method: 'PUT',
        token: aliceToken,
        body: { country: badCountry },
      });
      assert.equal(badRes.status, 400);
    }

    const saveRes = await apiRequest('/api/users/me', {
      method: 'PUT',
      token: aliceToken,
      body: { country: 'India' },
    });
    assert.equal(saveRes.status, 200);
    assert.equal(saveRes.data.user.country, 'India');

    const profileRes = await apiRequest(`/api/users/${aliceId}`);
    assert.equal(profileRes.status, 200);
    assert.equal(profileRes.data.user.country, 'India');

    const pubPost = await apiRequest('/api/posts', {
      method: 'POST',
      token: aliceToken,
      body: { title: 'Post With Author Country', content: 'Body', status: 'published' },
    });
    assert.equal(pubPost.status, 201);
    const detailRes = await apiRequest(`/api/posts/${pubPost.data.post.slug}`);
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.data.post.author.country, 'India');
    await apiRequest(`/api/posts/${pubPost.data.post._id}`, { method: 'DELETE', token: aliceToken });

    const clearRes = await apiRequest('/api/users/me', {
      method: 'PUT',
      token: aliceToken,
      body: { country: '' },
    });
    assert.equal(clearRes.status, 200);
    assert.equal(clearRes.data.user.country, '');
  });

  test('blocked tags are rejected case-insensitively on create and update without creating orphan tags', async () => {
    const blockedSamples = [
      'fuck',
      'FUCK',
      'f*ck',
      'F*CK',
      'sex',
      'SeXy',
      's*x',
      'S*XY',
      'porn',
      'Po*n',
      'LUND',
      'chut',
      'BSDK',
      'bkl',
      'Condom',
      'CHOOT',
      '#FuCk',
      'my-bkl-tag',
    ];

    for (const badTag of blockedSamples) {
      const createRes = await apiRequest('/api/posts', {
        method: 'POST',
        token: aliceToken,
        body: { title: 'Blocked Tag Post', content: 'Body', tags: ['safe-pre-tag', badTag], status: 'draft' },
      });
      assert.equal(createRes.status, 400, `Expected 400 for blocked tag "${badTag}"`);
    }

    const okPost = await apiRequest('/api/posts', {
      method: 'POST',
      token: aliceToken,
      body: { title: 'Allowed Tag Post', content: 'Body', tags: ['javascript'], status: 'draft' },
    });
    assert.equal(okPost.status, 201);

    const badUpdate = await apiRequest(`/api/posts/${okPost.data.post._id}`, {
      method: 'PUT',
      token: aliceToken,
      body: { tags: ['javascript', 'Po*n'] },
    });
    assert.equal(badUpdate.status, 400);

    await apiRequest(`/api/posts/${okPost.data.post._id}`, { method: 'DELETE', token: aliceToken });
    // Ensure pre-check prevented creating the accompanying tag before throwing
    const orphanCount = await mongoose.connection.db.collection('tags').countDocuments({ name: 'safe-pre-tag' });
    assert.equal(orphanCount, 0);
  });

  test('post hearts work for guests and users, enforce 1 per voter, hide voter keys, and sort most-liked first', async () => {
    const olderPost = await apiRequest('/api/posts', {
      method: 'POST',
      token: aliceToken,
      body: { title: 'Older Hearted Post', content: 'Body 1', status: 'published' },
    });
    const newerPost = await apiRequest('/api/posts', {
      method: 'POST',
      token: aliceToken,
      body: { title: 'Newer Unhearted Post', content: 'Body 2', status: 'published' },
    });
    const draftPost = await apiRequest('/api/posts', {
      method: 'POST',
      token: aliceToken,
      body: { title: 'Unpublished Heart Post', content: 'Private', status: 'draft' },
    });
    assert.equal(olderPost.status, 201);
    assert.equal(newerPost.status, 201);
    assert.equal(draftPost.status, 201);

    const guestHeaders = { 'X-Visitor-Id': 'guest-visitor-1234567890' };

    // Missing/invalid visitorId without auth -> 400; drafts cannot be hearted -> 404
    assert.equal((await apiRequest(`/api/posts/${olderPost.data.post._id}/like`, { method: 'POST' })).status, 400);
    assert.equal(
      (
        await apiRequest(`/api/posts/${olderPost.data.post._id}/like`, {
          method: 'POST',
          headers: { 'X-Visitor-Id': 'short' },
        })
      ).status,
      400
    );
    assert.equal(
      (
        await apiRequest(`/api/posts/${draftPost.data.post._id}/like`, {
          method: 'POST',
          headers: guestHeaders,
        })
      ).status,
      404
    );

    // Guest (without login/signup) and Alice both like the older post -> it rises above the newer post
    const guestLike = await apiRequest(`/api/posts/${olderPost.data.post._id}/like`, {
      method: 'POST',
      headers: guestHeaders,
    });
    assert.deepEqual(
      { status: guestLike.status, count: guestLike.data.likesCount, liked: guestLike.data.likedByMe },
      { status: 200, count: 1, liked: true }
    );

    const aliceLike = await apiRequest(`/api/posts/${olderPost.data.post._id}/like`, {
      method: 'POST',
      token: aliceToken,
    });
    assert.deepEqual(
      { status: aliceLike.status, count: aliceLike.data.likesCount, liked: aliceLike.data.likedByMe },
      { status: 200, count: 2, liked: true }
    );

    // Public feed orders older (2 likes) before newer (0 likes) and hides raw likes array
    const feedAsGuest = await apiRequest('/api/posts', { headers: guestHeaders });
    const feedOtherGuest = await apiRequest('/api/posts', {
      headers: { 'X-Visitor-Id': 'other-visitor-9876543210' },
    });
    const idxOlder = feedAsGuest.data.posts.findIndex((p) => p._id === olderPost.data.post._id);
    const idxNewer = feedAsGuest.data.posts.findIndex((p) => p._id === newerPost.data.post._id);
    assert.ok(idxOlder >= 0 && idxOlder < idxNewer, 'Most-liked post should appear first');
    assert.equal('likes' in feedOtherGuest.data.posts[0], false);
    assert.equal('content' in feedOtherGuest.data.posts[0], false);
    assert.equal(feedAsGuest.data.posts[idxOlder].likedByMe, true);
    assert.equal(feedOtherGuest.data.posts[idxOlder].likedByMe, false);
    assert.equal(feedOtherGuest.data.posts[idxOlder].likesCount, 2);

    // Server-side pagination returns exact slice, total, and hasMore without leaking content or likes
    const page1 = await apiRequest('/api/posts?limit=1&skip=0', { headers: guestHeaders });
    const page2 = await apiRequest('/api/posts?limit=1&skip=1', { headers: guestHeaders });
    assert.equal(page1.status, 200);
    assert.equal(page1.data.posts.length, 1);
    assert.equal(page1.data.posts[0]._id, olderPost.data.post._id);
    assert.equal(page1.data.posts[0].likedByMe, true);
    assert.equal('content' in page1.data.posts[0], false);
    assert.equal('likes' in page1.data.posts[0], false);
    assert.equal(page1.data.total, 2);
    assert.equal(page1.data.hasMore, true);
    assert.equal(page2.data.posts.length, 1);
    assert.equal(page2.data.posts[0]._id, newerPost.data.post._id);
    assert.equal(page2.data.posts[0].likedByMe, false);
    assert.equal(page2.data.hasMore, false);

    // Clicking again removes the voter's heart (1 heart per user/guest)
    const guestUnlike = await apiRequest(`/api/posts/${olderPost.data.post._id}/like`, {
      method: 'POST',
      headers: guestHeaders,
    });
    assert.deepEqual(
      { status: guestUnlike.status, count: guestUnlike.data.likesCount, liked: guestUnlike.data.likedByMe },
      { status: 200, count: 1, liked: false }
    );

    await apiRequest(`/api/posts/${olderPost.data.post._id}/like`, { method: 'POST', token: aliceToken });
    const afterAllUnliked = await apiRequest('/api/posts');
    const idxOlderAfter = afterAllUnliked.data.posts.findIndex((p) => p._id === olderPost.data.post._id);
    const idxNewerAfter = afterAllUnliked.data.posts.findIndex((p) => p._id === newerPost.data.post._id);
    assert.ok(idxNewerAfter < idxOlderAfter, 'When likes tie at 0, newer post should appear first');

    // Clean up test posts
    for (const p of [olderPost, newerPost, draftPost]) {
      await apiRequest(`/api/posts/${p.data.post._id}`, { method: 'DELETE', token: aliceToken });
    }
  });

  test('comments are publicly readable, auth-only to post, owner-only to delete, draft-isolated, and cleaned up on post delete', async () => {
    const pubPost = await apiRequest('/api/posts', {
      method: 'POST',
      token: aliceToken,
      body: { title: 'Post With Comments', content: 'Body', status: 'published' },
    });
    const draftPost = await apiRequest('/api/posts', {
      method: 'POST',
      token: aliceToken,
      body: { title: 'Draft With No Comments', content: 'Private', status: 'draft' },
    });
    assert.equal(pubPost.status, 201);
    assert.equal(draftPost.status, 201);
    const postId = pubPost.data.post._id;

    // Guests can read published post comments; drafts return 404
    const initialComments = await apiRequest(`/api/posts/${postId}/comments`);
    assert.equal(initialComments.status, 200);
    assert.deepEqual(initialComments.data.comments, []);
    assert.equal((await apiRequest(`/api/posts/${draftPost.data.post._id}/comments`)).status, 404);
    assert.equal(
      (await apiRequest(`/api/posts/${draftPost.data.post._id}/comments`, { method: 'POST', token: aliceToken, body: { content: 'Hi' } })).status,
      404
    );

    // Guests cannot post comments
    assert.equal(
      (await apiRequest(`/api/posts/${postId}/comments`, { method: 'POST', body: { content: 'Guest note' } })).status,
      401
    );

    // Empty / oversized validation
    assert.equal(
      (await apiRequest(`/api/posts/${postId}/comments`, { method: 'POST', token: aliceToken, body: { content: '   ' } })).status,
      400
    );
    assert.equal(
      (await apiRequest(`/api/posts/${postId}/comments`, { method: 'POST', token: aliceToken, body: { content: 'a'.repeat(1001) } })).status,
      400
    );

    // Authenticated Alice posts a comment -> guest can read it & commentsCount syncs
    const created = await apiRequest(`/api/posts/${postId}/comments`, {
      method: 'POST',
      token: aliceToken,
      body: { content: 'Great breakdown!' },
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.commentsCount, 1);
    assert.equal(created.data.comment.content, 'Great breakdown!');
    assert.equal('email' in created.data.comment.author, false);

    const guestRead = await apiRequest(`/api/posts/${postId}/comments`);
    assert.equal(guestRead.status, 200);
    assert.equal(guestRead.data.comments.length, 1);

    const detail = await apiRequest(`/api/posts/${pubPost.data.post.slug}`);
    assert.equal(detail.data.post.commentsCount, 1);

    // Bob cannot delete Alice's comment
    assert.equal(
      (await apiRequest(`/api/posts/${postId}/comments/${created.data.comment._id}`, { method: 'DELETE', token: bobToken })).status,
      403
    );

    // Alice deletes her comment -> count returns to 0
    const deleted = await apiRequest(`/api/posts/${postId}/comments/${created.data.comment._id}`, {
      method: 'DELETE',
      token: aliceToken,
    });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.data.commentsCount, 0);

    // Second comment gets removed automatically when post is deleted
    await apiRequest(`/api/posts/${postId}/comments`, {
      method: 'POST',
      token: bobToken,
      body: { content: 'Cascade check' },
    });
    await apiRequest(`/api/posts/${postId}`, { method: 'DELETE', token: aliceToken });
    const remaining = await mongoose.connection.db
      .collection('comments')
      .countDocuments({ post: new mongoose.Types.ObjectId(postId) });
    assert.equal(remaining, 0);

    await apiRequest(`/api/posts/${draftPost.data.post._id}`, { method: 'DELETE', token: aliceToken });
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

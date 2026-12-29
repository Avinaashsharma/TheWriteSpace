import mongoose from 'mongoose';
import Post from '../models/Post.js';
import User from '../models/User.js';
import formatPost, { getListPostProjection, getVoterKey } from '../utils/formatPost.js';
import formatUser from '../utils/formatUser.js';
import { isValidAvatarUrl, isValidHttpUrl } from '../utils/validateUrl.js';

const MAX_SOCIAL_LINKS = 5;
const MAX_LINK_LABEL_LENGTH = 40;
const MAX_COUNTRY_LENGTH = 60;

/**
 * Get a user's public profile and their published posts.
 * GET /api/users/:id (Public)
 */
export const getUserProfile = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid user ID' });
  }

  const user = await User.findById(req.params.id).select('name bio country avatarUrl socialLinks createdAt');
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  const voterKey = getVoterKey(req);
  const posts = await Post.find(
    { author: user._id, status: 'published' },
    getListPostProjection(voterKey)
  )
    .populate('author', 'name bio country avatarUrl socialLinks')
    .populate('tags', 'name slug')
    .sort({ likesCount: -1, createdAt: -1 })
    .lean();

  return res.status(200).json({
    user,
    posts: posts.map((post) => formatPost(post, voterKey)),
  });
};

/**
 * Update the currently logged-in user's own profile.
 * PUT /api/users/me (Protected)
 */
export const updateMyProfile = async (req, res) => {
  const { name, bio, country, avatarUrl, socialLinks } = req.body || {};

  if (name !== undefined) {
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ message: 'Name cannot be empty' });
    }
    req.user.name = name.trim();
  }

  if (bio !== undefined) {
    if (typeof bio !== 'string' || bio.trim().length > 200) {
      return res.status(400).json({ message: 'Bio must be a string of 200 characters or fewer' });
    }
    req.user.bio = bio.trim();
  }

  if (country !== undefined) {
    if (typeof country !== 'string' || country.trim().length > MAX_COUNTRY_LENGTH) {
      return res
        .status(400)
        .json({ message: `Country must be a string of ${MAX_COUNTRY_LENGTH} characters or fewer` });
    }
    req.user.country = country.trim();
  }

  if (avatarUrl !== undefined) {
    if (!isValidAvatarUrl(avatarUrl)) {
      return res
        .status(400)
        .json({ message: 'Avatar must be a valid http(s) URL or a PNG/JPEG/WebP image under 150 KB' });
    }
    req.user.avatarUrl = avatarUrl.trim();
  }

  if (socialLinks !== undefined) {
    if (!Array.isArray(socialLinks)) {
      return res.status(400).json({ message: 'Profile links must be an array' });
    }
    if (socialLinks.length > MAX_SOCIAL_LINKS) {
      return res.status(400).json({ message: `You can add up to ${MAX_SOCIAL_LINKS} profile links` });
    }

    const sanitizedLinks = [];
    for (const entry of socialLinks) {
      if (!entry || typeof entry !== 'object') {
        return res.status(400).json({ message: 'Each profile link must be a valid object' });
      }
      const label = typeof entry.label === 'string' ? entry.label.trim() : '';
      const url = typeof entry.url === 'string' ? entry.url.trim() : '';

      if (label.length > MAX_LINK_LABEL_LENGTH) {
        return res
          .status(400)
          .json({ message: `Link label must be ${MAX_LINK_LABEL_LENGTH} characters or fewer` });
      }
      if (!url && !label) continue;
      if (!url || !isValidHttpUrl(url)) {
        return res
          .status(400)
          .json({ message: 'Each profile link must include a valid http:// or https:// URL' });
      }

      sanitizedLinks.push({ label, url });
    }
    req.user.socialLinks = sanitizedLinks;
  }

  await req.user.save();
  return res.status(200).json({ user: formatUser(req.user) });
};

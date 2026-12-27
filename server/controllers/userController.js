import mongoose from 'mongoose';
import Post from '../models/Post.js';
import User from '../models/User.js';
import formatUser from '../utils/formatUser.js';
import { isValidHttpUrl } from '../utils/validateUrl.js';

/**
 * Get a user's public profile and their published posts.
 * GET /api/users/:id (Public)
 */
export const getUserProfile = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid user ID' });
  }

  const user = await User.findById(req.params.id).select('name bio avatarUrl createdAt');
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  const posts = await Post.find({ author: user._id, status: 'published' })
    .populate('author', 'name bio avatarUrl')
    .populate('tags', 'name slug')
    .sort({ createdAt: -1 });

  return res.status(200).json({ user, posts });
};

/**
 * Update the currently logged-in user's own profile.
 * PUT /api/users/me (Protected)
 */
export const updateMyProfile = async (req, res) => {
  const { name, bio, avatarUrl } = req.body || {};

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

  if (avatarUrl !== undefined) {
    if (!isValidHttpUrl(avatarUrl)) {
      return res.status(400).json({ message: 'Avatar URL must be a valid http:// or https:// URL' });
    }
    req.user.avatarUrl = avatarUrl.trim();
  }

  await req.user.save();
  return res.status(200).json({ user: formatUser(req.user) });
};

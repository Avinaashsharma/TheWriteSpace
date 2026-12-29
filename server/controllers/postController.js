import mongoose from 'mongoose';
import Comment from '../models/Comment.js';
import Post from '../models/Post.js';
import Tag from '../models/Tag.js';
import formatPost, { getListPostProjection, getVoterKey } from '../utils/formatPost.js';
import { escapeRegex, generateUniqueSlug } from '../utils/slugify.js';
import { isValidHttpUrl } from '../utils/validateUrl.js';

const VALID_STATUSES = ['draft', 'published'];
const MAX_COMMENT_LENGTH = 1000;
const AUTHOR_FIELDS = 'name bio country avatarUrl socialLinks';
const TAG_FIELDS = 'name slug';
const BLOCKED_TAGS = new Set([
  'fuck',
  'f*ck',
  'sex',
  'sexy',
  's*x',
  's*xy',
  'porn',
  'po*n',
  'lund',
  'chut',
  'bsdk',
  'bkl',
  'condom',
  'choot',
]);

const isBlockedTag = (rawTag) => {
  const normalized = rawTag.replace(/^#+/, '').trim().toLowerCase();
  if (!normalized) return false;
  if (BLOCKED_TAGS.has(normalized)) return true;
  return normalized.split(/[\s\-_]+/).some((part) => BLOCKED_TAGS.has(part));
};

const stripMarkdown = (markdown) =>
  markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const buildExcerpt = (content) => {
  const plain = stripMarkdown(content);
  if (plain.length <= 200) return plain;
  return `${plain.slice(0, 197).trimEnd()}...`;
};

const resolveTagIds = async (tagsInput) => {
  if (tagsInput === undefined) return undefined;

  let items;
  if (Array.isArray(tagsInput)) {
    items = tagsInput;
  } else if (typeof tagsInput === 'string') {
    items = tagsInput.split(',');
  } else {
    const err = new Error('Tags must be an array or comma-separated string');
    err.statusCode = 400;
    throw err;
  }

  // Reject blocked tags before querying or creating any tag documents.
  for (const rawItem of items) {
    const rawValue = typeof rawItem === 'object' && rawItem !== null ? rawItem.name ?? rawItem._id : rawItem;
    if (typeof rawValue === 'string' && isBlockedTag(rawValue)) {
      const err = new Error('One or more tags are not allowed.');
      err.statusCode = 400;
      throw err;
    }
  }

  const tagIds = [];
  const seen = new Set();

  for (const rawItem of items) {
    const rawValue = typeof rawItem === 'object' && rawItem !== null ? rawItem.name ?? rawItem._id : rawItem;
    if (typeof rawValue !== 'string') continue;

    const trimmed = rawValue.trim();
    if (!trimmed) continue;

    let tagDoc = null;
    if (mongoose.isValidObjectId(trimmed)) {
      tagDoc = await Tag.findById(trimmed).select('_id').lean();
    }

    if (!tagDoc) {
      const normalizedName = trimmed.toLowerCase();
      tagDoc = await Tag.findOne({ name: normalizedName }).select('_id').lean();

      if (!tagDoc) {
        const slug = await generateUniqueSlug(Tag, normalizedName, 'tag');
        try {
          tagDoc = await Tag.create({ name: normalizedName, slug });
        } catch (error) {
          if (error.code === 11000) {
            tagDoc = await Tag.findOne({ name: normalizedName }).select('_id').lean();
          } else {
            throw error;
          }
        }
      }
    }

    if (tagDoc) {
      const idStr = tagDoc._id.toString();
      if (!seen.has(idStr)) {
        seen.add(idStr);
        tagIds.push(tagDoc._id);
      }
    }
  }

  return tagIds;
};

const populatePostById = (id) =>
  Post.findById(id).populate('author', AUTHOR_FIELDS).populate('tags', TAG_FIELDS);

/**
 * List published posts for the public feed (newest first, optional search & tag filters).
 * GET /api/posts (Public)
 */
export const getPosts = async (req, res) => {
  const filter = { status: 'published' };
  const { search, tag } = req.query;

  if (typeof search === 'string' && search.trim()) {
    filter.title = { $regex: escapeRegex(search.trim()), $options: 'i' };
  }

  if (typeof tag === 'string' && tag.trim()) {
    const normalizedTag = tag.trim().toLowerCase();
    const tagDoc = await Tag.findOne({
      $or: [{ slug: normalizedTag }, { name: normalizedTag }],
    })
      .select('_id')
      .lean();

    if (!tagDoc) {
      return res.status(200).json({ posts: [] });
    }
    filter.tags = tagDoc._id;
  }

  const hasLimit = req.query.limit !== undefined && req.query.limit !== '';
  const parsedLimit = hasLimit ? Math.min(Math.max(parseInt(req.query.limit, 10) || 16, 1), 50) : null;
  const parsedSkip = parsedLimit !== null ? Math.max(parseInt(req.query.skip, 10) || 0, 0) : 0;

  const voterKey = getVoterKey(req);
  let query = Post.find(filter, getListPostProjection(voterKey))
    .populate('author', AUTHOR_FIELDS)
    .populate('tags', TAG_FIELDS)
    .sort({ likesCount: -1, createdAt: -1 });

  if (parsedLimit !== null) {
    query = query.skip(parsedSkip).limit(parsedLimit);
  }

  const [posts, countedTotal] = await Promise.all([
    query.lean(),
    parsedLimit !== null ? Post.countDocuments(filter) : Promise.resolve(null),
  ]);

  const formattedPosts = posts.map((post) => formatPost(post, voterKey));
  const total = countedTotal ?? formattedPosts.length;
  return res.status(200).json({
    posts: formattedPosts,
    total,
    hasMore: parsedLimit !== null ? parsedSkip + formattedPosts.length < total : false,
  });
};

/**
 * List all posts (draft and published) authored by the logged-in user.
 * GET /api/posts/mine (Protected)
 */
export const getMyPosts = async (req, res) => {
  const posts = await Post.find({ author: req.user._id })
    .populate('author', AUTHOR_FIELDS)
    .populate('tags', TAG_FIELDS)
    .sort({ createdAt: -1 });

  const voterKey = getVoterKey(req);
  return res.status(200).json({
    posts: posts.map((post) => formatPost(post, voterKey)),
  });
};

/**
 * Get a single published post by slug.
 * GET /api/posts/:slug (Public)
 */
export const getPostBySlug = async (req, res) => {
  const post = await Post.findOne({
    slug: req.params.slug,
    status: 'published',
  })
    .populate('author', AUTHOR_FIELDS)
    .populate('tags', TAG_FIELDS);

  if (!post) {
    return res.status(404).json({ message: 'Post not found' });
  }

  return res.status(200).json({ post: formatPost(post, getVoterKey(req)) });
};

/**
 * Create a new post (draft or published).
 * POST /api/posts (Protected)
 */
export const createPost = async (req, res) => {
  const { title, content, tags, coverImage, status, excerpt } = req.body || {};

  if (typeof title !== 'string' || !title.trim() || typeof content !== 'string' || !content.trim()) {
    return res.status(400).json({ message: 'Title and content are required' });
  }

  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    return res.status(400).json({ message: "Status must be either 'draft' or 'published'" });
  }

  if (coverImage !== undefined && !isValidHttpUrl(coverImage)) {
    return res.status(400).json({ message: 'Cover image must be a valid http:// or https:// URL' });
  }

  if (excerpt !== undefined && (typeof excerpt !== 'string' || excerpt.trim().length > 250)) {
    return res.status(400).json({ message: 'Excerpt must be a string of 250 characters or fewer' });
  }

  const trimmedTitle = title.trim();
  const tagIds = (await resolveTagIds(tags)) ?? [];
  const slug = await generateUniqueSlug(Post, trimmedTitle, 'post');
  const finalExcerpt =
    typeof excerpt === 'string' && excerpt.trim() ? excerpt.trim() : buildExcerpt(content);

  const baseFields = {
    title: trimmedTitle,
    content,
    excerpt: finalExcerpt,
    coverImage: coverImage ? coverImage.trim() : '',
    status: status || 'draft',
    author: req.user._id,
    tags: tagIds,
  };

  let post;
  try {
    post = await Post.create({ ...baseFields, slug });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.slug) {
      post = await Post.create({
        ...baseFields,
        slug: `${slug}-${Date.now().toString(36).slice(-4)}`,
      });
    } else {
      throw error;
    }
  }

  const populatedPost = await populatePostById(post._id);
  return res.status(201).json({ post: formatPost(populatedPost, getVoterKey(req)) });
};

/**
 * Update an existing post (author ownership required).
 * PUT /api/posts/:id (Protected - owner)
 */
export const updatePost = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid post ID' });
  }

  const post = await Post.findById(req.params.id);
  if (!post) {
    return res.status(404).json({ message: 'Post not found' });
  }

  if (post.author.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Not authorized to update this post' });
  }

  const { title, content, tags, coverImage, status, excerpt } = req.body || {};

  if (title !== undefined) {
    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ message: 'Title cannot be empty' });
    }
    const trimmedTitle = title.trim();
    if (trimmedTitle !== post.title) {
      post.title = trimmedTitle;
      // Preserve existing slugs for published posts so shared URLs do not break.
      if (post.status !== 'published') {
        post.slug = await generateUniqueSlug(Post, trimmedTitle, 'post', post._id);
      }
    }
  }

  if (content !== undefined) {
    if (typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ message: 'Content cannot be empty' });
    }
    post.content = content;
    if (excerpt === undefined) {
      post.excerpt = buildExcerpt(content);
    }
  }

  if (excerpt !== undefined) {
    if (typeof excerpt !== 'string' || excerpt.trim().length > 250) {
      return res.status(400).json({ message: 'Excerpt must be a string of 250 characters or fewer' });
    }
    post.excerpt = excerpt.trim() || buildExcerpt(post.content);
  }

  if (coverImage !== undefined) {
    if (!isValidHttpUrl(coverImage)) {
      return res.status(400).json({ message: 'Cover image must be a valid http:// or https:// URL' });
    }
    post.coverImage = coverImage.trim();
  }

  if (status !== undefined) {
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ message: "Status must be either 'draft' or 'published'" });
    }
    post.status = status;
  }

  if (tags !== undefined) {
    post.tags = await resolveTagIds(tags);
  }

  await post.save();
  const populatedPost = await populatePostById(post._id);
  return res.status(200).json({ post: formatPost(populatedPost, getVoterKey(req)) });
};

/**
 * Toggle a user's or guest visitor's heart/like on a published post (1 like per voter, atomic count sync).
 * POST /api/posts/:id/like (Public with X-Visitor-Id, or Authenticated)
 */
export const togglePostLike = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid post ID' });
  }

  const voterKey = getVoterKey(req);
  if (!voterKey) {
    return res.status(400).json({ message: 'Valid visitor ID or authentication is required' });
  }

  const updateOpts = { returnDocument: 'after', timestamps: false, updatePipeline: true };

  const unliked = await Post.findOneAndUpdate(
    { _id: req.params.id, status: 'published', likes: voterKey },
    [
      {
        $set: {
          likes: {
            $filter: { input: { $ifNull: ['$likes', []] }, cond: { $ne: ['$$this', voterKey] } },
          },
        },
      },
      { $set: { likesCount: { $size: '$likes' } } },
    ],
    updateOpts
  );

  if (unliked) {
    return res.status(200).json({
      postId: unliked._id,
      likesCount: unliked.likesCount,
      likedByMe: false,
    });
  }

  const liked = await Post.findOneAndUpdate(
    { _id: req.params.id, status: 'published', likes: { $ne: voterKey } },
    [
      {
        $set: {
          likes: { $setUnion: [{ $ifNull: ['$likes', []] }, [voterKey]] },
        },
      },
      { $set: { likesCount: { $size: '$likes' } } },
    ],
    updateOpts
  );

  if (liked) {
    return res.status(200).json({
      postId: liked._id,
      likesCount: liked.likesCount,
      likedByMe: true,
    });
  }

  // Either the post does not exist/is a draft, or a concurrent toggle updated it first.
  const current = await Post.findOne({ _id: req.params.id, status: 'published' })
    .select('likes likesCount')
    .lean();
  if (!current) {
    return res.status(404).json({ message: 'Post not found' });
  }

  const formatted = formatPost(current, voterKey);
  return res.status(200).json({
    postId: current._id,
    likesCount: formatted.likesCount,
    likedByMe: formatted.likedByMe,
  });
};

/**
 * Delete an existing post (author ownership required).
 * DELETE /api/posts/:id (Protected - owner)
 */
export const deletePost = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid post ID' });
  }

  const post = await Post.findById(req.params.id);
  if (!post) {
    return res.status(404).json({ message: 'Post not found' });
  }

  if (post.author.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Not authorized to delete this post' });
  }

  await Promise.all([Comment.deleteMany({ post: post._id }), post.deleteOne()]);
  return res.status(200).json({ message: 'Post deleted successfully' });
};

/**
 * List comments on a published post (newest first).
 * GET /api/posts/:id/comments (Public)
 */
export const getPostComments = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid post ID' });
  }

  const postExists = await Post.exists({ _id: req.params.id, status: 'published' });
  if (!postExists) {
    return res.status(404).json({ message: 'Post not found' });
  }

  const comments = await Comment.find({ post: req.params.id })
    .populate('author', 'name avatarUrl')
    .sort({ createdAt: -1 });

  return res.status(200).json({ comments });
};

/**
 * Add a comment to a published post (authenticated account required).
 * POST /api/posts/:id/comments (Protected)
 */
export const createPostComment = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid post ID' });
  }

  const rawContent = req.body?.content;
  if (typeof rawContent !== 'string' || !rawContent.trim()) {
    return res.status(400).json({ message: 'Comment cannot be empty' });
  }

  const content = rawContent.trim();
  if (content.length > MAX_COMMENT_LENGTH) {
    return res.status(400).json({ message: `Comment must be ${MAX_COMMENT_LENGTH} characters or fewer` });
  }

  const postExists = await Post.exists({ _id: req.params.id, status: 'published' });
  if (!postExists) {
    return res.status(404).json({ message: 'Post not found' });
  }

  const comment = await Comment.create({
    post: req.params.id,
    author: req.user._id,
    content,
  });

  const commentsCount = await Comment.countDocuments({ post: req.params.id });
  await Post.updateOne({ _id: req.params.id }, { $set: { commentsCount } }, { timestamps: false });

  await comment.populate('author', 'name avatarUrl');
  return res.status(201).json({ comment, commentsCount });
};

/**
 * Delete a user's own comment from a post.
 * DELETE /api/posts/:id/comments/:commentId (Protected - comment owner)
 */
export const deletePostComment = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.params.commentId)) {
    return res.status(400).json({ message: 'Invalid ID' });
  }

  const comment = await Comment.findOne({ _id: req.params.commentId, post: req.params.id });
  if (!comment) {
    return res.status(404).json({ message: 'Comment not found' });
  }

  if (comment.author.toString() !== req.user._id.toString()) {
    return res.status(403).json({ message: 'Not authorized to delete this comment' });
  }

  await comment.deleteOne();
  const commentsCount = await Comment.countDocuments({ post: req.params.id });
  await Post.updateOne({ _id: req.params.id }, { $set: { commentsCount } }, { timestamps: false });

  return res.status(200).json({
    message: 'Comment deleted successfully',
    commentId: comment._id,
    commentsCount,
  });
};

import Post from '../models/Post.js';
import Tag from '../models/Tag.js';
import formatPost, { getListPostProjection, getVoterKey } from '../utils/formatPost.js';

/**
 * List all tags along with their published post counts.
 * GET /api/tags (Public)
 */
export const getTags = async (req, res) => {
  const [tags, counts] = await Promise.all([
    Tag.find().lean(),
    Post.aggregate([
      { $match: { status: 'published' } },
      { $unwind: '$tags' },
      { $group: { _id: '$tags', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(counts.map((entry) => [entry._id.toString(), entry.count]));
  const tagsWithCounts = tags
    .map((tag) => ({
      ...tag,
      postCount: countMap.get(tag._id.toString()) || 0,
    }))
    .filter((tag) => tag.postCount > 0)
    .sort((a, b) => b.postCount - a.postCount || a.name.localeCompare(b.name));

  return res.status(200).json({ tags: tagsWithCounts });
};

/**
 * List all published posts under a specific tag slug.
 * GET /api/tags/:slug/posts (Public)
 */
export const getPostsByTagSlug = async (req, res) => {
  const tag = await Tag.findOne({ slug: req.params.slug.toLowerCase() }).lean();
  if (!tag) {
    return res.status(404).json({ message: 'Tag not found' });
  }

  const voterKey = getVoterKey(req);
  const posts = await Post.find(
    { status: 'published', tags: tag._id },
    getListPostProjection(voterKey)
  )
    .populate('author', 'name bio country avatarUrl socialLinks')
    .populate('tags', 'name slug')
    .sort({ likesCount: -1, createdAt: -1 })
    .lean();

  return res.status(200).json({
    tag,
    posts: posts.map((post) => formatPost(post, voterKey)),
  });
};

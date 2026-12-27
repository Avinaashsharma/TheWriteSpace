const VISITOR_ID_REGEX = /^[a-zA-Z0-9_-]{16,64}$/;

/**
 * Derive a namespaced voter key from an authenticated user or validated guest X-Visitor-Id header/body.
 * ponytail: guest IDs live in localStorage, so a determined caller can clear storage to vote again;
 * upgrade to an HttpOnly signed cookie + rate limit if spam/abuse ever becomes an issue.
 */
export const getVoterKey = (req) => {
  if (req?.user?._id) {
    return `user:${req.user._id.toString()}`;
  }
  const rawVisitorId = req?.body?.visitorId ?? req?.headers?.['x-visitor-id'];
  if (typeof rawVisitorId === 'string') {
    const trimmed = rawVisitorId.trim();
    if (VISITOR_ID_REGEX.test(trimmed)) {
      return `guest:${trimmed}`;
    }
  }
  return null;
};

/**
 * Return post data without exposing voter keys, adding derived likesCount and likedByMe.
 */
const formatPost = (post, voterKey = null) => {
  const obj = typeof post.toObject === 'function' ? post.toObject() : { ...post };
  const likes = Array.isArray(obj.likes) ? obj.likes : [];
  const likedByMe = voterKey ? likes.some((entry) => entry.toString() === voterKey) : false;

  delete obj.likes;
  obj.likesCount = typeof obj.likesCount === 'number' ? obj.likesCount : likes.length;
  obj.commentsCount = typeof obj.commentsCount === 'number' ? obj.commentsCount : 0;
  obj.likedByMe = likedByMe;
  return obj;
};

export default formatPost;

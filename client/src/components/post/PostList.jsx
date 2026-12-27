import PostCard from './PostCard';

export const applyLikeAndSortPosts = (posts, { postId, likesCount, likedByMe }) =>
  posts
    .map((post) => (post._id === postId ? { ...post, likesCount, likedByMe } : post))
    .sort(
      (a, b) =>
        (b.likesCount || 0) - (a.likesCount || 0) ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

const PostList = ({ posts, emptyMessage = 'No published posts found.', onLikeToggled }) => {
  if (!posts || posts.length === 0) {
    return (
      <div className="empty-state">
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="post-list">
      {posts.map((post) => (
        <PostCard key={post._id} post={post} onLikeToggled={onLikeToggled} />
      ))}
    </div>
  );
};

export default PostList;

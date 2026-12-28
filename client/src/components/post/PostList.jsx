import { useEffect, useRef } from 'react';
import PostCard from './PostCard';

export const applyLikeAndSortPosts = (posts, { postId, likesCount, likedByMe }) =>
  posts
    .map((post) => (post._id === postId ? { ...post, likesCount, likedByMe } : post))
    .sort(
      (a, b) =>
        (b.likesCount || 0) - (a.likesCount || 0) ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

const PostList = ({
  posts,
  emptyMessage = 'No published posts found.',
  onLikeToggled,
  revealOnScroll = false,
}) => {
  const listRef = useRef(null);

  useEffect(() => {
    const list = listRef.current;
    if (!revealOnScroll || !list) return undefined;

    const cards = [...list.querySelectorAll('.post-card')];
    if (cards.length === 0) return undefined;

    if (typeof IntersectionObserver === 'undefined') {
      cards.forEach((card) => card.classList.add('is-revealed'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle('is-revealed', entry.isIntersecting);
        });
      },
      { threshold: 0.08 }
    );

    cards.forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [revealOnScroll, posts]);

  if (!posts || posts.length === 0) {
    return (
      <div className="empty-state">
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div ref={listRef} className={`post-list${revealOnScroll ? ' is-reveal-list' : ''}`}>
      {posts.map((post) => (
        <PostCard key={post._id} post={post} onLikeToggled={onLikeToggled} />
      ))}
    </div>
  );
};

export default PostList;

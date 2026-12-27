import { useEffect, useState } from 'react';
import api from '../../api/axios';

const compactNumber = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

export const formatCompactNumber = (value = 0) => compactNumber.format(value);

const LikeButton = ({ postId, likesCount = 0, likedByMe = false, onToggled }) => {
  const [count, setCount] = useState(likesCount);
  const [liked, setLiked] = useState(likedByMe);
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    setCount(likesCount);
    setLiked(likedByMe);
  }, [postId, likesCount, likedByMe]);

  const handleClick = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (isPending) return;

    setIsPending(true);
    try {
      const { data } = await api.post(`/posts/${postId}/like`);
      setCount(data.likesCount);
      setLiked(data.likedByMe);
      onToggled?.({
        postId: data.postId || postId,
        likesCount: data.likesCount,
        likedByMe: data.likedByMe,
      });
    } catch {
      // Keep the last confirmed server count if the request fails.
    } finally {
      setIsPending(false);
    }
  };

  return (
    <button
      type="button"
      className={`like-btn ${liked ? 'is-liked' : ''}`}
      onClick={handleClick}
      disabled={isPending}
      aria-pressed={liked}
      aria-label={liked ? `Remove heart (${count} likes)` : `Heart this article (${count} likes)`}
      title={liked ? 'Remove heart' : 'Like this article'}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill={liked ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
      <span>{formatCompactNumber(count)}</span>
    </button>
  );
};

export default LikeButton;

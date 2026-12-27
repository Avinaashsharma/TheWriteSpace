import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import api, { getApiErrorMessage } from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import AuthorAvatar, { formatPublishDate } from '../common/AuthorAvatar';
import ErrorMessage from '../common/ErrorMessage';
import LoadingSpinner from '../common/LoadingSpinner';
import { formatCompactNumber } from './LikeButton';

const MAX_COMMENT_LENGTH = 1000;

export const CommentCountLink = ({ to, count = 0 }) => (
  <Link
    to={to}
    className="comment-count-link"
    aria-label={`${count} ${count === 1 ? 'comment' : 'comments'}`}
    title="View comments"
  >
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
    <span>{formatCompactNumber(count)}</span>
  </Link>
);

const CommentSection = ({ postId, commentsCount = 0, onCountChange }) => {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();
  const [comments, setComments] = useState([]);
  const [content, setContent] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState('');
  const [deletingId, setDeletingId] = useState('');

  const returnLocation = {
    pathname: location.pathname,
    search: location.search,
    hash: '#comments',
  };

  const fetchComments = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const { data } = await api.get(`/posts/${postId}/comments`);
      const list = data.comments || [];
      setComments(list);
      onCountChange?.(list.length);
    } catch (err) {
      setLoadError(getApiErrorMessage(err, 'Unable to load comments.'));
    } finally {
      setIsLoading(false);
    }
  }, [postId, onCountChange]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError('');

    const trimmed = content.trim();
    if (!trimmed) {
      setSubmitError('Please write a comment before posting.');
      return;
    }
    if (trimmed.length > MAX_COMMENT_LENGTH) {
      setSubmitError(`Comment must be ${MAX_COMMENT_LENGTH} characters or fewer.`);
      return;
    }

    setIsSubmitting(true);
    try {
      const { data } = await api.post(`/posts/${postId}/comments`, { content: trimmed });
      setComments((prev) => [data.comment, ...prev]);
      setContent('');
      onCountChange?.(data.commentsCount);
    } catch (err) {
      setSubmitError(getApiErrorMessage(err, 'Failed to post comment. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (commentId) => {
    setSubmitError('');
    setDeletingId(commentId);
    try {
      const { data } = await api.delete(`/posts/${postId}/comments/${commentId}`);
      setComments((prev) => prev.filter((item) => item._id !== commentId));
      setConfirmDeleteId('');
      onCountChange?.(data.commentsCount);
    } catch (err) {
      setSubmitError(getApiErrorMessage(err, 'Failed to delete comment.'));
    } finally {
      setDeletingId('');
    }
  };

  return (
    <section id="comments" className="comments-section" aria-labelledby="comments-heading">
      <div className="comments-header">
        <h2 id="comments-heading">
          Comments <span className="comments-count-pill">{formatCompactNumber(commentsCount)}</span>
        </h2>
      </div>

      {isAuthenticated ? (
        <form className="comment-form" onSubmit={handleSubmit} noValidate>
          <div className="comment-form-top">
            <AuthorAvatar name={user?.name} avatarUrl={user?.avatarUrl} size="sm" />
            <span className="comment-form-user">{user?.name}</span>
            <span className="char-counter comment-counter">
              {content.trim().length} / {MAX_COMMENT_LENGTH}
            </span>
          </div>
          <textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder="Share your thoughts on this article..."
            rows={3}
            maxLength={MAX_COMMENT_LENGTH}
            disabled={isSubmitting}
            aria-label="Write a comment"
          />
          <div className="comment-form-actions">
            <button
              type="submit"
              className={`btn btn-primary btn-sm ${!content.trim() ? 'btn-unsaved' : ''}`}
              disabled={isSubmitting || !content.trim()}
            >
              {isSubmitting ? 'Posting...' : 'Post Comment'}
            </button>
          </div>
        </form>
      ) : (
        <div className="comment-auth-prompt">
          <p>Anyone can read comments. Log in or sign up to join the discussion.</p>
          <div className="comment-auth-actions">
            <Link to="/login" state={{ from: returnLocation }} className="btn btn-secondary btn-sm">
              Log in
            </Link>
            <Link to="/register" state={{ from: returnLocation }} className="btn btn-primary btn-sm">
              Sign up
            </Link>
          </div>
        </div>
      )}

      <ErrorMessage message={submitError} />

      {isLoading ? (
        <LoadingSpinner label="Loading comments..." />
      ) : loadError ? (
        <ErrorMessage message={loadError} onRetry={fetchComments} />
      ) : comments.length === 0 ? (
        <p className="comments-empty">No comments yet. Be the first to start the conversation.</p>
      ) : (
        <div className="comment-list">
          {comments.map((comment) => {
            const authorName = comment.author?.name || 'Anonymous';
            const isOwner = Boolean(user?._id && comment.author?._id === user._id);
            const isConfirming = confirmDeleteId === comment._id;
            const isDeleting = deletingId === comment._id;

            return (
              <article key={comment._id} className="comment-item">
                <div className="comment-meta">
                  {comment.author?._id ? (
                    <Link to={`/profile/${comment.author._id}`} className="post-author-link">
                      <AuthorAvatar name={authorName} avatarUrl={comment.author?.avatarUrl} size="sm" />
                      <span className="post-author">{authorName}</span>
                    </Link>
                  ) : (
                    <>
                      <AuthorAvatar name={authorName} avatarUrl={comment.author?.avatarUrl} size="sm" />
                      <span className="post-author">{authorName}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <time dateTime={comment.createdAt}>{formatPublishDate(comment.createdAt)}</time>

                  {isOwner && (
                    <div className="comment-owner-actions">
                      {isConfirming ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-danger btn-xs"
                            disabled={isDeleting}
                            onClick={() => handleDelete(comment._id)}
                          >
                            {isDeleting ? 'Deleting...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteId('')}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          onClick={() => setConfirmDeleteId(comment._id)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <p className="comment-body">{comment.content}</p>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default CommentSection;

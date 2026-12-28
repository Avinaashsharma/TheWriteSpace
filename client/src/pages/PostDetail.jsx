import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api/axios';
import AuthorAvatar, { AuthorLinks, CountryBadge, formatPublishDate } from '../components/common/AuthorAvatar';
import ErrorMessage from '../components/common/ErrorMessage';
import LoadingSpinner from '../components/common/LoadingSpinner';
import MarkdownPreview from '../components/editor/MarkdownPreview';
import CommentSection, { CommentCountLink } from '../components/post/CommentSection';
import LikeButton from '../components/post/LikeButton';
import TagPill from '../components/post/TagPill';
import useAuth from '../hooks/useAuth';

const PostDetail = () => {
  const { slug } = useParams();
  const { hash } = useLocation();
  const { user } = useAuth();
  const [post, setPost] = useState(null);
  const [coverFailed, setCoverFailed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isNotFound, setIsNotFound] = useState(false);

  const fetchPost = useCallback(async () => {
    setIsLoading(true);
    setError('');
    setIsNotFound(false);
    setCoverFailed(false);
    try {
      const { data } = await api.get(`/posts/${slug}`);
      setPost(data.post);
    } catch (err) {
      setIsNotFound(err?.response?.status === 404);
      setError(getApiErrorMessage(err, 'Unable to load this article.'));
    } finally {
      setIsLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    fetchPost();
  }, [fetchPost, user?._id]);

  useEffect(() => {
    if (!isLoading && post && hash === '#comments') {
      document.getElementById('comments')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isLoading, post, hash]);

  const handleCommentCountChange = useCallback((nextCount) => {
    setPost((prev) => (prev ? { ...prev, commentsCount: nextCount } : prev));
  }, []);

  if (isLoading) {
    return (
      <div className="articles-page-bg">
        <div className="container page-section">
          <LoadingSpinner label="Loading article..." />
        </div>
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="articles-page-bg">
        <div className="container article-container article-reader-container page-section">
          <Link to="/" className="back-link">
            &larr; Back to feed
          </Link>
          <ErrorMessage
            message={error || 'Article not found.'}
            onRetry={isNotFound ? undefined : fetchPost}
          />
        </div>
      </div>
    );
  }

  const authorName = post.author?.name || 'Anonymous';

  return (
    <div className="articles-page-bg">
      <article className="container article-container article-reader-container page-section">
      <Link to="/" className="back-link">
        &larr; Back to feed
      </Link>

      <header className="article-header">
        {post.tags?.length > 0 && (
          <div className="tag-list">
            {post.tags.map((tag) => (
              <TagPill key={tag._id || tag.slug} tag={tag} />
            ))}
          </div>
        )}

        <h1 className="article-title">{post.title}</h1>

        <div className="article-author-bar">
          {post.author?._id ? (
            <Link to={`/profile/${post.author._id}`} className="article-author-avatar-link">
              <AuthorAvatar name={authorName} avatarUrl={post.author?.avatarUrl} size="md" />
            </Link>
          ) : (
            <AuthorAvatar name={authorName} avatarUrl={post.author?.avatarUrl} size="md" />
          )}
          <div>
            {post.author?._id ? (
              <Link to={`/profile/${post.author._id}`} className="article-author-name-link">
                {authorName}
              </Link>
            ) : (
              <p className="article-author-name">{authorName}</p>
            )}
            <p className="article-meta">
              Published on <time dateTime={post.createdAt}>{formatPublishDate(post.createdAt)}</time>
              {post.author?.bio ? ` · ${post.author.bio}` : ''}
            </p>
            <CountryBadge country={post.author?.country} />
            <AuthorLinks links={post.author?.socialLinks} />
          </div>
          <div className="article-like-wrap">
            <LikeButton
              postId={post._id}
              likesCount={post.likesCount || 0}
              likedByMe={Boolean(post.likedByMe)}
              onToggled={({ likesCount, likedByMe }) =>
                setPost((prev) => (prev ? { ...prev, likesCount, likedByMe } : prev))
              }
            />
            <CommentCountLink to="#comments" count={post.commentsCount || 0} />
          </div>
        </div>
      </header>

      {post.coverImage && !coverFailed && (
        <figure className="article-cover-wrap">
          <img
            src={post.coverImage}
            alt={post.title}
            className="article-cover"
            onError={() => setCoverFailed(true)}
          />
        </figure>
      )}

      <div className="article-body">
        <MarkdownPreview content={post.content} />
      </div>

      <CommentSection
        postId={post._id}
        commentsCount={post.commentsCount || 0}
        onCountChange={handleCommentCountChange}
      />
      </article>
    </div>
  );
};

export default PostDetail;

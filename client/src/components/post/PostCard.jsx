import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AuthorAvatar, { formatPublishDate } from '../common/AuthorAvatar';
import { CommentCountLink } from './CommentSection';
import LikeButton from './LikeButton';
import TagPill from './TagPill';

const PostCard = ({ post, onLikeToggled }) => {
  const [coverFailed, setCoverFailed] = useState(false);
  const authorName = post.author?.name || 'Anonymous';
  const showCover = Boolean(post.coverImage) && !coverFailed;

  useEffect(() => {
    setCoverFailed(false);
  }, [post.coverImage]);

  return (
    <article className="post-card">
      <div className="post-card-main">
        <div className="post-meta">
          {post.author?._id ? (
            <Link to={`/profile/${post.author._id}`} className="post-author-link">
              <AuthorAvatar name={authorName} avatarUrl={post.author?.avatarUrl} size="sm" />
              <span className="post-author">{authorName}</span>
            </Link>
          ) : (
            <>
              <AuthorAvatar name={authorName} avatarUrl={post.author?.avatarUrl} size="sm" />
              <span className="post-author">{authorName}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <time dateTime={post.createdAt}>{formatPublishDate(post.createdAt)}</time>
        </div>

        <Link to={`/post/${post.slug}`} className="post-card-link">
          <h2 className="post-card-title">{post.title}</h2>
          {post.excerpt && <p className="post-card-excerpt">{post.excerpt}</p>}
        </Link>

        <div className="post-card-footer">
          {post.tags?.length > 0 && (
            <div className="tag-list">
              {post.tags.map((tag) => (
                <TagPill key={tag._id || tag.slug} tag={tag} />
              ))}
            </div>
          )}
          <div className="post-card-actions">
            <LikeButton
              postId={post._id}
              likesCount={post.likesCount || 0}
              likedByMe={Boolean(post.likedByMe)}
              onToggled={onLikeToggled}
            />
            <CommentCountLink
              to={`/post/${post.slug}#comments`}
              count={post.commentsCount || 0}
            />
            <Link to={`/post/${post.slug}`} className="card-read-link">
              Read article &rarr;
            </Link>
          </div>
        </div>
      </div>

      {showCover && (
        <Link to={`/post/${post.slug}`} className="post-card-cover-wrap" tabIndex={-1}>
          <img
            src={post.coverImage}
            alt={post.title}
            className="post-card-cover"
            loading="lazy"
            onError={() => setCoverFailed(true)}
          />
        </Link>
      )}
    </article>
  );
};

export default PostCard;

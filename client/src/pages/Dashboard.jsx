import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api/axios';
import { formatPublishDate } from '../components/common/AuthorAvatar';
import ErrorMessage from '../components/common/ErrorMessage';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { formatCompactNumber } from '../components/post/LikeButton';
import TagPill from '../components/post/TagPill';
import useAuth from '../hooks/useAuth';

const Dashboard = () => {
  const { user } = useAuth();
  const [posts, setPosts] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [failedCoverIds, setFailedCoverIds] = useState(() => new Set());

  const fetchMyPosts = useCallback(async () => {
    setIsLoading(true);
    setError('');
    setConfirmDeleteId(null);
    try {
      const { data } = await api.get('/posts/mine');
      setPosts(data.posts || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load your posts.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMyPosts();
  }, [fetchMyPosts]);

  const handleDelete = async (postId) => {
    setError('');
    setDeletingId(postId);
    try {
      await api.delete(`/posts/${postId}`);
      setPosts((prev) => prev.filter((item) => item._id !== postId));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete post.'));
    } finally {
      setDeletingId(null);
    }
  };

  const publishedCount = posts.filter((post) => post.status === 'published').length;
  const draftCount = posts.filter((post) => post.status === 'draft').length;
  const filteredPosts =
    statusFilter === 'all' ? posts : posts.filter((post) => post.status === statusFilter);

  return (
    <div className="articles-page-bg">
      <div className="container article-reader-container page-section">
      <div className="page-header-row">
        <div>
          <h1 className="page-title">Publishing Dashboard</h1>
          <p className="page-subtitle">
            {publishedCount} published · {draftCount} {draftCount === 1 ? 'draft' : 'drafts'}
          </p>
        </div>

        <div className="header-actions">
          {user?._id && (
            <Link to={`/profile/${user._id}`} className="btn btn-secondary btn-sm">
              Public Profile
            </Link>
          )}
          <Link to="/settings" className="btn btn-secondary btn-sm">
            Profile Settings
          </Link>
          <Link to="/editor/new" className="btn btn-primary btn-sm">
            + New Post
          </Link>
        </div>
      </div>

      <div className="filter-tabs" role="tablist" aria-label="Filter your posts">
        {[
          { key: 'all', label: `All (${posts.length})` },
          { key: 'published', label: `Published (${publishedCount})` },
          { key: 'draft', label: `Drafts (${draftCount})` },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={statusFilter === tab.key}
            className={`filter-tab ${statusFilter === tab.key ? 'filter-tab-active' : ''}`}
            onClick={() => {
              setStatusFilter(tab.key);
              setConfirmDeleteId(null);
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <ErrorMessage message={error} onRetry={fetchMyPosts} />

      {isLoading ? (
        <LoadingSpinner label="Loading your posts..." />
      ) : filteredPosts.length === 0 ? (
        <div className={`empty-state ${posts.length === 0 ? 'dashboard-empty' : ''}`}>
          {posts.length === 0 ? (
            <>
              <span className="dashboard-empty-icon" aria-hidden="true">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              </span>
              <h2>Start your first article</h2>
              <p>You have not written any posts yet. Share an idea, note, or tutorial in Markdown.</p>
              <Link
                to="/editor/new"
                className="btn btn-lime"
                style={{ '--type-steps': 21, '--type-duration': '5s' }}
              >
                <span className="btn-typewriter-label">
                  <span className="btn-typewriter-ghost" aria-hidden="true">
                    Write your first post
                  </span>
                  <span className="btn-typewriter-text">Write your first post</span>
                </span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </>
          ) : (
            <p>{`No ${statusFilter} posts found.`}</p>
          )}
        </div>
      ) : (
        <div className="dashboard-list">
          {filteredPosts.map((post) => {
            const isConfirming = confirmDeleteId === post._id;
            const isDeleting = deletingId === post._id;
            const postHref =
              post.status === 'published' ? `/post/${post.slug}` : `/editor/${post._id}`;
            const showCover = Boolean(post.coverImage) && !failedCoverIds.has(post._id);

            return (
              <article key={post._id} className={`dashboard-card is-${post.status}`}>
                <div className="dashboard-card-top">
                  <div className="dashboard-card-body">
                    <div className="dashboard-meta">
                      <span className={`status-badge status-${post.status}`}>{post.status}</span>
                      <span>Updated {formatPublishDate(post.updatedAt || post.createdAt)}</span>
                      {post.status === 'published' && (
                        <div className="dashboard-stats" aria-label="Post engagement">
                          <span className="dashboard-stat" title="Hearts">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                            </svg>
                            {formatCompactNumber(post.likesCount || 0)}
                          </span>
                          <span className="dashboard-stat" title="Comments">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                            </svg>
                            {formatCompactNumber(post.commentsCount || 0)}
                          </span>
                        </div>
                      )}
                    </div>

                    <Link to={postHref} className="post-card-link">
                      <h2 className="post-card-title">{post.title}</h2>
                      {post.excerpt && <p className="post-card-excerpt">{post.excerpt}</p>}
                    </Link>
                  </div>

                  {showCover && (
                    <Link to={postHref} className="dashboard-cover-wrap" tabIndex={-1}>
                      <img
                        src={post.coverImage}
                        alt={post.title}
                        className="dashboard-cover"
                        loading="lazy"
                        onError={() =>
                          setFailedCoverIds((prev) => new Set(prev).add(post._id))
                        }
                      />
                    </Link>
                  )}
                </div>

                <div className="dashboard-card-footer">
                  <div className="tag-list">
                    {post.tags?.map((tag) =>
                      post.status === 'published' ? (
                        <TagPill key={tag._id || tag.slug} tag={tag} />
                      ) : (
                        <span key={tag._id || tag.slug} className="tag-pill">
                          {tag.name}
                        </span>
                      )
                    )}
                  </div>

                  <div className="dashboard-actions">
                    {post.status === 'published' && (
                      <Link to={`/post/${post.slug}`} className="btn btn-ghost btn-sm">
                        View &rarr;
                      </Link>
                    )}
                    <Link to={`/editor/${post._id}`} className="btn btn-secondary btn-sm">
                      Edit
                    </Link>

                    {isConfirming ? (
                      <div className="confirm-delete-group">
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={isDeleting}
                          onClick={() => handleDelete(post._id)}
                        >
                          {isDeleting ? 'Deleting...' : 'Confirm delete'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          disabled={isDeleting}
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => setConfirmDeleteId(post._id)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
};

export default Dashboard;

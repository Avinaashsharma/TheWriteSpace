import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api/axios';
import { formatPublishDate } from '../components/common/AuthorAvatar';
import ErrorMessage from '../components/common/ErrorMessage';
import LoadingSpinner from '../components/common/LoadingSpinner';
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
        <div className="empty-state">
          <p>
            {posts.length === 0
              ? 'You have not written any posts yet.'
              : `No ${statusFilter} posts found.`}
          </p>
          {posts.length === 0 && (
            <Link to="/editor/new" className="btn btn-primary">
              Write your first post
            </Link>
          )}
        </div>
      ) : (
        <div className="dashboard-list">
          {filteredPosts.map((post) => {
            const isConfirming = confirmDeleteId === post._id;
            const isDeleting = deletingId === post._id;
            const postHref =
              post.status === 'published' ? `/post/${post.slug}` : `/editor/${post._id}`;

            return (
              <article key={post._id} className="dashboard-card">
                <div className="dashboard-card-body">
                  <div className="dashboard-meta">
                    <span className={`status-badge status-${post.status}`}>{post.status}</span>
                    <span>Updated {formatPublishDate(post.updatedAt || post.createdAt)}</span>
                  </div>

                  <Link to={postHref} className="post-card-link">
                    <h2 className="post-card-title">{post.title}</h2>
                  </Link>

                  {post.excerpt && <p className="post-card-excerpt">{post.excerpt}</p>}

                  {post.tags?.length > 0 && (
                    <div className="tag-list">
                      {post.tags.map((tag) =>
                        post.status === 'published' ? (
                          <TagPill key={tag._id || tag.slug} tag={tag} />
                        ) : (
                          <span key={tag._id || tag.slug} className="tag-pill">
                            #{tag.name}
                          </span>
                        )
                      )}
                    </div>
                  )}
                </div>

                <div className="dashboard-actions">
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
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Dashboard;

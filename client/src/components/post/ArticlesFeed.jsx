import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { getApiErrorMessage } from '../../api/axios';
import useAuth from '../../hooks/useAuth';
import ErrorMessage from '../common/ErrorMessage';
import LoadingSpinner from '../common/LoadingSpinner';
import PostList, { applyLikeAndSortPosts } from './PostList';
import TagPill from './TagPill';

const ArticlesFeed = ({ showHeader = true, showToolbar = true, revealOnScroll = false, limit, pageSize }) => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSearch = searchParams.get('search') || '';
  const [searchInput, setSearchInput] = useState(activeSearch);
  const [posts, setPosts] = useState([]);
  const [tags, setTags] = useState([]);
  const [visibleCount, setVisibleCount] = useState(pageSize || 0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setSearchInput(activeSearch);
    if (pageSize) {
      setVisibleCount(pageSize);
    }
  }, [activeSearch, pageSize]);

  const fetchFeed = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [postsResult, tagsResult] = await Promise.allSettled([
        api.get('/posts', {
          params: activeSearch ? { search: activeSearch } : {},
        }),
        showToolbar ? api.get('/tags') : Promise.resolve(null),
      ]);

      if (postsResult.status === 'rejected') {
        throw postsResult.reason;
      }

      setPosts(postsResult.value.data.posts || []);
      setTags(
        showToolbar && tagsResult.status === 'fulfilled' && tagsResult.value
          ? (tagsResult.value.data.tags || [])
              .filter((tag) => tag.postCount > 0)
              .slice(0, 6)
          : []
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load articles.'));
    } finally {
      setIsLoading(false);
    }
  }, [activeSearch, showToolbar]);

  useEffect(() => {
    fetchFeed();
  }, [fetchFeed, user?._id]);

  const handleLikeToggled = useCallback((update) => {
    setPosts((prev) => applyLikeAndSortPosts(prev, update));
  }, []);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = searchInput.trim();
    setSearchParams(trimmed ? { search: trimmed } : {});
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setSearchParams({});
  };

  const visiblePosts =
    !activeSearch && limit
      ? posts.slice(0, limit)
      : pageSize
        ? posts.slice(0, visibleCount)
        : posts;
  const hasMorePosts = Boolean(pageSize) && visibleCount < posts.length;

  return (
    <>
      {showHeader && (
        <div className="feed-section-header-row">
          <div>
            <span className="eyebrow">Developer Feed</span>
            <h2 className="section-title">
              {activeSearch ? `Search results for “${activeSearch}”` : 'Top Articles'}
            </h2>
          </div>
          <Link to="/articles" className="section-view-all">
            View all articles &rarr;
          </Link>
        </div>
      )}

      {showToolbar && (
        <div className="feed-toolbar">
          <form className="search-bar" onSubmit={handleSearchSubmit} role="search">
            <div className="search-input-wrap">
              <input
                type="search"
                value={searchInput}
                onChange={(e) => {
                  const nextValue = e.target.value;
                  setSearchInput(nextValue);
                  if (activeSearch && nextValue === '') {
                    setSearchParams({});
                  }
                }}
                placeholder="Search articles by title..."
                aria-label="Search articles by title"
              />
              <button type="submit" className="btn btn-primary search-submit-btn" aria-label="Search">
                <svg
                  className="search-submit-icon"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <span className="search-submit-text">Search</span>
              </button>
            </div>
            {activeSearch && (
              <button type="button" className="btn btn-secondary" onClick={handleClearSearch}>
                Clear
              </button>
            )}
          </form>

          {tags.length > 0 && (
            <div className="feed-tags" aria-label="Top search">
              <span className="feed-tags-label">Top search:</span>
              <div className="tag-list">
                {tags.map((tag) => (
                  <TagPill key={tag._id} tag={tag} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeSearch && !isLoading && !error && (
        <p className="results-summary" style={{ marginBottom: '1rem' }}>
          Showing {posts.length} {posts.length === 1 ? 'result' : 'results'} for{' '}
          <strong>&ldquo;{activeSearch}&rdquo;</strong>
        </p>
      )}

      {isLoading ? (
        <LoadingSpinner label="Loading published articles..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={fetchFeed} />
      ) : (
        <>
          <PostList
            posts={visiblePosts}
            revealOnScroll={revealOnScroll}
            onLikeToggled={handleLikeToggled}
            emptyMessage={
              activeSearch
                ? `No published articles matched "${activeSearch}".`
                : 'No published articles yet. Check back soon!'
            }
          />
          {limit && !activeSearch && posts.length > 0 && (
            <div className="feed-view-all-bottom">
              <Link to="/articles" className="btn btn-secondary">
                View all articles &rarr;
              </Link>
            </div>
          )}
          {!limit && hasMorePosts && (
            <div className="feed-view-all-bottom">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setVisibleCount((prev) => prev + pageSize)}
              >
                View more articles ({posts.length - visibleCount} more)
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
};

export default ArticlesFeed;

import { useCallback, useEffect, useRef, useState } from 'react';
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
  const [totalPosts, setTotalPosts] = useState(0);
  const [hasMorePosts, setHasMorePosts] = useState(false);
  const [tags, setTags] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const requestIdRef = useRef(0);
  const batchSize = pageSize || limit || null;

  useEffect(() => {
    setSearchInput(activeSearch);
  }, [activeSearch]);

  const fetchFeed = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setIsLoading(true);
    setError('');
    try {
      const params = {};
      if (activeSearch) params.search = activeSearch;
      if (batchSize) {
        params.limit = batchSize;
        params.skip = 0;
      }

      const [postsResult, tagsResult] = await Promise.allSettled([
        api.get('/posts', { params }),
        showToolbar ? api.get('/tags') : Promise.resolve(null),
      ]);

      if (requestId !== requestIdRef.current) return;

      if (postsResult.status === 'rejected') {
        throw postsResult.reason;
      }

      const nextPosts = postsResult.value.data.posts || [];
      setPosts(nextPosts);
      setTotalPosts(
        typeof postsResult.value.data.total === 'number'
          ? postsResult.value.data.total
          : nextPosts.length
      );
      setHasMorePosts(Boolean(postsResult.value.data.hasMore));
      setTags(
        showToolbar && tagsResult.status === 'fulfilled' && tagsResult.value
          ? (tagsResult.value.data.tags || [])
              .filter((tag) => tag.postCount > 0)
              .slice(0, 6)
          : []
      );
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(getApiErrorMessage(err, 'Unable to load articles.'));
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [activeSearch, batchSize, showToolbar]);

  const handleLoadMore = async () => {
    if (!pageSize || isLoadingMore) return;
    const requestId = requestIdRef.current;
    setIsLoadingMore(true);
    setError('');
    try {
      const params = { limit: pageSize, skip: posts.length };
      if (activeSearch) params.search = activeSearch;

      const { data } = await api.get('/posts', { params });
      if (requestId !== requestIdRef.current) return;

      const incoming = data.posts || [];
      setPosts((prev) => {
        const seen = new Set(prev.map((item) => item._id));
        const fresh = incoming.filter((item) => !seen.has(item._id));
        return [...prev, ...fresh];
      });
      if (typeof data.total === 'number') setTotalPosts(data.total);
      setHasMorePosts(Boolean(data.hasMore));
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(getApiErrorMessage(err, 'Unable to load more articles.'));
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoadingMore(false);
      }
    }
  };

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

  const visiblePosts = posts;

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
          Showing {posts.length} of {totalPosts} {totalPosts === 1 ? 'result' : 'results'} for{' '}
          <strong>&ldquo;{activeSearch}&rdquo;</strong>
        </p>
      )}

      {isLoading ? (
        <LoadingSpinner label="Loading published articles..." />
      ) : error && posts.length === 0 ? (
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
          {error && <ErrorMessage message={error} onRetry={handleLoadMore} />}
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
                className="btn feed-load-more-btn"
                disabled={isLoadingMore}
                onClick={handleLoadMore}
              >
                <span>{isLoadingMore ? 'Loading more...' : 'View more articles'}</span>
                {!isLoadingMore && (
                  <svg
                    className="feed-load-more-icon"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                )}
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
};

export default ArticlesFeed;

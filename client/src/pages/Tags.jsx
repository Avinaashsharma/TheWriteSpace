import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api/axios';
import ErrorMessage from '../components/common/ErrorMessage';
import LoadingSpinner from '../components/common/LoadingSpinner';

const TOP_TAGS_LIMIT = 9;

const Tags = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSearch = searchParams.get('search') || '';
  const [searchInput, setSearchInput] = useState(activeSearch);
  const [tags, setTags] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setSearchInput(activeSearch);
  }, [activeSearch]);

  const fetchTags = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const { data } = await api.get('/tags');
      setTags((data.tags || []).filter((tag) => tag.postCount > 0));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load tags.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTags();
  }, [fetchTags]);

  const query = searchInput.trim().replace(/^#/, '').toLowerCase();
  const filteredTags = query
    ? tags.filter(
        (tag) => tag.name.toLowerCase().includes(query) || tag.slug.toLowerCase().includes(query)
      )
    : tags;
  const visibleTags = query ? filteredTags : filteredTags.slice(0, TOP_TAGS_LIMIT);
  const hasMoreTags = !query && tags.length > TOP_TAGS_LIMIT;

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const trimmed = searchInput.trim();
    setSearchParams(trimmed ? { search: trimmed } : {});
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setSearchParams({});
  };

  return (
    <div className="articles-page-bg">
      <div className="container page-section">
      <Link to="/" className="back-link">
        &larr; Back to feed
      </Link>

      <header className="tag-page-header">
        <h1>Topics &amp; Tags</h1>
        <p>Browse top developer topics or search above to find any published tag.</p>
      </header>

      <div className="feed-toolbar">
        <form className="search-bar" onSubmit={handleSearchSubmit} role="search">
          <div className="search-input-wrap">
            <input
              type="search"
              value={searchInput}
              onChange={(event) => {
                const nextValue = event.target.value;
                setSearchInput(nextValue);
                if (activeSearch && nextValue === '') {
                  setSearchParams({});
                }
              }}
              placeholder="Search tags (e.g. react, nodejs)..."
              aria-label="Search tags"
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
          {(searchInput || activeSearch) && (
            <button type="button" className="btn btn-secondary" onClick={handleClearSearch}>
              Clear
            </button>
          )}
        </form>
      </div>

      {query && !isLoading && !error && (
        <p className="results-summary" style={{ marginBottom: '1rem' }}>
          Showing {filteredTags.length} {filteredTags.length === 1 ? 'tag' : 'tags'} for{' '}
          <strong>&ldquo;{searchInput.trim()}&rdquo;</strong>
        </p>
      )}

      {!query && !isLoading && !error && tags.length > 0 && (
        <p className="results-summary" style={{ marginBottom: '1rem' }}>
          {hasMoreTags
            ? `Top ${TOP_TAGS_LIMIT} tags (out of ${tags.length}) — search above to find more topics.`
            : 'Top tags — search above to find specific topics.'}
        </p>
      )}

      {isLoading ? (
        <LoadingSpinner label="Loading tags..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={fetchTags} />
      ) : tags.length === 0 ? (
        <div className="empty-state">
          <p>No published tags yet.</p>
        </div>
      ) : visibleTags.length === 0 ? (
        <div className="empty-state">
          <p>No tags matched &ldquo;{searchInput.trim()}&rdquo;.</p>
        </div>
      ) : (
        <div className="tags-grid">
          {visibleTags.map((tag) => (
            <Link key={tag._id} to={`/tag/${tag.slug}`} className="tag-directory-card">
              <span className="tag-directory-name">#{tag.name}</span>
              <span className="tag-directory-count">
                {tag.postCount} {tag.postCount === 1 ? 'post' : 'posts'}
              </span>
            </Link>
          ))}
        </div>
      )}
      </div>
    </div>
  );
};

export default Tags;

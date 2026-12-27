import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api/axios';
import ErrorMessage from '../components/common/ErrorMessage';
import LoadingSpinner from '../components/common/LoadingSpinner';

const Tags = () => {
  const [tags, setTags] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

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

  return (
    <div className="container page-section">
      <Link to="/" className="back-link">
        &larr; Back to feed
      </Link>

      <header className="tag-page-header">
        <h1>Topics &amp; Tags</h1>
        <p>Browse published developer articles organized by technology and topic.</p>
      </header>

      {isLoading ? (
        <LoadingSpinner label="Loading tags..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={fetchTags} />
      ) : tags.length === 0 ? (
        <div className="empty-state">
          <p>No published tags yet.</p>
        </div>
      ) : (
        <div className="tags-grid">
          {tags.map((tag) => (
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
  );
};

export default Tags;

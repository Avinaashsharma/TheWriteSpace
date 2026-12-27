import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api/axios';
import ErrorMessage from '../components/common/ErrorMessage';
import LoadingSpinner from '../components/common/LoadingSpinner';
import PostList, { applyLikeAndSortPosts } from '../components/post/PostList';
import useAuth from '../hooks/useAuth';

const TagPage = () => {
  const { slug } = useParams();
  const { user } = useAuth();
  const [tag, setTag] = useState(null);
  const [posts, setPosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isNotFound, setIsNotFound] = useState(false);

  const fetchTagPosts = useCallback(async () => {
    setIsLoading(true);
    setError('');
    setIsNotFound(false);
    try {
      const { data } = await api.get(`/tags/${slug}/posts`);
      setTag(data.tag);
      setPosts(data.posts || []);
    } catch (err) {
      setIsNotFound(err?.response?.status === 404);
      setError(getApiErrorMessage(err, 'Unable to load posts for this tag.'));
    } finally {
      setIsLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    fetchTagPosts();
  }, [fetchTagPosts, user?._id]);

  const handleLikeToggled = useCallback((update) => {
    setPosts((prev) => applyLikeAndSortPosts(prev, update));
  }, []);

  return (
    <div className="container page-section">
      <Link to="/" className="back-link">
        &larr; Back to feed
      </Link>

      <header className="tag-page-header">
        <h1>#{tag?.name || slug}</h1>
        {!isLoading && !error && (
          <p>
            {posts.length} published {posts.length === 1 ? 'article' : 'articles'}
          </p>
        )}
      </header>

      {isLoading ? (
        <LoadingSpinner label="Loading tagged articles..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={isNotFound ? undefined : fetchTagPosts} />
      ) : (
        <PostList
          posts={posts}
          onLikeToggled={handleLikeToggled}
          emptyMessage={`No published articles under #${tag?.name || slug} yet.`}
        />
      )}
    </div>
  );
};

export default TagPage;

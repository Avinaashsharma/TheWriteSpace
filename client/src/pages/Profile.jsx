import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getApiErrorMessage } from '../api/axios';
import AuthorAvatar, { AuthorLinks, CountryBadge, formatPublishDate } from '../components/common/AuthorAvatar';
import ErrorMessage from '../components/common/ErrorMessage';
import LoadingSpinner from '../components/common/LoadingSpinner';
import PostList, { applyLikeAndSortPosts } from '../components/post/PostList';
import useAuth from '../hooks/useAuth';

const Profile = () => {
  const { id } = useParams();
  const { user: currentUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isNotFound, setIsNotFound] = useState(false);

  const fetchProfile = useCallback(async () => {
    setIsLoading(true);
    setError('');
    setIsNotFound(false);
    try {
      const { data } = await api.get(`/users/${id}`);
      setProfile(data.user);
      setPosts(data.posts || []);
    } catch (err) {
      setIsNotFound(err?.response?.status === 404);
      setError(getApiErrorMessage(err, 'Unable to load author profile.'));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile, currentUser?._id]);

  const handleLikeToggled = useCallback((update) => {
    setPosts((prev) => applyLikeAndSortPosts(prev, update));
  }, []);

  if (isLoading) {
    return (
      <div className="container page-section">
        <LoadingSpinner label="Loading profile..." />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="container page-section">
        <Link to="/" className="back-link">
          &larr; Back to feed
        </Link>
        <ErrorMessage
          message={error || 'User not found.'}
          onRetry={isNotFound ? undefined : fetchProfile}
        />
      </div>
    );
  }

  const isOwnProfile = currentUser?._id === profile._id;

  return (
    <div className="container article-reader-container page-section">
      <Link to="/" className="back-link">
        &larr; Back to feed
      </Link>

      <section className="profile-header-card">
        <div className="profile-identity">
          <AuthorAvatar name={profile.name} avatarUrl={profile.avatarUrl} size="lg" />
          <div>
            <h1>{profile.name}</h1>
            {profile.bio && <p className="profile-bio">{profile.bio}</p>}
            <p className="profile-meta">
              Joined {formatPublishDate(profile.createdAt)} · {posts.length} published{' '}
              {posts.length === 1 ? 'post' : 'posts'}
            </p>
            <CountryBadge country={profile.country} />
            <AuthorLinks links={profile.socialLinks} />
          </div>
        </div>

        {isOwnProfile && (
          <Link to="/settings" className="btn btn-secondary btn-sm">
            Edit Profile
          </Link>
        )}
      </section>

      <h2 className="section-heading">Published Articles</h2>
      <PostList
        posts={posts}
        onLikeToggled={handleLikeToggled}
        emptyMessage={`${profile.name} has not published any articles yet.`}
      />
    </div>
  );
};

export default Profile;

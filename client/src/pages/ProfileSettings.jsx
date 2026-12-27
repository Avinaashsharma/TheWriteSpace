import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiErrorMessage, isValidHttpUrl } from '../api/axios';
import AuthorAvatar from '../components/common/AuthorAvatar';
import ErrorMessage from '../components/common/ErrorMessage';
import useAuth from '../hooks/useAuth';

const ProfileSettings = () => {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setBio(user.bio || '');
      setAvatarUrl(user.avatarUrl || '');
    }
  }, [user]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!name.trim()) {
      setError('Display name cannot be empty.');
      return;
    }

    if (bio.trim().length > 200) {
      setError('Bio must be 200 characters or fewer.');
      return;
    }

    if (avatarUrl.trim() && !isValidHttpUrl(avatarUrl)) {
      setError('Avatar URL must start with http:// or https://.');
      return;
    }

    setIsSaving(true);
    try {
      const { data } = await api.put('/users/me', {
        name: name.trim(),
        bio: bio.trim(),
        avatarUrl: avatarUrl.trim(),
      });
      updateUser(data.user);
      setSuccessMessage('Profile updated successfully.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="container article-container page-section">
      <div className="page-header-row">
        <div>
          <Link to="/dashboard" className="back-link">
            &larr; Back to dashboard
          </Link>
          <h1 className="page-title">Profile Settings</h1>
        </div>

        {user?._id && (
          <Link to={`/profile/${user._id}`} className="btn btn-secondary btn-sm">
            View Public Profile
          </Link>
        )}
      </div>

      <section className="settings-card">
        <div className="settings-avatar-preview">
          <AuthorAvatar name={name || user?.name} avatarUrl={avatarUrl} size="lg" />
          <div>
            <p className="settings-preview-name">{name.trim() || user?.name}</p>
            <p className="settings-preview-email">{user?.email}</p>
          </div>
        </div>

        <ErrorMessage message={error} />

        {successMessage && (
          <div className="success-banner" role="status">
            <span>{successMessage}</span>
            {user?._id && (
              <Link to={`/profile/${user._id}`} className="text-link">
                View profile &rarr;
              </Link>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label htmlFor="profile-name">Display Name</label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Your display name"
              disabled={isSaving}
              required
            />
          </div>

          <div className="form-group">
            <div className="label-row">
              <label htmlFor="profile-bio">Short Bio</label>
              <span className="char-counter">{bio.trim().length} / 200</span>
            </div>
            <textarea
              id="profile-bio"
              rows={3}
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              placeholder="Tell readers what you build and write about..."
              maxLength={200}
              disabled={isSaving}
            />
          </div>

          <div className="form-group">
            <label htmlFor="profile-avatar">Avatar URL</label>
            <input
              id="profile-avatar"
              type="url"
              value={avatarUrl}
              onChange={(event) => setAvatarUrl(event.target.value)}
              placeholder="https://example.com/avatar.png"
              disabled={isSaving}
            />
          </div>

          <div className="form-actions-end">
            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

export default ProfileSettings;

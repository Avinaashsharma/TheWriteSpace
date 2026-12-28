import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getApiErrorMessage, isValidAvatarUrl, isValidHttpUrl } from '../api/axios';
import AuthorAvatar from '../components/common/AuthorAvatar';
import ErrorMessage from '../components/common/ErrorMessage';
import useAuth from '../hooks/useAuth';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SOURCE_FILE_BYTES = 5 * 1024 * 1024;
const MAX_AVATAR_DATA_URL_LENGTH = 200_000;
const MAX_SOCIAL_LINKS = 5;

const normalizeLinks = (links) =>
  (links || [])
    .map((item) => ({
      label: (item?.label || '').trim(),
      url: (item?.url || '').trim(),
    }))
    .filter((item) => item.label || item.url);

const renderSquareAvatar = (img, size, mime, quality) => {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = (img.naturalWidth - side) / 2;
  const sy = (img.naturalHeight - side) / 2;
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  const out = canvas.toDataURL(mime, quality);
  return out.startsWith(`data:${mime};`) ? out : canvas.toDataURL('image/jpeg', quality);
};

const compressAvatarFile = async (file) => {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Please choose a JPEG, PNG, or WebP image.');
  }
  if (file.size > MAX_SOURCE_FILE_BYTES) {
    throw new Error('Image file must be 5 MB or smaller.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image file.'));
      el.src = objectUrl;
    });

    let dataUrl = renderSquareAvatar(img, 256, 'image/webp', 0.82);
    if (dataUrl.length > MAX_AVATAR_DATA_URL_LENGTH) {
      dataUrl = renderSquareAvatar(img, 192, 'image/jpeg', 0.72);
    }
    if (dataUrl.length > MAX_AVATAR_DATA_URL_LENGTH) {
      throw new Error('Compressed image is still too large. Please try a different photo.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
};

const ProfileSettings = () => {
  const { user, updateUser } = useAuth();
  const fileInputRef = useRef(null);
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [country, setCountry] = useState(user?.country || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [socialLinks, setSocialLinks] = useState(() =>
    user?.socialLinks?.length ? user.socialLinks.map((l) => ({ label: l.label || '', url: l.url || '' })) : []
  );
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setBio(user.bio || '');
      setCountry(user.country || '');
      setAvatarUrl(user.avatarUrl || '');
      setSocialLinks(
        user.socialLinks?.length ? user.socialLinks.map((l) => ({ label: l.label || '', url: l.url || '' })) : []
      );
    }
  }, [user]);

  const hasChanges =
    Boolean(user) &&
    (name.trim() !== (user.name || '').trim() ||
      bio.trim() !== (user.bio || '').trim() ||
      country.trim() !== (user.country || '').trim() ||
      avatarUrl.trim() !== (user.avatarUrl || '').trim() ||
      JSON.stringify(normalizeLinks(socialLinks)) !== JSON.stringify(normalizeLinks(user.socialLinks)));

  const handleLinkChange = (index, field, value) => {
    setSocialLinks((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const handleAddLink = () => {
    setSocialLinks((prev) => (prev.length >= MAX_SOCIAL_LINKS ? prev : [...prev, { label: '', url: '' }]));
  };

  const handleRemoveLink = (index) => {
    setSocialLinks((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError('');
    setSuccessMessage('');
    try {
      const dataUrl = await compressAvatarFile(file);
      setAvatarUrl(dataUrl);
    } catch (err) {
      setError(err.message || 'Could not process the selected image.');
    }
  };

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

    if (country.trim().length > 60) {
      setError('Country must be 60 characters or fewer.');
      return;
    }

    if (avatarUrl.trim() && !isValidAvatarUrl(avatarUrl)) {
      setError('Avatar must be a valid http(s) URL or a PNG/JPEG/WebP image under 150 KB.');
      return;
    }

    const cleanedLinks = normalizeLinks(socialLinks);
    for (const link of cleanedLinks) {
      if (link.label.length > 40) {
        setError('Link label must be 40 characters or fewer.');
        return;
      }
      if (!link.url || !isValidHttpUrl(link.url)) {
        setError('Each profile link must include a valid http:// or https:// URL.');
        return;
      }
    }

    setIsSaving(true);
    try {
      const { data } = await api.put('/users/me', {
        name: name.trim(),
        bio: bio.trim(),
        country: country.trim(),
        avatarUrl: avatarUrl.trim(),
        socialLinks: cleanedLinks,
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

        <div className="header-actions">
          {user?._id && (
            <Link to={`/profile/${user._id}`} className="btn btn-secondary btn-sm">
              View Public Profile
            </Link>
          )}
          <button
            type="submit"
            form="profile-settings-form"
            className={`btn btn-primary btn-sm ${hasChanges ? 'btn-unsaved' : ''}`}
            disabled={isSaving}
          >
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      <section className="settings-card">
        <div className="settings-avatar-preview">
          <AuthorAvatar name={name || user?.name} avatarUrl={avatarUrl} size="lg" />
          <div className="settings-avatar-meta">
            <p className="settings-preview-name">{name.trim() || user?.name}</p>
            <p className="settings-preview-email">{user?.email}</p>
            <div className="settings-avatar-actions">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                hidden
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSaving}
              >
                Upload Photo
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setAvatarUrl('');
                    setSuccessMessage('');
                  }}
                  disabled={isSaving}
                >
                  Remove
                </button>
              )}
            </div>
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

        <form id="profile-settings-form" onSubmit={handleSubmit} className="auth-form" noValidate>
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
            <label htmlFor="profile-country">Country</label>
            <input
              id="profile-country"
              type="text"
              value={country}
              onChange={(event) => setCountry(event.target.value)}
              placeholder="e.g. India"
              maxLength={60}
              autoComplete="country-name"
              disabled={isSaving}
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
            <div className="label-row">
              <label>Profile Links</label>
              <span className="char-counter">
                {socialLinks.length} / {MAX_SOCIAL_LINKS}
              </span>
            </div>
            {socialLinks.length > 0 && (
              <div className="settings-links-list">
                {socialLinks.map((link, index) => (
                  <div key={index} className="settings-link-row">
                    <input
                      type="text"
                      value={link.label}
                      onChange={(event) => handleLinkChange(index, 'label', event.target.value)}
                      placeholder="Label (e.g. LinkedIn, GitHub)"
                      aria-label={`Link ${index + 1} label`}
                      maxLength={40}
                      disabled={isSaving}
                    />
                    <input
                      type="url"
                      value={link.url}
                      onChange={(event) => handleLinkChange(index, 'url', event.target.value)}
                      placeholder="https://github.com/username"
                      aria-label={`Link ${index + 1} URL`}
                      disabled={isSaving}
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleRemoveLink(index)}
                      disabled={isSaving}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="settings-links-footer">
              {socialLinks.length < MAX_SOCIAL_LINKS && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleAddLink}
                  disabled={isSaving}
                >
                  + Add Link
                </button>
              )}
              <span className="settings-hint">
                Add LinkedIn, GitHub, portfolio, or any website link shown on your articles and profile.
              </span>
            </div>
          </div>

        </form>
      </section>
    </div>
  );
};

export default ProfileSettings;

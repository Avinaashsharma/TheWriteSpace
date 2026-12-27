import { useEffect, useState } from 'react';

const AuthorAvatar = ({ name = 'User', avatarUrl = '', size = 'md' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const initial = (name.trim().charAt(0) || 'U').toUpperCase();

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className={`avatar avatar-${size}`}
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <span className={`avatar avatar-fallback avatar-${size}`} aria-hidden="true">
      {initial}
    </span>
  );
};

export const formatPublishDate = (isoDate) => {
  if (!isoDate) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(isoDate));
};

export default AuthorAvatar;

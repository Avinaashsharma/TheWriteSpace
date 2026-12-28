import { useEffect, useState } from 'react';
import { isValidHttpUrl } from '../../api/axios';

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

const KNOWN_HOSTS = [
  ['linkedin.com', 'LinkedIn'],
  ['github.com', 'GitHub'],
  ['x.com', 'X'],
  ['twitter.com', 'Twitter'],
  ['youtube.com', 'YouTube'],
  ['instagram.com', 'Instagram'],
  ['medium.com', 'Medium'],
  ['hashnode.com', 'Hashnode'],
];

const getLinkLabel = (link) => {
  if (link.label?.trim()) return link.label.trim();
  try {
    const host = new URL(link.url).hostname.replace(/^www\./i, '').toLowerCase();
    const known = KNOWN_HOSTS.find(([domain]) => host === domain || host.endsWith(`.${domain}`));
    return known ? known[1] : host;
  } catch {
    return 'Website';
  }
};

export const CountryBadge = ({ country = '' }) => {
  const label = country.trim();
  if (!label) return null;

  return (
    <span className="country-badge" title={`Based in ${label}`}>
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0Z" />
        <circle cx="12" cy="10" r="3" />
      </svg>
      <span>{label}</span>
    </span>
  );
};

export const AuthorLinks = ({ links = [] }) => {
  const safeLinks = (links || []).filter((link) => link?.url?.trim() && isValidHttpUrl(link.url));
  if (safeLinks.length === 0) return null;

  return (
    <div className="author-links">
      {safeLinks.map((link, idx) => (
        <a
          key={`${link.url}-${idx}`}
          href={link.url.trim()}
          target="_blank"
          rel="noopener noreferrer"
          className="author-link-pill"
        >
          {getLinkLabel(link)} <span aria-hidden="true">&#8599;</span>
        </a>
      ))}
    </div>
  );
};

export default AuthorAvatar;

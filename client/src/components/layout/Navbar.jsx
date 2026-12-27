import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import AuthorAvatar from '../common/AuthorAvatar';

const Navbar = () => {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const { pathname } = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    setIsMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isMenuOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen]);

  const handleNavClick = (event) => {
    if (event.target.closest('a, button')) {
      setIsMenuOpen(false);
    }
  };

  const isArticlesActive = pathname === '/articles' || pathname.startsWith('/post/');
  const isTagsActive = pathname === '/tags' || pathname.startsWith('/tag/');
  const isEditorActive = pathname.startsWith('/editor');
  const isProfileActive =
    pathname === '/settings' || (Boolean(user?._id) && pathname === `/profile/${user._id}`);

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            W
          </span>
          <span className="brand-name">The WriteSpace</span>
        </Link>

        <button
          type="button"
          className={`nav-toggle ${isMenuOpen ? 'is-open' : ''}`}
          onClick={() => setIsMenuOpen((prev) => !prev)}
          aria-expanded={isMenuOpen}
          aria-controls="primary-navigation"
          aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          <span className="nav-toggle-bar" aria-hidden="true" />
          <span className="nav-toggle-bar" aria-hidden="true" />
          <span className="nav-toggle-bar" aria-hidden="true" />
        </button>

        <nav
          id="primary-navigation"
          className={`nav-links ${isMenuOpen ? 'is-open' : ''}`}
          aria-label="Primary navigation"
          onClick={handleNavClick}
        >
          {isAuthenticated && (
            <NavLink
              to="/dashboard"
              className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
            >
              Dashboard
            </NavLink>
          )}
          <Link
            to="/articles"
            className={`nav-link ${isArticlesActive ? 'is-active' : ''}`}
            aria-current={isArticlesActive ? 'page' : undefined}
          >
            Articles
          </Link>
          <Link
            to="/tags"
            className={`nav-link ${isTagsActive ? 'is-active' : ''}`}
            aria-current={isTagsActive ? 'page' : undefined}
          >
            Tags
          </Link>

          {isLoading ? (
            <span className="nav-status">Checking session...</span>
          ) : isAuthenticated ? (
            <div className="nav-user">
              <Link
                to="/editor/new"
                className={`nav-link ${isEditorActive ? 'is-active' : ''}`}
                aria-current={isEditorActive ? 'page' : undefined}
              >
                Write
              </Link>
              <Link
                to="/settings"
                className={`nav-user-pill ${isProfileActive ? 'is-active' : ''}`}
                aria-current={isProfileActive ? 'page' : undefined}
                title="Profile & Settings"
              >
                <AuthorAvatar name={user?.name} avatarUrl={user?.avatarUrl} size="sm" />
                <span className="nav-user-name">{user?.name}</span>
              </Link>
              <button type="button" onClick={logout} className="btn btn-secondary btn-sm">
                Logout
              </button>
            </div>
          ) : (
            <div className="nav-auth">
              <NavLink
                to="/login"
                className={({ isActive }) => `btn btn-ghost btn-sm nav-link-btn ${isActive ? 'is-active' : ''}`}
              >
                Log in
              </NavLink>
              <NavLink
                to="/register"
                className={({ isActive }) => `btn btn-primary btn-sm nav-cta ${isActive ? 'is-active' : ''}`}
              >
                Sign up
              </NavLink>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
};

export default Navbar;

import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';

const Footer = () => {
  const { isAuthenticated } = useAuth();

  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div className="footer-brand-col">
          <Link to="/" className="footer-identity">
            <span className="brand-mark brand-mark-lime" aria-hidden="true">
              W
            </span>
            <span className="footer-wordmark">The WriteSpace</span>
          </Link>
          <p className="footer-desc">
            A developer-first blogging and publishing platform built for clean Markdown writing and syntax-highlighted code.
          </p>
        </div>

        <div className="footer-col">
          <span className="footer-heading">Explore</span>
          <Link to="/">Home</Link>
          <Link to="/articles">Articles</Link>
          <Link to="/tags">Topics &amp; Tags</Link>
        </div>

        <div className="footer-col">
          <span className="footer-heading">Publishing</span>
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/editor/new">Write a Post</Link>
        </div>

        <div className="footer-col">
          <span className="footer-heading">Account</span>
          {isAuthenticated ? (
            <Link to="/settings">Profile Settings</Link>
          ) : (
            <>
              <Link to="/login">Log in</Link>
              <Link to="/register">Sign up</Link>
            </>
          )}
        </div>
      </div>

      <div className="footer-bottom">
        <div className="container footer-bottom-inner">
          <p className="footer-note">Made by TheWriteSpace. All rights reserved.</p>
          <p className="footer-brand">TheWriteSpace : Developer Publishing Platform</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

import { Link } from 'react-router-dom';
import ArticlesFeed from '../components/post/ArticlesFeed';
import useAuth from '../hooks/useAuth';

const Articles = () => {
  const { isAuthenticated } = useAuth();

  return (
    <div className="container article-reader-container page-section">
      <div className="page-header-row">
        <div>
          <Link to="/" className="back-link">
            &larr; Back to home
          </Link>
          <h1 className="page-title">Articles</h1>
          <p className="page-subtitle">
            Browse all published tutorials, engineering notes, and developer guides.
          </p>
        </div>

        <div className="header-actions">
          <Link to="/tags" className="btn btn-secondary btn-sm">
            Browse Tags
          </Link>
          {isAuthenticated && (
            <Link to="/editor/new" className="btn btn-primary btn-sm">
              + Write a Post
            </Link>
          )}
        </div>
      </div>

      <ArticlesFeed showHeader={false} />
    </div>
  );
};

export default Articles;

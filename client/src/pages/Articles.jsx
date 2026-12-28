import { Link } from 'react-router-dom';
import ArticlesFeed from '../components/post/ArticlesFeed';
import useAuth from '../hooks/useAuth';

const Articles = () => {
  const { isAuthenticated } = useAuth();

  return (
    <div className="articles-page">
      <section className="articles-hero">
        <div className="container article-reader-container articles-hero-inner">
          <div>
            <Link to="/" className="back-link articles-back-link">
              &larr; Back to home
            </Link>
            <h1 className="page-title">Articles</h1>
            <p className="page-subtitle">
              Browse all published tutorials, engineering notes, and developer guides.
            </p>
          </div>

          <div className="header-actions">
            <Link to="/tags" className="btn btn-outline-light btn-sm">
              Browse Tags
            </Link>
            {isAuthenticated && (
              <Link to="/editor/new" className="btn btn-lime btn-sm">
                + Write a Post
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="container article-reader-container page-section">
        <ArticlesFeed showHeader={false} pageSize={16} />
      </div>
    </div>
  );
};

export default Articles;

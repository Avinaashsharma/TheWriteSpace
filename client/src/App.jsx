import { useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import Footer from './components/layout/Footer';
import Navbar from './components/layout/Navbar';
import ProtectedRoute from './components/layout/ProtectedRoute';
import Articles from './pages/Articles';
import Dashboard from './pages/Dashboard';
import Feed from './pages/Feed';
import Login from './pages/Login';
import PostDetail from './pages/PostDetail';
import PostEditor from './pages/PostEditor';
import Profile from './pages/Profile';
import ProfileSettings from './pages/ProfileSettings';
import Register from './pages/Register';
import TagPage from './pages/TagPage';
import Tags from './pages/Tags';
import VerifyEmail from './pages/VerifyEmail';

const App = () => {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [pathname, hash]);

  return (
  <div className="app-shell">
    <Navbar />
    <main className="main-content">
      <Routes>
        <Route path="/" element={<Feed />} />
        <Route path="/articles" element={<Articles />} />
        <Route path="/post/:slug" element={<PostDetail />} />
        <Route path="/tags" element={<Tags />} />
        <Route path="/tag/:slug" element={<TagPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/profile/:id" element={<Profile />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/editor/new"
          element={
            <ProtectedRoute>
              <PostEditor />
            </ProtectedRoute>
          }
        />
        <Route
          path="/editor/:id"
          element={
            <ProtectedRoute>
              <PostEditor />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <ProfileSettings />
            </ProtectedRoute>
          }
        />
        <Route
          path="*"
          element={
            <div className="container page-section empty-state">
              <h1>Page not found</h1>
              <p>The page you requested does not exist.</p>
              <Link to="/" className="btn btn-primary">
                Back to feed
              </Link>
            </div>
          }
        />
      </Routes>
    </main>
    <Footer />
  </div>
  );
};

export default App;

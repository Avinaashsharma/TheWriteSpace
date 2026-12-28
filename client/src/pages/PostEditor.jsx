import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getApiErrorMessage, isValidHttpUrl } from '../api/axios';
import ErrorMessage from '../components/common/ErrorMessage';
import LoadingSpinner from '../components/common/LoadingSpinner';
import MarkdownEditor from '../components/editor/MarkdownEditor';

const parseTagList = (raw) =>
  raw
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

const toTagKey = (tags) => [...new Set(tags)].sort().join(',');

const PostEditor = () => {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [coverFailed, setCoverFailed] = useState(false);
  const [tagsInput, setTagsInput] = useState('');
  const [currentStatus, setCurrentStatus] = useState('draft');
  const [existingSlug, setExistingSlug] = useState('');
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [availableTags, setAvailableTags] = useState([]);

  const [isLoading, setIsLoading] = useState(isEditMode);
  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submittingStatus, setSubmittingStatus] = useState('');

  const loadEditorData = useCallback(async () => {
    setLoadError('');
    setSubmitError('');
    setCoverFailed(false);

    if (!isEditMode) {
      setTitle('');
      setContent('');
      setCoverImage('');
      setTagsInput('');
      setCurrentStatus('draft');
      setExistingSlug('');
      setSavedSnapshot(null);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }

    try {
      const [tagsResult, postsResult] = await Promise.allSettled([
        api.get('/tags'),
        isEditMode ? api.get('/posts/mine') : Promise.resolve(null),
      ]);

      if (isEditMode && postsResult.status === 'rejected') {
        throw postsResult.reason;
      }

      setAvailableTags(
        tagsResult.status === 'fulfilled'
          ? (tagsResult.value.data.tags || []).filter((tag) => tag.postCount > 0).slice(0, 5)
          : []
      );

      if (isEditMode && postsResult.status === 'fulfilled' && postsResult.value) {
        const existing = (postsResult.value.data.posts || []).find((item) => item._id === id);
        if (!existing) {
          setLoadError('Post not found or you are not authorized to edit it.');
          return;
        }
        const loadedTitle = existing.title || '';
        const loadedContent = existing.content || '';
        const loadedCover = existing.coverImage || '';
        const loadedTagNames = (existing.tags || []).map((tag) => tag.name.toLowerCase());
        setTitle(loadedTitle);
        setContent(loadedContent);
        setCoverImage(loadedCover);
        setTagsInput(loadedTagNames.join(', '));
        setCurrentStatus(existing.status || 'draft');
        setExistingSlug(existing.slug || '');
        setSavedSnapshot({
          title: loadedTitle.trim(),
          content: loadedContent,
          coverImage: loadedCover.trim(),
          tagKey: toTagKey(loadedTagNames),
        });
      }
    } catch (err) {
      if (isEditMode) {
        setLoadError(getApiErrorMessage(err, 'Unable to load this post for editing.'));
      }
    } finally {
      setIsLoading(false);
    }
  }, [id, isEditMode]);

  useEffect(() => {
    loadEditorData();
  }, [loadEditorData]);

  const activeTags = parseTagList(tagsInput);

  const toggleSuggestedTag = (tagName) => {
    const normalized = tagName.toLowerCase();
    const next = activeTags.includes(normalized)
      ? activeTags.filter((item) => item !== normalized)
      : [...activeTags, normalized];
    setTagsInput(next.join(', '));
  };

  const handleSave = async (targetStatus) => {
    setSubmitError('');

    if (!title.trim() || !content.trim()) {
      setSubmitError('Title and Markdown content are required.');
      return;
    }

    if (coverImage.trim() && !isValidHttpUrl(coverImage)) {
      setSubmitError('Cover image URL must start with http:// or https://.');
      return;
    }

    setSubmittingStatus(targetStatus);
    try {
      const payload = {
        title: title.trim(),
        content,
        coverImage: coverImage.trim(),
        tags: activeTags,
        status: targetStatus,
      };

      const { data } = isEditMode
        ? await api.put(`/posts/${id}`, payload)
        : await api.post('/posts', payload);

      const savedPost = data.post;
      setSavedSnapshot({
        title: title.trim(),
        content,
        coverImage: coverImage.trim(),
        tagKey: toTagKey(activeTags),
      });
      if (savedPost?.status === 'published' && savedPost?.slug) {
        navigate(`/post/${savedPost.slug}`);
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setSubmitError(getApiErrorMessage(err, 'Failed to save post. Please try again.'));
    } finally {
      setSubmittingStatus('');
    }
  };

  if (isLoading) {
    return (
      <div className="articles-page-bg">
        <div className="container page-section">
          <LoadingSpinner label="Loading post editor..." />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="articles-page-bg">
        <div className="container page-section">
          <Link to="/dashboard" className="back-link">
            &larr; Back to dashboard
          </Link>
          <ErrorMessage message={loadError} />
        </div>
      </div>
    );
  }

  const isBusy = Boolean(submittingStatus);
  const hasPublishedChanges =
    Boolean(savedSnapshot) &&
    isEditMode &&
    currentStatus === 'published' &&
    (title.trim() !== savedSnapshot.title ||
      content !== savedSnapshot.content ||
      coverImage.trim() !== savedSnapshot.coverImage ||
      toTagKey(activeTags) !== savedSnapshot.tagKey);

  return (
    <div className="articles-page-bg">
      <div className="container editor-page page-section">
      <div className="page-header-row">
        <div>
          <Link to="/dashboard" className="back-link">
            &larr; Back to dashboard
          </Link>
          <div className="editor-title-row">
            <h1>{isEditMode ? 'Edit Post' : 'Write a New Post'}</h1>
            {isEditMode && (
              <span className={`status-badge status-${currentStatus}`}>{currentStatus}</span>
            )}
            {isEditMode && currentStatus === 'published' && existingSlug && (
              <Link to={`/post/${existingSlug}`} className="text-link">
                View post &rarr;
              </Link>
            )}
          </div>
        </div>

        <div className="editor-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={isBusy}
            onClick={() => handleSave('draft')}
          >
            {submittingStatus === 'draft' ? 'Saving draft...' : 'Save as Draft'}
          </button>
          <button
            type="button"
            className={`btn btn-primary ${hasPublishedChanges ? 'btn-unsaved' : ''}`}
            disabled={isBusy}
            onClick={() => handleSave('published')}
          >
            {submittingStatus === 'published'
              ? 'Publishing...'
              : isEditMode && currentStatus === 'published'
                ? 'Update Published Post'
                : 'Publish'}
          </button>
        </div>
      </div>

      <ErrorMessage message={submitError} />

      <form
        className="editor-form"
        onSubmit={(event) => {
          event.preventDefault();
          handleSave(currentStatus);
        }}
        noValidate
      >
        <div className="editor-meta-card">
          <div className="form-group">
            <label htmlFor="post-title">Post Title</label>
            <input
              id="post-title"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Enter your post title..."
              disabled={isBusy}
              required
            />
          </div>

          <div className="editor-two-col">
            <div className="form-group">
              <label htmlFor="post-tags">Tags (comma-separated)</label>
              <input
                id="post-tags"
                type="text"
                value={tagsInput}
                onChange={(event) => setTagsInput(event.target.value)}
                placeholder="javascript, mongodb, webdev"
                disabled={isBusy}
              />
            </div>

            <div className="form-group">
              <label htmlFor="post-cover">Cover Image URL (optional)</label>
              <input
                id="post-cover"
                type="url"
                value={coverImage}
                onChange={(event) => {
                  setCoverImage(event.target.value);
                  setCoverFailed(false);
                }}
                placeholder="https://images.unsplash.com/..."
                disabled={isBusy}
              />
            </div>
          </div>

          {availableTags.length > 0 && (
            <div className="suggested-tags">
              <span className="feed-tags-label">Top tags:</span>
              <div className="tag-list">
                {availableTags.map((tag) => {
                  const selected = activeTags.includes(tag.name.toLowerCase());
                  return (
                    <button
                      key={tag._id}
                      type="button"
                      className={`tag-pill tag-toggle ${selected ? 'tag-toggle-active' : ''}`}
                      onClick={() => toggleSuggestedTag(tag.name)}
                      disabled={isBusy}
                    >
                      #{tag.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {coverImage.trim() && !coverFailed && (
            <div className="editor-cover-preview">
              <img
                src={coverImage.trim()}
                alt="Cover preview"
                onError={() => setCoverFailed(true)}
              />
            </div>
          )}

          {coverImage.trim() && coverFailed && (
            <p className="field-hint-error">
              Unable to preview image from this URL. Verify that it points directly to an image.
            </p>
          )}
        </div>

        <MarkdownEditor value={content} onChange={setContent} disabled={isBusy} />
      </form>
      </div>
    </div>
  );
};

export default PostEditor;

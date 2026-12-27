import MarkdownPreview from './MarkdownPreview';

const MarkdownEditor = ({ value, onChange, disabled = false }) => (
  <div className="md-editor-shell">
    <div className="md-editor-pane">
      <div className="md-pane-header">
        <label htmlFor="post-content">Markdown Content</label>
        <span className="md-pane-hint">Supports # headings, **bold**, links, lists, and ```lang code</span>
      </div>
      <textarea
        id="post-content"
        className="md-textarea"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={'# Write your article in Markdown...\n\n```js\nconsole.log("Hello WriteSpace");\n```'}
        disabled={disabled}
        required
      />
    </div>

    <div className="md-editor-pane md-preview-pane">
      <div className="md-pane-header">
        <span>Live Preview</span>
      </div>
      <div className="md-preview-surface">
        {value.trim() ? (
          <MarkdownPreview content={value} />
        ) : (
          <p className="md-preview-empty">Live Markdown preview will appear here as you type.</p>
        )}
      </div>
    </div>
  </div>
);

export default MarkdownEditor;

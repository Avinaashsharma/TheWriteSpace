import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import ArticlesFeed from '../components/post/ArticlesFeed';
import useAuth from '../hooks/useAuth';

const CAPABILITIES = [
  {
    key: 'markdown',
    tone: 'tone-forest',
    title: 'Markdown & Live Preview',
    description:
      'Compose structured technical posts with headings, lists, links, blockquotes, and instant side-by-side preview.',
    linkLabel: 'Open editor',
    to: '/editor/new',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
      </svg>
    ),
  },
  {
    key: 'code',
    tone: 'tone-teal',
    title: 'Syntax-Highlighted Code',
    description:
      'Share fenced code snippets with clear language labels and readable dark-contrast syntax highlighting.',
    linkLabel: 'Read articles',
    to: '/articles',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
      </svg>
    ),
  },
  {
    key: 'dashboard',
    tone: 'tone-olive',
    title: 'Drafts & Publishing Dashboard',
    description:
      'Keep works in progress private as drafts, edit anytime, confirm deletions safely, and publish when ready.',
    linkLabel: 'Go to dashboard',
    to: '/dashboard',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    key: 'tags',
    tone: 'tone-moss',
    title: 'Topics & Author Profiles',
    description:
      'Tag posts by technology so readers can filter feeds, explore the tags directory, and visit author pages.',
    linkLabel: 'Browse tags',
    to: '/tags',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z" />
        <line x1="7" y1="7" x2="7.01" y2="7" />
      </svg>
    ),
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Write in Markdown',
    detail: 'Draft your tutorial or engineering note with live preview, cover image URL, and topic tags.',
  },
  {
    step: '02',
    title: 'Save privately or publish',
    detail: 'Keep drafts visible only in your Dashboard until you choose to publish to the public feed.',
  },
  {
    step: '03',
    title: 'Reach readers across topics',
    detail: 'Published posts appear newest-first in the feed, search results, tag pages, and your author profile.',
  },
];

const Feed = () => {
  const { isAuthenticated } = useAuth();
  const capabilitiesRef = useRef(null);
  const [capabilitiesVisible, setCapabilitiesVisible] = useState(
    () => typeof IntersectionObserver === 'undefined'
  );
  const ctaPrefix = isAuthenticated ? 'Write a' : 'Start';
  const ctaAnimated = isAuthenticated ? 'Post' : 'Writing';

  useEffect(() => {
    const node = capabilitiesRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setCapabilitiesVisible(entry.isIntersecting);
      },
      { threshold: 0.12 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="landing-page">
      {/* 1. Full-Bleed Editorial Hero */}
      <section className="landing-hero">
        <div className="container landing-hero-grid">
          <div className="landing-hero-copy">
            <span className="hero-badge">Developer-First Publishing</span>
            <h1>
              <span className="hero-word-underline">Write</span> in{' '}
              <span className="hero-mobile-sm">Markdown.</span>{' '}
              <span className="hero-highlight">
                <span className="hero-word-underline is-second">Publish</span>{' '}
                <span className="hero-mobile-sm">for</span>{' '}
                <span className="hero-mobile-xs">developers.</span>
              </span>
            </h1>
            <p className="hero-subtitle">
             The WriteSpace gives engineers a clean home to draft tutorials, embed syntax-highlighted
              code blocks, organize articles by topic, and share technical writing with the world.
            </p>

            <div className="hero-cta-row">
              <Link
                to={isAuthenticated ? '/editor/new' : '/register'}
                className="btn btn-lime btn-lg btn-typewriter"
              >
                <span className="btn-typewriter-wrap">
                  <span>{ctaPrefix}</span>
                  <span className="btn-typewriter-label">
                    <span className="btn-typewriter-ghost" aria-hidden="true">
                      {ctaAnimated}
                    </span>
                    <span className="btn-typewriter-text">{ctaAnimated}</span>
                  </span>
                </span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
              <Link to="/articles" className="btn btn-outline-light btn-lg btn-shine">
                Explore Articles
              </Link>
            </div>
          </div>

          <div className="hero-showcase" aria-hidden="true">
            <div className="showcase-chrome">
              <div className="showcase-dots">
                <span />
                <span />
                <span />
              </div>
              <span className="showcase-file">express-rest-api.md</span>
              <span className="showcase-pill">Live Preview</span>
            </div>

            <div className="showcase-body">
              <p className="showcase-eyebrow">#javascript · #node</p>
              <p className="showcase-title">Building a Clean REST API with Express</p>
              <p className="showcase-line">
                Structure routes, controllers, and middleware so every endpoint stays readable.
              </p>

              <div className="showcase-code">
                <div className="showcase-code-head">JAVASCRIPT</div>
                <pre>
                  <code>
                    <span className="tok-kw">import</span> express <span className="tok-kw">from</span>{' '}
                    <span className="tok-str">&apos;express&apos;</span>;{'\n'}
                    <span className="tok-kw">const</span> app = <span className="tok-fn">express</span>();{'\n\n'}
                    app.<span className="tok-fn">get</span>(
                    <span className="tok-str">&apos;/api/posts&apos;</span>,{' '}
                    <span className="tok-kw">async</span> (req, res) =&gt; {'{\n'}
                    {'  '}res.<span className="tok-fn">json</span>({'{ '}posts: <span className="tok-kw">await</span>{' '}
                    <span className="tok-fn">listPublished</span>(){' }'});{'\n'}
                    {'});'}
                  </code>
                </pre>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Core Platform Capabilities */}
      <section
        ref={capabilitiesRef}
        className={`landing-section capabilities-section${capabilitiesVisible ? ' is-revealed' : ''}`}
      >
        <div className="container">
          <div className="landing-section-head centered">
            <span className="eyebrow">Built for Developers</span>
            <h2 className="section-title">Everything technical writing needs, in one calm space.</h2>
            <p className="section-lead">
              Focused publishing tools without clutter, from your first Markdown draft to your public author profile.
            </p>
          </div>

          <div className="capability-grid">
            <div className="capability-hub" aria-hidden="true">
              <span className="brand-mark capability-hub-mark">W</span>
              <span className="capability-hub-label">The WriteSpace</span>
            </div>
            {CAPABILITIES.map((item, idx) => (
              <article key={item.key} className={`capability-card capability-pos-${idx + 1}`}>
                <div className={`capability-icon ${item.tone}`}>{item.icon}</div>
                <h3 className="capability-title">{item.title}</h3>
                <p className="capability-desc">{item.description}</p>
                <Link to={item.to} className="card-read-link">
                  {item.linkLabel} &rarr;
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Publishing Workflow Split Band */}
      <section className="landing-section landing-band">
        <div className="container workflow-grid">
          <div className="workflow-copy">
            <span className="eyebrow">How It Works</span>
            <h2 className="section-title">From rough notes to a published developer guide.</h2>
            <p className="section-lead">
              Keep your workflow simple with private drafts, predictable URLs, and clean topic organization.
            </p>

            <ol className="workflow-steps">
              {WORKFLOW_STEPS.map((item) => (
                <li key={item.step} className="workflow-step">
                  <span className="workflow-num">{item.step}</span>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div className="split-card-stack">
            <div className="split-card split-card-dark">
              <span className="eyebrow-lime">For Writers</span>
              <h3>Share what you&apos;re building and learning.</h3>
              <p>
                Manage drafts and published articles in your personal dashboard with full edit and delete control.
              </p>
              <Link
                to={isAuthenticated ? '/dashboard' : '/register'}
                className="btn btn-lime btn-sm"
              >
                {isAuthenticated ? 'Open Dashboard' : 'Create Account'} &rarr;
              </Link>
            </div>

            <div className="split-card split-card-light">
              <span className="eyebrow">For Readers</span>
              <h3>Browse tutorials by technology tag.</h3>
              <p>
                Jump straight into JavaScript, React, Node.js, MongoDB, and every active topic published on The WriteSpace.
              </p>
              <Link to="/tags" className="btn btn-secondary btn-sm">
                Explore All Tags &rarr;
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Live Public Developer Feed */}
      <section id="feed" className="landing-section">
        <div className="container">
          <ArticlesFeed limit={8} showToolbar={false} revealOnScroll />
        </div>
      </section>

      {/* 5. Closing CTA Banner */}
      <section className="landing-cta-wrap">
        <div className="container">
          <div className="landing-cta-banner">
            <div>
              <span className="eyebrow-lime">Start Publishing</span>
              <h2>Turn your engineering notes into lasting articles.</h2>
              <p>
                Write in Markdown, preview in real time, and publish directly to your public developer feed.
              </p>
            </div>
            <div className="landing-cta-actions">
              <Link
                to={isAuthenticated ? '/editor/new' : '/register'}
                className="btn btn-lime btn-lg"
              >
                {isAuthenticated ? 'Write a Post' : 'Get Started Free'} &rarr;
              </Link>
              <Link to="/tags" className="btn btn-outline-light btn-lg">
                Browse Topics
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Feed;

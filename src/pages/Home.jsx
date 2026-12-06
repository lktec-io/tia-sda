import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import AnnouncementModal from '../components/AnnouncementModal';
import PublicAnnouncementCard from '../components/PublicAnnouncementCard';
import {
  BookIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  HeartIcon,
  InstagramIcon,
  MusicIcon,
  SearchIcon,
  ShopIcon,
  UsersIcon,
  YouTubeIcon
} from '../components/Icons';
import {
  HERO_SLIDE_INTERVAL_MS,
  album,
  choirChannels,
  heroSlides,
  fellowshipUpdates,
  sabbathGuidelines,
  sabbathSchedule,
  shopifyStoreUrl,
  swahiliLabels,
  tickerItems,
  highlightCards,
  welfarePrograms
} from '../data/siteContent';
import useScrollReveal, { useNearViewport } from '../hooks/useScrollReveal';
import { isAnnouncementLive, isRecentAnnouncement } from '../utils/announcements';
import NewAnnouncementRibbon from '../components/NewAnnouncementRibbon';
import ViewToggle from '../components/ViewToggle';
import useViewMode from '../hooks/useViewMode';
import '../styles/home.css';

const MAX_ANNOUNCEMENTS = 6;
const FEED_RECHECK_MS = 60 * 1000;

const CHANNEL_ICONS = {
  instagram: InstagramIcon,
  youtube: YouTubeIcon
};

// Swahili sub-label rendered in soft italics beneath an English heading.
function Sw({ children, className = '' }) {
  return (
    <span className={`sw-label ${className}`.trim()} lang="sw">
      {children}
    </span>
  );
}

function AnnouncementSkeleton() {
  return (
    <div className="announcement-card is-skeleton" aria-hidden="true">
      <div className="announcement-poster skeleton" />
      <div className="announcement-body">
        <div className="skeleton skeleton-badge" />
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line short" />
      </div>
    </div>
  );
}

/**
 * Shared slideshow clock for the hero background AND the hero text.
 * Every `interval` ms the next slide becomes active.
 * - `starts[i]` counts how often slide i has become active (part of its React key), so
 *   a returning slide remounts and replays its zoom from 0%, while the outgoing slide
 *   keeps its key and finishes its fade-out undisturbed.
 * - `tick` counts transitions; the hero text alternates between two identical keyframe
 *   names on its parity, which restarts the rise animation WITHOUT remounting the
 *   buttons (remounting would steal keyboard focus every few seconds).
 */
function useHeroSlideshow(slides, interval) {
  const [slide, setSlide] = useState(() => ({
    active: 0,
    previous: null,
    tick: 0,
    starts: slides.map((_, i) => (i === 0 ? 1 : 0))
  }));
  const [animated] = useState(
    () => slides.length > 1 && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (!animated) return undefined;

    const timer = setInterval(() => {
      setSlide(({ active, starts, tick }) => {
        const next = (active + 1) % slides.length;
        const nextStarts = [...starts];
        nextStarts[next] = (nextStarts[next] || 0) + 1;
        return { active: next, previous: active % slides.length, tick: tick + 1, starts: nextStarts };
      });
    }, interval);
    return () => clearInterval(timer);
  }, [animated, slides.length, interval]);

  // The list can shrink when a photo fails to load: keep indices inside it.
  const count = Math.max(1, slides.length);
  return {
    slide: {
      ...slide,
      active: slide.active % count,
      previous: slide.previous === null ? null : slide.previous % count
    },
    animated
  };
}

/**
 * Hero slides whose photo actually loads. Each upcoming photo is probed one slide
 * ahead (never the whole set up front); any that fails is dropped, so a missing
 * /assets/tucasaN.jpg never shows as a blank or broken slide.
 */
function useWorkingSlides(slides) {
  const [failed, setFailed] = useState(() => new Set());
  const probed = useRef(new Set());
  const working = useMemo(() => slides.filter((s) => !failed.has(s.image)), [slides, failed]);

  const probe = useCallback((src) => {
    if (!src || probed.current.has(src)) return;
    probed.current.add(src);
    const img = new Image();
    img.onerror = () => setFailed((prev) => new Set(prev).add(src));
    img.src = src;
  }, []);

  return { working, probe };
}

/**
 * Kinetic worship ticker: one continuous, GPU-composited marquee (transform only).
 * The list is rendered twice so the loop is seamless; the copy is hidden from screen
 * readers, and the strip stops moving for visitors who prefer reduced motion.
 */
function WorshipTicker({ items }) {
  const track = (copy) => (
    <ul className="ticker-group" aria-hidden={copy ? 'true' : undefined}>
      {items.map((item) => (
        <li key={item} className="ticker-item">
          <span>{item}</span>
          <span className="ticker-sep" aria-hidden="true">✦</span>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="ticker" aria-label="Campus ministry highlights">
      <div className="ticker-track">
        {track(false)}
        {track(true)}
      </div>
    </section>
  );
}

/**
 * Right-to-left auto-sliding carousel of ministry, choir and pillar cards.
 * Same compositor-only marquee technique as the ticker (cards duplicated once for a
 * seamless loop); pauses on hover/focus; static, scrollable row with reduced motion.
 */
function HighlightCarousel({ cards }) {
  const group = (copy) => (
    <ul className="carousel-group" aria-hidden={copy ? 'true' : undefined}>
      {cards.map((card) => (
        <li key={card.title} className="carousel-card">
          <span className="carousel-kind font-mono">{card.kind}</span>
          <strong>{card.title}</strong>
          <em lang="sw">{card.sw}</em>
          <p>{card.text}</p>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="carousel" aria-label="Ministries, choir and church pillars">
      <div className="carousel-track">
        {group(false)}
        {group(true)}
      </div>
    </section>
  );
}

/**
 * Hero slideshow (sits BELOW the permanent overlay — see .hero-bg in home.css).
 * Slides move right-to-left: the incoming photo enters from the right while the
 * outgoing one exits left (transform-only CSS animations).
 */
function HeroSlideshow({ slides, slide, animated }) {
  return (
    <div className="hero-slides">
      {slides.map((item, index) => {
        let state = '';
        if (index === slide.active) state = animated ? 'is-active' : 'is-static';
        else if (animated && index === slide.previous) state = 'is-leaving';
        // Only the visible, leaving and next photos get a background, so a first visit
        // downloads one image instead of the whole set (the next one preloads quietly).
        const needed =
          index === slide.active || index === slide.previous || index === (slide.active + 1) % slides.length;

        return (
          <div
            // Index (not image) in the key: the same photo may back several phrases.
            key={`${index}:${slide.starts[index]}`}
            className={`hero-slide ${state}`.trim()}
            style={needed ? { backgroundImage: `url('${item.image}')` } : undefined}
          />
        );
      })}
    </div>
  );
}

/**
 * Scripture phrase locked to the background: it reads `slide.active` / `slide.previous`,
 * the SAME index the photos use, so every image change swaps the phrase in the same
 * render. All phrases share one grid cell; the active one transitions up into place
 * (translateY 15px → 0 with a 0.6 s opacity cross-fade) while the previous one lifts away.
 */
function WorshipWords({ slides, slide }) {
  return (
    <div className="worship-words" aria-live="off">
      {slides.map((item, index) => {
        const state = index === slide.active ? 'is-active' : index === slide.previous ? 'is-leaving' : '';
        return (
          <p key={index} className={`worship-word ${state}`.trim()} aria-hidden={index !== slide.active}>
            <span className="worship-word-en">{item.en}</span>
            <span className="worship-word-sw" lang="sw">
              <em>{item.sw}</em>
              {item.ref && <span className="worship-word-ref"> · {item.ref}</span>}
            </span>
          </p>
        );
      })}
    </div>
  );
}

/**
 * Introduction line, cross-faded on the same index as the photo and scripture:
 * every line is stacked in one grid cell; the active line dissolves in and rises
 * (opacity + translateY 15px → 0) while the previous one dissolves away.
 */
function HeroIntro({ slides, slide }) {
  return (
    <div className="hero-intro">
      {slides.map((item, index) => {
        const state = index === slide.active ? 'is-active' : index === slide.previous ? 'is-leaving' : '';
        return (
          <p key={index} className={`hero-lead hero-intro-line ${state}`.trim()} aria-hidden={index !== slide.active}>
            {item.intro}
          </p>
        );
      })}
    </div>
  );
}

export default function Home() {
  // Raw public posts + the device clock they were last evaluated against.
  const [feed, setFeed] = useState({ items: [], now: 0 });
  const [feedStatus, setFeedStatus] = useState('loading'); // loading | ready | error
  const [openAnnouncement, setOpenAnnouncement] = useState(null);
  const closeAnnouncement = useCallback(() => setOpenAnnouncement(null), []);
  const { working: slides, probe } = useWorkingSlides(heroSlides);
  const { slide, animated } = useHeroSlideshow(slides, HERO_SLIDE_INTERVAL_MS);

  // Check the current and the next photo before they are needed.
  useEffect(() => {
    if (!slides.length) return;
    probe(slides[slide.active]?.image);
    probe(slides[(slide.active + 1) % slides.length]?.image);
  }, [slides, slide.active, probe]);
  const [feedView, setFeedView] = useViewMode('home-feed', 'grid');
  const [feedSearch, setFeedSearch] = useState('');

  useEffect(() => {
    let active = true;

    // Public feed: only announcements whose visibleTo array includes 'reader'.
    // Firestore is imported on demand so the hero renders without waiting for the SDK.
    import('../lib/publicFeed')
      .then(({ fetchPublicAnnouncements }) => fetchPublicAnnouncements())
      .then((items) => {
        if (!active) return;
        setFeed({ items, now: Date.now() });
        setFeedStatus('ready');
      })
      .catch((error) => {
        console.error('Failed to load announcements:', error);
        if (active) setFeedStatus('error');
      });

    return () => {
      active = false;
    };
  }, []);

  // Re-check the clock every minute so scheduled posts appear and expired posts
  // disappear on time even if the page stays open.
  useEffect(() => {
    const timer = setInterval(() => setFeed((prev) => ({ ...prev, now: Date.now() })), FEED_RECHECK_MS);
    return () => clearInterval(timer);
  }, []);

  // Only posts live at the device clock (past scheduledAt, before expiresAt);
  // "isNew" flags posts that went out within the last 48 hours.
  const announcements = useMemo(
    () =>
      feed.items
        .filter((item) => isAnnouncementLive(item, feed.now))
        .slice(0, MAX_ANNOUNCEMENTS)
        .map((item) => ({ ...item, isNew: isRecentAnnouncement(item, feed.now) })),
    [feed]
  );

  // Live search over the visible public posts (title, content, category, issuing office).
  const searchTerm = feedSearch.trim().toLowerCase();
  const shownAnnouncements = searchTerm
    ? announcements.filter((item) =>
        [item.title, item.content, item.category, item.issuedBy]
          .filter(Boolean)
          .some((value) => value.toLowerCase().includes(searchTerm))
      )
    : announcements;

  const [videoFailed, setVideoFailed] = useState(false);
  const youtube = choirChannels.find((channel) => channel.platform === 'youtube');
  // The 13 MB choir video only starts downloading when the visitor scrolls near it.
  const videoRef = useRef(null);
  const videoNear = useNearViewport(videoRef, '400px');
  const revealRef = useScrollReveal([feedStatus, feedView, shownAnnouncements.length]);

  return (
    <div className="home" ref={revealRef}>
      <Navbar />

      {/* ================= HERO ================= */}
      <section className="hero">
        <div className="hero-bg" aria-hidden="true">
          {slides.length > 0 && <HeroSlideshow slides={slides} slide={slide} animated={animated} />}
          <span className="hero-overlay" />
        </div>

        <div className="container hero-inner">
          {/* Branding, buttons and pillars stay perfectly still; only the scripture and the
              introduction line cross-fade, locked to the background photo's index. */}
          <div className="hero-copy" data-slide={slide.active}>
            <span className="hero-kicker">
              <span className="hero-kicker-dot" />
              Seventh-day Adventist Student Church
            </span>
            <h1>
              TUCASA <span>TIA Mbeya</span>
            </h1>
            <WorshipWords slides={slides.length ? slides : heroSlides} slide={slide} />
            <HeroIntro slides={slides.length ? slides : heroSlides} slide={slide} />

            <div className="hero-cta">
              <Link to="/register" className="btn btn-gold">
                <span>Join Fellowship</span>
              </Link>
              <Link to="/login" className="btn btn-glass">
                <span>Member Access</span>
              </Link>
            </div>

          </div>

          <aside className="hero-card" aria-label="Sabbath at a glance">
            <div className="hero-card-head">
              <span className="hero-card-icon"><ClockIcon width={18} height={18} /></span>
              <div>
                <strong>Sabbath at a glance</strong>
                <Sw>{swahiliLabels.sabbathGlance}</Sw>
              </div>
            </div>
            <ul className="hero-schedule">
              {sabbathSchedule.map((item) => (
                <li key={item.title}>
                  <span className="hero-schedule-time">{item.time}</span>
                  <span className="hero-schedule-title">
                    {item.title}
                    {item.sw && <Sw>{item.sw}</Sw>}
                  </span>
                </li>
              ))}
            </ul>
            <a href="#ministries" className="hero-card-link">
              Service guidelines
            </a>
          </aside>
        </div>
      </section>

      <WorshipTicker items={tickerItems} />

      {/* ================= ANNOUNCEMENTS ================= */}
      <section className="section announcements-showcase" id="announcements">
        <div className="container">
          <div className="section-head" data-reveal>
            <span className="eyebrow">Latest News</span>
            <h2 className="section-title">Announcements</h2>
            <Sw className="sw-section">{swahiliLabels.announcements}</Sw>
            <p className="section-lead">
              Stay up to date with services, events and programs from the TUCASA TIA Mbeya family.
            </p>
          </div>

          {feedStatus === 'loading' && (
            <div className="announcement-layout is-grid" role="status" aria-label="Loading announcements">
              {Array.from({ length: 3 }, (_, i) => <AnnouncementSkeleton key={i} />)}
            </div>
          )}

          {feedStatus === 'error' && (
            <div className="feed-state">
              <p>We couldn't load announcements right now. Please check your connection and refresh the page.</p>
            </div>
          )}

          {feedStatus === 'ready' && announcements.length === 0 && (
            <div className="feed-state">
              <CalendarIcon width={28} height={28} />
              <p>No public announcements yet. Check back soon for upcoming programs.</p>
            </div>
          )}

          {feedStatus === 'ready' && announcements.some((item) => item.isNew) && <NewAnnouncementRibbon />}

          {feedStatus === 'ready' && announcements.length > 0 && (
            <>
              <div className="list-toolbar feed-toolbar">
                <label className="toolbar-search toolbar-search-dark">
                  <SearchIcon width={17} height={17} />
                  <span className="sr-only">Search announcements</span>
                  <input
                    type="search"
                    value={feedSearch}
                    onChange={(e) => setFeedSearch(e.target.value)}
                    placeholder="Search announcements..."
                  />
                </label>
                <ViewToggle value={feedView} onChange={setFeedView} label="Announcement layout" tone="dark" />
              </div>

              {shownAnnouncements.length === 0 ? (
                <div className="feed-state">
                  <p>No announcements match “{feedSearch.trim()}”.</p>
                </div>
              ) : (
                <div className={`announcement-layout is-${feedView}`}>
                  {shownAnnouncements.map((item, index) => (
                    <div key={item.id} className="reveal-cell" data-reveal style={{ '--reveal-i': index % 6 }}>
                      <PublicAnnouncementCard announcement={item} onOpen={setOpenAnnouncement} />
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {openAnnouncement && <AnnouncementModal announcement={openAnnouncement} onClose={closeAnnouncement} />}

      {/* ================= CHOIR & MINISTRIES (editorial) ================= */}
      <section className="section editorial" id="ministries">
        <div className="container">
          {/* Oversized typographic masthead */}
          <header className="editorial-masthead" data-reveal>
            <span className="editorial-index font-mono">01 / Choir</span>
            <h2 className="editorial-title">
              <span className="editorial-title-outline" aria-hidden="true">{album.title}</span>
              <span className="editorial-title-solid">Serving through song.</span>
            </h2>
            <Sw className="sw-section">{swahiliLabels.ministries}</Sw>
          </header>

          <div className="editorial-album">
            <div className="editorial-frame" ref={videoRef} data-reveal>
              {videoFailed ? (
                <div className="album-video-fallback" role="status">
                  <MusicIcon width={32} height={32} />
                  <p>The “{album.title}” video is unavailable right now.</p>
                  {youtube && (
                    <a href={youtube.url} target="_blank" rel="noopener noreferrer" className="btn btn-gold btn-sm">
                      <YouTubeIcon width={17} height={17} />
                      <span>Watch on YouTube</span>
                    </a>
                  )}
                </div>
              ) : (
                <video
                  src={videoNear ? album.videoSrc : undefined}
                  loop
                  muted
                  playsInline
                  autoPlay
                  preload={videoNear ? 'metadata' : 'none'}
                  aria-label={`${album.artist} — ${album.title} (${album.year})`}
                  onError={() => videoNear && setVideoFailed(true)}
                >
                  Your browser does not support HTML5 video.
                </video>
              )}
            </div>

            <div className="editorial-album-info" data-reveal style={{ '--reveal-i': 1 }}>
              <dl className="editorial-facts">
                <div>
                  <dt>Album</dt>
                  <dd>“{album.title}”</dd>
                </div>
                <div>
                  <dt>Year</dt>
                  <dd className="font-mono">{album.year}</dd>
                </div>
                <div>
                  <dt>Artist</dt>
                  <dd>{album.artist}</dd>
                </div>
              </dl>
              <p className="editorial-lede">
                {album.tagline}. Songs of victory from the TUCASA TIA Mbeya choir — recorded by students, for the glory of
                God.
              </p>
              <div className="album-actions">
                {choirChannels.map((channel) => {
                  const Icon = CHANNEL_ICONS[channel.platform];
                  return (
                    <a
                      key={channel.id}
                      href={channel.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`btn btn-sm ${channel.platform === 'youtube' ? 'btn-gold' : 'btn-outline'}`}
                    >
                      {Icon && <Icon width={17} height={17} />}
                      <span>{channel.platform === 'youtube' ? 'Watch on YouTube' : 'Follow on Instagram'}</span>
                    </a>
                  );
                })}
                {shopifyStoreUrl && (
                  <a href={shopifyStoreUrl} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline">
                    <ShopIcon width={17} height={17} />
                    <span>Buy the Album</span>
                  </a>
                )}
              </div>
            </div>
          </div>

        </div>

        <HighlightCarousel cards={highlightCards} />

        <div className="container">
          {/* Campus ministries: asymmetric grid — one tall feature, two stacked cards */}
          <header className="editorial-masthead editorial-masthead-sm" data-reveal>
            <span className="editorial-index font-mono">02 / Campus Ministries</span>
            <h2 className="editorial-title editorial-title-sm">From the choir loft to the hostel Bible study.</h2>
          </header>

          <div className="editorial-ministries">
            <article className="editorial-card editorial-card-feature" data-reveal>
              <span className="editorial-card-num font-mono">A</span>
              <h3>
                <BookIcon width={20} height={20} /> Sabbath Service Guidelines
              </h3>
              <Sw className="sw-card">{swahiliLabels.sabbathGuidelines}</Sw>
              <ul className="editorial-schedule">
                {sabbathSchedule.map((item) => (
                  <li key={item.title}>
                    <span className="font-mono">{item.time}</span>
                    <strong>
                      {item.title}
                      {item.sw && <Sw>{item.sw}</Sw>}
                    </strong>
                  </li>
                ))}
              </ul>
              <ul className="ministry-list ministry-list-check">
                {sabbathGuidelines.map((rule) => (
                  <li key={rule}><CheckIcon width={16} height={16} /> {rule}</li>
                ))}
              </ul>
            </article>

            <article className="editorial-card" data-reveal style={{ '--reveal-i': 1 }}>
              <span className="editorial-card-num font-mono">B</span>
              <h3>
                <UsersIcon width={20} height={20} /> Student Fellowship
              </h3>
              <Sw className="sw-card">{swahiliLabels.fellowship}</Sw>
              <ul className="ministry-list">
                {fellowshipUpdates.map((item) => (
                  <li key={item.title}>
                    <strong>{item.title}</strong>
                    <span>{item.detail}</span>
                  </li>
                ))}
              </ul>
            </article>

            <article className="editorial-card" data-reveal style={{ '--reveal-i': 2 }}>
              <span className="editorial-card-num font-mono">C</span>
              <h3>
                <HeartIcon width={20} height={20} /> Welfare Programs
              </h3>
              <Sw className="sw-card">{swahiliLabels.welfare}</Sw>
              <ul className="ministry-list">
                {welfarePrograms.map((item) => (
                  <li key={item.title}>
                    <strong>{item.title}</strong>
                    <span>{item.detail}</span>
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </div>
      </section>

      {/* ================= JOIN BAND ================= */}
      <section className="join-band" data-reveal>
        <div className="container join-band-inner">
          <div>
            <h2>Become part of the TUCASA family</h2>
            <Sw className="sw-band">{swahiliLabels.join}</Sw>
            <p>Register as a reader, member or associate and stay connected with everything happening on campus.</p>
          </div>
          <div className="join-band-actions">
            <Link to="/register" className="btn btn-gold">
              Join Fellowship
            </Link>
            <Link to="/login" className="btn btn-glass">Member Access</Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

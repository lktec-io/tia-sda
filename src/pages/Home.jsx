import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import BrandLogo from '../components/BrandLogo';
import AnnouncementModal from '../components/AnnouncementModal';
import PublicAnnouncementCard from '../components/PublicAnnouncementCard';
import {
  ArrowRightIcon,
  BookIcon,
  CalendarIcon,
  CheckIcon,
  ChurchIcon,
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
  churchIdentity,
  heroMotto,
  heroSlides,
  fellowshipUpdates,
  sabbathGuidelines,
  sabbathSchedule,
  shopifyStoreUrl,
  swahiliLabels,
  highlightCards,
  welfarePrograms
} from '../data/siteContent';
import { useAuth } from '../context/AuthContext';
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
 * Shared slideshow clock for the hero photos AND the Bible Verse card.
 * Every `interval` ms the next slide becomes active. `starts[i]` counts how often
 * slide i has become active (part of its React key), so a returning photo remounts
 * and replays its entrance while the outgoing one finishes undisturbed.
 */
function useHeroSlideshow(slides, interval) {
  const [slide, setSlide] = useState(() => ({
    active: 0,
    previous: null,
    starts: slides.map((_, i) => (i === 0 ? 1 : 0))
  }));
  const [animated] = useState(
    () => slides.length > 1 && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (!animated) return undefined;
    const timer = setInterval(() => {
      setSlide(({ active, starts }) => {
        const next = (active + 1) % slides.length;
        const nextStarts = [...starts];
        nextStarts[next] = (nextStarts[next] || 0) + 1;
        return { active: next, previous: active % slides.length, starts: nextStarts };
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
 * photo never shows as a blank or broken slide.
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
 * Full-bleed student photos, sliding right-to-left (transform-only animations).
 * Only the visible, leaving and next photos get a background image, so a first
 * visit downloads one photo instead of the whole set.
 */
function HeroSlideshow({ slides, slide, animated }) {
  return (
    <div className="hero-slides">
      {slides.map((item, index) => {
        let state = '';
        if (index === slide.active) state = animated ? 'is-active' : 'is-static';
        else if (animated && index === slide.previous) state = 'is-leaving';
        const needed =
          index === slide.active || index === slide.previous || index === (slide.active + 1) % slides.length;

        return (
          <div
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
 * The verse on the Bible Verse card, locked to the hero photo's index: all verses
 * share one grid cell (the card keeps the height of the longest one) and the active
 * verse cross-fades in whenever the photo changes.
 */
function VerseStack({ slides, slide }) {
  return (
    <div className="verse-stack">
      {slides.map((item, index) => {
        const state = index === slide.active ? 'is-active' : index === slide.previous ? 'is-leaving' : '';
        return (
          <blockquote key={item.ref} className={`verse ${state}`.trim()} aria-hidden={index !== slide.active}>
            <p className="verse-en">“{item.en}”</p>
            <p className="verse-sw" lang="sw">
              {item.sw}
            </p>
            <cite className="verse-ref font-mono">{item.ref}</cite>
          </blockquote>
        );
      })}
    </div>
  );
}

/**
 * Right-to-left auto-sliding carousel of ministry, choir and pillar cards.
 * Compositor-only marquee (cards duplicated once for a seamless loop); pauses on
 * hover/focus; a static, scrollable row with reduced motion.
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

export default function Home() {
  const { currentUser } = useAuth();
  // Raw public posts + the device clock they were last evaluated against.
  const [feed, setFeed] = useState({ items: [], now: 0 });
  const [feedStatus, setFeedStatus] = useState('loading'); // loading | ready | error
  const [openAnnouncement, setOpenAnnouncement] = useState(null);
  const closeAnnouncement = useCallback(() => setOpenAnnouncement(null), []);
  const { working: slides, probe } = useWorkingSlides(heroSlides);
  const { slide, animated } = useHeroSlideshow(slides, HERO_SLIDE_INTERVAL_MS);
  const verseSlides = slides.length ? slides : heroSlides;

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
    // Public feed: only announcements whose visibleTo includes 'reader'.
    // Firestore is imported on demand so the page renders without waiting for the SDK.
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

  // Only posts live at the device clock; "isNew" = published within 48 hours.
  const announcements = useMemo(
    () =>
      feed.items
        .filter((item) => isAnnouncementLive(item, feed.now))
        .slice(0, MAX_ANNOUNCEMENTS)
        .map((item) => ({ ...item, isNew: isRecentAnnouncement(item, feed.now) })),
    [feed]
  );

  // Live search over the visible posts (title, content, category, issuing office).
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

      {/* ================= BIBLE VERSE • VISION • MISSION ================= */}
      <section className="identity" aria-label="Bible verse, vision and mission">
        <div className="container">
          <div className="identity-grid">
            <article className="identity-card identity-verse">
              <header className="identity-head">
                <span className="identity-icon"><BookIcon width={18} height={18} /></span>
                <span className="identity-label">Bible Verse</span>
                <Sw className="identity-sw">Neno la Leo</Sw>
              </header>
              <VerseStack slides={verseSlides} slide={slide} />
            </article>

            <article className="identity-card">
              <header className="identity-head">
                <span className="identity-icon"><ChurchIcon width={18} height={18} /></span>
                <span className="identity-label">Our Vision</span>
                <Sw className="identity-sw">Maono Yetu</Sw>
              </header>
              <p className="identity-text">{churchIdentity.vision.en}</p>
              <p className="identity-text-sw" lang="sw">{churchIdentity.vision.sw}</p>
            </article>

            <article className="identity-card">
              <header className="identity-head">
                <span className="identity-icon"><HeartIcon width={18} height={18} /></span>
                <span className="identity-label">Our Mission</span>
                <Sw className="identity-sw">Utume Wetu</Sw>
              </header>
              <p className="identity-text">{churchIdentity.mission.en}</p>
              <p className="identity-text-sw" lang="sw">{churchIdentity.mission.sw}</p>
            </article>
          </div>
        </div>
      </section>

      {/* ================= HERO: full-bleed student photos + glass cards ================= */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-bg" aria-hidden="true">
          {slides.length > 0 && <HeroSlideshow slides={slides} slide={slide} animated={animated} />}
          <span className="hero-overlay" />
        </div>

        <div className="container hero-inner">
          <div className="hero-copy">
            <span className="eyebrow hero-eyebrow">TUCASA Public Campus Ministry</span>
            <h1 id="hero-title" className="hero-title">
              {heroMotto.map((beat, i) => (
                <span key={beat} className="hero-beat">
                  {beat}
                  {i < heroMotto.length - 1 && <span className="hero-sep" aria-hidden="true"> •</span>}
                </span>
              ))}
            </h1>
            <p className="hero-sub">
              TUCASA <span>TIA Mbeya</span>
            </p>
            <p className="hero-lead">
              A Seventh-day Adventist student family at the Tanzania Institute of Accountancy, Mbeya — worshipping,
              learning and serving together.
            </p>

            <div className="hero-cta">
              <a href="#ministries" className="btn btn-glass hero-btn">
                <span>About Us</span>
              </a>
              <Link to={currentUser ? '/dashboard' : '/register'} className="btn btn-primary hero-btn">
                <span>Welcome</span>
                <ArrowRightIcon width={18} height={18} />
              </Link>
            </div>

            {slides.length > 1 && (
              <ol className="hero-dots" aria-hidden="true">
                {slides.map((item, index) => (
                  <li key={item.ref} className={index === slide.active ? 'is-active' : ''} />
                ))}
              </ol>
            )}
          </div>

          <div className="hero-aside">
            <div className="glass-card hero-brand-card">
              <BrandLogo className="hero-logo" />
              <div>
                <strong>TUCASA TIA Mbeya</strong>
                <span>Seventh-day Adventist Student Church</span>
              </div>
            </div>

            <aside className="glass-card hero-schedule-card" aria-label="Sabbath at a glance">
              <div className="hero-card-head">
                <span className="hero-card-icon"><ClockIcon width={17} height={17} /></span>
                <div>
                  <strong>Sabbath at a glance</strong>
                  <Sw>{swahiliLabels.sabbathGlance}</Sw>
                </div>
              </div>
              <ul className="hero-schedule">
                {sabbathSchedule.map((item) => (
                  <li key={item.title}>
                    <span className="hero-schedule-time font-mono">{item.time}</span>
                    <span className="hero-schedule-title">{item.title}</span>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </div>
      </section>

      {/* ================= ANNOUNCEMENTS ================= */}
      <section className="section announcements-showcase" id="announcements">
        <div className="container">
          <div className="section-head" data-reveal>
            <span className="eyebrow">Habari Mpya • Latest News</span>
            <h2 className="section-title">Announcements</h2>
            <Sw className="sw-section">{swahiliLabels.announcements}</Sw>
            <p className="section-lead">
              Services, events and programs from the TUCASA TIA Mbeya family.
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
                <label className="toolbar-search">
                  <SearchIcon width={17} height={17} />
                  <span className="sr-only">Search announcements</span>
                  <input
                    id="feed-search"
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

      {/* ================= CHOIR: "Ameshinda" ================= */}
      <section className="section choir" id="choir">
        <div className="container">
          <header className="choir-head" data-reveal>
            <span className="eyebrow">TUCASA TIA Mbeya Choir</span>
            <h2 className="section-title">
              <span className="choir-album">{album.title}</span> — serving through song
            </h2>
            <Sw className="sw-section">{swahiliLabels.ministries}</Sw>
          </header>

          <div className="choir-grid">
            <div className="choir-frame" ref={videoRef} data-reveal>
              {videoFailed ? (
                <div className="album-video-fallback" role="status">
                  <MusicIcon width={32} height={32} />
                  <p>The “{album.title}” video is unavailable right now.</p>
                  {youtube && (
                    <a href={youtube.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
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

            <div className="glass-card choir-info" data-reveal style={{ '--reveal-i': 1 }}>
              <dl className="choir-facts">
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
              <p className="choir-lede">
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
                      className={`btn btn-sm ${channel.platform === 'youtube' ? 'btn-primary' : 'btn-outline'}`}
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
      </section>

      {/* ================= CAMPUS MINISTRIES ================= */}
      <section className="section ministries" id="ministries">
        <div className="container">
          <div className="section-head" data-reveal>
            <span className="eyebrow">About Us • Kuhusu Sisi</span>
            <h2 className="section-title">From the choir loft to the hostel Bible study</h2>
            <p className="section-lead">
              TUCASA (Tanzania Universities and Colleges Adventist Students Association) is the Seventh-day Adventist
              student church at TIA Mbeya.
            </p>
          </div>

          <div className="ministry-grid">
            <article className="glass-card ministry-card ministry-card-feature" data-reveal>
              <h3>
                <BookIcon width={20} height={20} /> Sabbath Service Guidelines
              </h3>
              <Sw className="sw-card">{swahiliLabels.sabbathGuidelines}</Sw>
              <ul className="ministry-schedule">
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
                  <li key={rule}>
                    <CheckIcon width={16} height={16} /> {rule}
                  </li>
                ))}
              </ul>
            </article>

            <article className="glass-card ministry-card" data-reveal style={{ '--reveal-i': 1 }}>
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

            <article className="glass-card ministry-card" data-reveal style={{ '--reveal-i': 2 }}>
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
            <Link to="/register" className="btn btn-light">
              <span>Register</span>
            </Link>
            <Link to="/login" className="btn btn-glass">
              <span>Login</span>
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

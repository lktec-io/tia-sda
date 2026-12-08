import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import AnnouncementModal from '../components/AnnouncementModal';
import PublicAnnouncementCard from '../components/PublicAnnouncementCard';
import {
  ArrowRightIcon,
  BookIcon,
  CalendarIcon,
  CheckIcon,
  ChurchIcon,
  CloseIcon,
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
  fellowshipUpdates,
  galleryPhotos,
  heroSlides,
  highlightCards,
  openBible,
  sabbathGuidelines,
  sabbathSchedule,
  shopifyStoreUrl,
  swahiliLabels,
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
const IDENTITY_INTERVAL_MS = 5000;
const SWIPE_PX = 40;

const CHANNEL_ICONS = {
  instagram: InstagramIcon,
  youtube: YouTubeIcon
};

const prefersReducedMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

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
      <div className="announcement-strip skeleton" />
      <div className="announcement-body">
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line short" />
      </div>
    </div>
  );
}

/**
 * Hero photo clock. Every `interval` ms the next slide becomes active; `starts[i]`
 * (part of the React key) lets a returning photo replay its entrance.
 */
function useHeroSlideshow(slides, interval) {
  const [slide, setSlide] = useState(() => ({
    active: 0,
    previous: null,
    starts: slides.map((_, i) => (i === 0 ? 1 : 0))
  }));
  const [animated] = useState(() => slides.length > 1 && !prefersReducedMotion());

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

/** Hero slides whose photo loads; each upcoming photo is probed one slide ahead. */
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

/** Full-bleed photos; only the visible, leaving and next ones get an image. */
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

/** Right-to-left marquee of ministry, choir and pillar cards (static with reduced motion). */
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

/** Touch-swipe helper: calls onPrev / onNext for a horizontal swipe. */
function useSwipe(onPrev, onNext) {
  const start = useRef(null);
  return {
    onTouchStart: (e) => {
      start.current = e.touches[0].clientX;
    },
    onTouchEnd: (e) => {
      if (start.current === null) return;
      const dx = e.changedTouches[0].clientX - start.current;
      start.current = null;
      if (dx > SWIPE_PX) onPrev();
      else if (dx < -SWIPE_PX) onNext();
    }
  };
}

/**
 * Full-screen photo viewer (portal on <body>): Esc closes, ← / → and swipes move,
 * the page behind is scroll-locked and focus returns to the tapped photo on close.
 */
function Lightbox({ photos, index, onClose, onMove }) {
  const closeRef = useRef(null);
  const item = photos[index];
  const prev = useCallback(() => onMove((index - 1 + photos.length) % photos.length), [index, photos.length, onMove]);
  const next = useCallback(() => onMove((index + 1) % photos.length), [index, photos.length, onMove]);
  const swipe = useSwipe(prev, next);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, prev, next]);

  useEffect(() => {
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  return createPortal(
    <div className="lightbox" role="dialog" aria-modal="true" aria-label="Photo viewer" onClick={onClose}>
      <button ref={closeRef} type="button" className="lightbox-close" onClick={onClose} aria-label="Close photo">
        <CloseIcon width={22} height={22} />
      </button>

      <figure className="lightbox-figure" onClick={(e) => e.stopPropagation()} {...swipe}>
        <img src={item.src} alt={item.en} />
        <figcaption>
          <strong lang="sw">{item.sw}</strong>
          <span>{item.en}</span>
          <small className="font-mono">
            {index + 1} / {photos.length}
          </small>
        </figcaption>
      </figure>

      {photos.length > 1 && (
        <>
          <button
            type="button"
            className="lightbox-nav is-prev"
            onClick={(e) => {
              e.stopPropagation();
              prev();
            }}
            aria-label="Previous photo"
          >
            <ArrowRightIcon width={22} height={22} />
          </button>
          <button
            type="button"
            className="lightbox-nav is-next"
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
            aria-label="Next photo"
          >
            <ArrowRightIcon width={22} height={22} />
          </button>
        </>
      )}
    </div>,
    document.body
  );
}

/** "Matukio & Matembezi • Gallery": 2-column photo grid (3 on tablets+), tap to open. */
function Gallery({ photos }) {
  const [open, setOpen] = useState(null);
  const triggerRefs = useRef([]);
  const close = useCallback(() => {
    setOpen((current) => {
      if (current !== null) window.setTimeout(() => triggerRefs.current[current]?.focus({ preventScroll: true }), 0);
      return null;
    });
  }, []);

  return (
    <section className="section gallery" id="gallery" aria-labelledby="gallery-title">
      <div className="container">
        <div className="section-head" data-reveal>
          <span className="eyebrow">Matukio &amp; Matembezi</span>
          <h2 id="gallery-title" className="section-title">
            Gallery
          </h2>
          <p className="section-lead">Moments from worship, choir and fellowship.</p>
        </div>

        <ul className="gallery-grid">
          {photos.map((photo, index) => (
            <li key={photo.src} data-reveal style={{ '--reveal-i': index % 6 }}>
              <button
                ref={(el) => {
                  triggerRefs.current[index] = el;
                }}
                type="button"
                className="gallery-item"
                onClick={() => setOpen(index)}
                aria-label={`Open photo: ${photo.en}`}
              >
                <img src={photo.src} alt="" loading="lazy" decoding="async" />
                <span className="gallery-caption">
                  <strong lang="sw">{photo.sw}</strong>
                  <span>{photo.en}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {open !== null && <Lightbox photos={photos} index={open} onClose={close} onMove={setOpen} />}
    </section>
  );
}

/** Real open-Bible photo with Zaburi 119:105 (Unsplash fallback if the local file fails). */
function OpenBible() {
  const [src, setSrc] = useState(openBible.image);
  return (
    <section className="bible" aria-labelledby="bible-title">
      <div className="container">
        <figure className="bible-card" data-reveal>
          <div className="bible-photo">
            <img
              src={src}
              alt="An open Bible held in hand"
              loading="lazy"
              decoding="async"
              onError={() => setSrc((current) => (current === openBible.fallback ? current : openBible.fallback))}
            />
          </div>
          <blockquote className="bible-verse">
            <span id="bible-title" className="bible-label">
              <BookIcon width={16} height={16} /> Neno la Mungu • God's Word
            </span>
            <p className="bible-sw" lang="sw">
              “{openBible.sw}”
            </p>
            <p className="bible-en">“{openBible.en}”</p>
            <cite className="bible-ref font-mono">{openBible.ref}</cite>
          </blockquote>
        </figure>
      </div>
    </section>
  );
}

/** Ultra-short Vision & Mission cards, auto-sliding (5 s) with dots and swipe. */
function IdentitySlider() {
  const cards = [
    { key: 'vision', icon: ChurchIcon, label: 'Our Vision', labelSw: 'Maono Yetu', text: churchIdentity.vision },
    { key: 'mission', icon: HeartIcon, label: 'Our Mission', labelSw: 'Utume Wetu', text: churchIdentity.mission }
  ];
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [animated] = useState(() => !prefersReducedMotion());
  const prev = () => setActive((i) => (i - 1 + cards.length) % cards.length);
  const next = () => setActive((i) => (i + 1) % cards.length);
  const swipe = useSwipe(prev, next);

  // Restarts on every change, so a manual tap gets the full interval.
  useEffect(() => {
    if (!animated || paused) return undefined;
    const timer = setTimeout(() => setActive((i) => (i + 1) % cards.length), IDENTITY_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [active, animated, paused, cards.length]);

  return (
    <section className="identity" aria-label="Vision and mission">
      <div className="container">
        <div
          className="identity-viewport"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          {...swipe}
        >
          <div className="identity-track" style={{ transform: `translateX(-${active * 100}%)` }}>
            {cards.map((card, index) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.key}
                  className={`identity-card is-${card.key}`}
                  aria-hidden={index !== active}
                  aria-roledescription="slide"
                >
                  <header className="identity-head">
                    <span className="identity-icon">
                      <Icon width={18} height={18} />
                    </span>
                    <span className="identity-label">{card.label}</span>
                    <Sw className="identity-sw">{card.labelSw}</Sw>
                  </header>
                  <p className="identity-text">{card.text.en}</p>
                  <p className="identity-text-sw" lang="sw">
                    {card.text.sw}
                  </p>
                </article>
              );
            })}
          </div>
        </div>

        <div className="identity-dots" role="tablist" aria-label="Vision or mission">
          {cards.map((card, index) => (
            <button
              key={card.key}
              type="button"
              role="tab"
              aria-selected={index === active}
              aria-label={card.label}
              className={index === active ? 'is-active' : ''}
              onClick={() => setActive(index)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const { currentUser } = useAuth();
  const [feed, setFeed] = useState({ items: [], now: 0 });
  const [feedStatus, setFeedStatus] = useState('loading'); // loading | ready | error
  const [openAnnouncement, setOpenAnnouncement] = useState(null);
  const closeAnnouncement = useCallback(() => setOpenAnnouncement(null), []);
  const { working: slides, probe } = useWorkingSlides(heroSlides);
  const { slide, animated } = useHeroSlideshow(slides, HERO_SLIDE_INTERVAL_MS);

  useEffect(() => {
    if (!slides.length) return;
    probe(slides[slide.active]?.image);
    probe(slides[(slide.active + 1) % slides.length]?.image);
  }, [slides, slide.active, probe]);

  const [feedView, setFeedView] = useViewMode('home-feed', 'grid');
  const [feedSearch, setFeedSearch] = useState('');

  useEffect(() => {
    let active = true;
    // Public feed (visibleTo includes 'reader'); Firestore is loaded on demand.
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

  // Scheduled posts appear and expired posts disappear on time.
  useEffect(() => {
    const timer = setInterval(() => setFeed((prev) => ({ ...prev, now: Date.now() })), FEED_RECHECK_MS);
    return () => clearInterval(timer);
  }, []);

  const announcements = useMemo(
    () =>
      feed.items
        .filter((item) => isAnnouncementLive(item, feed.now))
        .slice(0, MAX_ANNOUNCEMENTS)
        .map((item) => ({ ...item, isNew: isRecentAnnouncement(item, feed.now) })),
    [feed]
  );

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
  // The choir video only downloads when the visitor scrolls near it.
  const videoRef = useRef(null);
  const videoNear = useNearViewport(videoRef, '400px');
  const revealRef = useScrollReveal([feedStatus, feedView, shownAnnouncements.length]);

  return (
    <div className="home" ref={revealRef}>
      <Navbar />

      {/* ================= HERO ================= */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-bg" aria-hidden="true">
          {slides.length > 0 && <HeroSlideshow slides={slides} slide={slide} animated={animated} />}
          <span className="hero-overlay" />
        </div>

        <div className="container hero-inner">
          <h1 id="hero-title" className="hero-title">
            Follow Jesus. Change the World.
          </h1>
          <p className="hero-sub">Seventh-day Adventist student church · TIA Mbeya</p>

          <div className="hero-cta">
            <Link to={currentUser ? '/dashboard' : '/register'} className="btn btn-primary hero-btn">
              <span>{currentUser ? 'Open Workspace' : 'Join Us'}</span>
              <ArrowRightIcon width={17} height={17} />
            </Link>
            <a href="#announcements" className="btn btn-glass hero-btn">
              <span>Announcements</span>
            </a>
          </div>

          {slides.length > 1 && (
            <ol className="hero-dots" aria-hidden="true">
              {slides.map((item, index) => (
                <li key={item.ref} className={index === slide.active ? 'is-active' : ''} />
              ))}
            </ol>
          )}
        </div>
      </section>

      {/* ================= ANNOUNCEMENTS ================= */}
      <section className="section announcements-showcase" id="announcements">
        <div className="container">
          <div className="section-head" data-reveal>
            <span className="eyebrow">Habari Mpya • Latest News</span>
            <h2 className="section-title">Announcements</h2>
            <Sw className="sw-section">{swahiliLabels.announcements}</Sw>
          </div>

          {feedStatus === 'loading' && (
            <div className="announcement-layout is-grid" role="status" aria-label="Loading announcements">
              {Array.from({ length: 3 }, (_, i) => (
                <AnnouncementSkeleton key={i} />
              ))}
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
                <ViewToggle value={feedView} onChange={setFeedView} label="Announcement layout" />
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

      {/* ================= CHOIR: "Ameshinda" (original editorial masthead) ================= */}
      <section className="section choir" id="choir">
        <div className="container">
          <header className="editorial-masthead" data-reveal>
            <span className="editorial-index font-mono">01 / Choir</span>
            <h2 className="editorial-title">
              <span className="editorial-title-outline" aria-hidden="true">
                {album.title}
              </span>
              <span className="editorial-title-solid">Serving through song.</span>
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

            <div className="choir-info" data-reveal style={{ '--reveal-i': 1 }}>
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
                {album.tagline}. Songs of victory from the TUCASA TIA Mbeya choir — recorded by students, for the glory
                of God.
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

      {/* ================= GALLERY ================= */}
      <Gallery photos={galleryPhotos} />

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
            <article className="ministry-card ministry-card-feature" data-reveal>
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

            <article className="ministry-card" data-reveal style={{ '--reveal-i': 1 }}>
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

            <article className="ministry-card" data-reveal style={{ '--reveal-i': 2 }}>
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

      {/* ================= OPEN BIBLE + VISION / MISSION (above the footer) ================= */}
      <OpenBible />
      <IdentitySlider />

      <Footer />
    </div>
  );
}

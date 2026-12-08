import { useState } from 'react';
import { BellIcon, CalendarIcon, ChurchIcon } from './Icons';
import { categorySwahili, latestUpdateLabel } from '../data/siteContent';
import { cloudinaryBanner } from '../lib/cloudinary';
import { formatDate, formatLongDate, toDate } from '../utils/format';
import { effectiveDate, issuerOf } from '../utils/announcements';
import '../styles/announcement-card.css';

const EXCERPT_LENGTH = 160;

const truncate = (text = '', length = EXCERPT_LENGTH) =>
  text.length > length ? `${text.slice(0, length).trimEnd()}…` : text;

// Framed 16:9 poster, or a calm green placeholder with the church icon.
function PosterCanvas({ imageUrl, category }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const showImage = imageUrl && failedUrl !== imageUrl;

  return (
    <div className="announcement-frame">
      <div className={`announcement-poster ${showImage ? 'has-image' : ''}`}>
        {showImage ? (
          <img
            src={imageUrl.startsWith('blob:') ? imageUrl : cloudinaryBanner(imageUrl, 800)}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailedUrl(imageUrl)}
          />
        ) : (
          <span className="announcement-poster-fallback" aria-hidden="true">
            <span className="poster-icon">
              <ChurchIcon width={30} height={30} />
            </span>
            <span className="poster-category">{category}</span>
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Church announcement card: "TANGAZO • ANNOUNCEMENT" header strip with a crimson
 * alert pill (bell icon) and a Space Mono date stamp, a framed poster, then the post itself.
 * Used on the homepage (clickable via `onOpen`) and as the publisher's live preview.
 */
export default function PublicAnnouncementCard({ announcement, onOpen }) {
  const content = announcement.content || '';
  const publishedDate = effectiveDate(announcement);
  const eventDate = toDate(announcement.eventDate);
  const category = announcement.category || 'General';
  const clickable = typeof onOpen === 'function';
  const title = announcement.title || 'Untitled announcement';

  return (
    <article
      className={['announcement-card', 'public-announcement-card', announcement.isNew ? 'is-new' : '', clickable ? 'is-clickable' : '']
        .filter(Boolean)
        .join(' ')}
    >
      <header className="announcement-strip">
        <span className="announcement-strip-label alert-pill">
          <BellIcon width={13} height={13} aria-hidden="true" />
          <span>
            <span lang="sw">TANGAZO</span> • ANNOUNCEMENT
          </span>
        </span>
        <time
          className="announcement-stamp font-mono"
          dateTime={publishedDate ? publishedDate.toISOString() : undefined}
        >
          {formatDate(publishedDate)}
        </time>
      </header>

      <PosterCanvas imageUrl={announcement.imageUrl} category={category} />

      <div className="announcement-body">
        <div className="announcement-top">
          <span className="announcement-badge">
            {category}
            {categorySwahili[category] && <em lang="sw"> · {categorySwahili[category]}</em>}
          </span>
          {announcement.isNew && (
            <span className="new-chip">
              <span className="pulse-dot" aria-hidden="true" />
              {latestUpdateLabel}
            </span>
          )}
        </div>

        <h3>
          {clickable ? (
            <button type="button" className="announcement-open" onClick={() => onOpen(announcement)} aria-haspopup="dialog">
              {title}
            </button>
          ) : (
            title
          )}
        </h3>

        <p>{truncate(content)}</p>

        {eventDate && (
          <dl className="announcement-dates">
            <div className="is-event">
              <dt>
                <CalendarIcon width={13} height={13} />
                <span lang="sw">Tarehe ya Tukio:</span>
              </dt>
              <dd>
                <time dateTime={eventDate.toISOString()}>{formatLongDate(eventDate)}</time>
              </dd>
            </div>
          </dl>
        )}

        <footer className="announcement-foot">
          <span className="announcement-issuer">{issuerOf(announcement)}</span>
          {clickable && (
            <span className="announcement-more" aria-hidden="true">
              Read more →
            </span>
          )}
        </footer>
      </div>
    </article>
  );
}

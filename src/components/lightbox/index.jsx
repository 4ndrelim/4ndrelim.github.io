import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// The photo viewer on post pages. Clicking a photo opens it large, over the page.
// The arrows, the ← → keys or a swipe (on phones) go through the post's photos,
// and Esc, × or a click anywhere else closes it. Photos inside a closed dropdown are skipped.
// It shows a bigger copy of the photo, picked from the sizes made when the site was built
// (by gatsby-remark-images), so the bigger copy is only downloaded when a photo is opened.
// Without JavaScript, clicking a photo still opens the full photo in a new tab.

// The link gatsby-remark-images puts around every photo (to the full-size file)
const PHOTO_LINK = 'a.gatsby-resp-image-link';

// Room around the photo, in px. On phones the photo goes from edge to edge and the arrows
// sit below it. (Same numbers as the padding in `classes.overlay`.)
const room = (viewportWidth) =>
  viewportWidth < 640
    ? { top: 56, side: 0, bottom: 72 }
    : { top: 56, side: 88, bottom: 56 };
const CAPTION_GAP = 12;
// Captions are at most 36rem wide, and keep at least 16px from the screen's edges
const captionWidthFor = (viewportWidth) =>
  Math.min(576, viewportWidth - 2 * Math.max(16, room(viewportWidth).side));

const classes = {
  overlay:
    'fixed inset-0 z-[60] flex items-center justify-center bg-page px-0 pt-14 pb-[72px] sm:px-[88px] sm:pb-14 animate-fade-in transition-opacity duration-150 motion-reduce:animate-none motion-reduce:transition-none',
  closing: 'opacity-0',
  count: 'absolute left-5 top-5 text-[0.7rem] uppercase tracking-[0.12em] text-muted',
  button:
    'absolute flex h-11 w-11 items-center justify-center rounded-full text-secondary transition-colors hover:text-accent focus:outline-none focus-visible:ring-1 focus-visible:ring-accent disabled:invisible',
  close: 'right-2 top-2 sm:right-3 sm:top-3',
  previous: 'bottom-3 left-3 sm:bottom-auto sm:left-5 sm:top-1/2 sm:-translate-y-1/2',
  next: 'bottom-3 right-3 sm:bottom-auto sm:right-5 sm:top-1/2 sm:-translate-y-1/2',
  figure: 'flex flex-col items-center',
  frame: 'relative block bg-cover bg-center',
  fill: 'absolute inset-0 h-full w-full',
  caption:
    'text-center text-[15px] italic leading-normal text-[var(--color-caption)] [&_a]:text-accent [&_a]:underline',
  hidden: 'sr-only',
};

const Icon = ({ path }) => (
  <svg
    viewBox="0 0 24 24"
    width="22"
    height="22"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={path} />
  </svg>
);

const CROSS = 'M6 6l12 12M18 6L6 18';
const LEFT = 'M15 5l-7 7 7 7';
const RIGHT = 'M9 5l7 7-7 7';

// Everything the viewer needs to know about a photo in the post
const readPhoto = (figure) => {
  const image = figure.querySelector('img');
  const sources = [...figure.querySelectorAll('source')];
  const webp = sources.find((source) => source.type === 'image/webp')?.srcset || '';
  const srcset =
    sources.find((source) => source.type !== 'image/webp')?.srcset || image.srcset || '';
  const widths = (srcset || webp)
    .split(',')
    .map((candidate) => parseInt(candidate.trim().split(/\s+/)[1], 10))
    .filter(Boolean);
  return {
    src: image.getAttribute('src'),
    srcset,
    webp,
    // The biggest copy there is (as wide as the original). A photo is never shown wider.
    width: widths.length ? Math.max(...widths) : image.naturalWidth || 1200,
    // Width / height, set on the figure by plugins/gatsby-remark-photos
    ratio:
      parseFloat(figure.style.getPropertyValue('--ratio')) ||
      image.naturalWidth / image.naturalHeight ||
      1.5,
    alt: image.alt,
    caption: figure.querySelector('figcaption')?.innerHTML || '',
    // Shown at once while the bigger copy loads: the photo as already seen in the post,
    // or else the blurry placeholder made when the site was built
    preview: image.complete && image.naturalWidth ? image.currentSrc : '',
    blur: figure.querySelector('.gatsby-resp-image-background-image')?.style.backgroundImage || '',
  };
};

// The biggest size a photo fits at, keeping its shape
const fit = (photo, viewport, captionHeight) => {
  const { top, side, bottom } = room(viewport.width);
  const maxWidth = Math.min(viewport.width - 2 * side, photo.width);
  const maxHeight =
    viewport.height - top - bottom - (captionHeight ? captionHeight + CAPTION_GAP : 0);
  const width = Math.max(40, Math.min(maxWidth, maxHeight * photo.ratio));
  return { width: Math.round(width), height: Math.round(width / photo.ratio) };
};

// The browser picks which copy of the photo to download from `sizes` (the width it's shown at)
const Picture = ({ photo, size, className, onLoad, alt = '' }) => (
  <picture>
    {photo.webp && <source type="image/webp" srcSet={photo.webp} sizes={`${size.width}px`} />}
    <img
      className={className}
      src={photo.src}
      srcSet={photo.srcset || undefined}
      sizes={`${size.width}px`}
      alt={alt}
      onLoad={onLoad}
    />
  </picture>
);

// One photo. Each photo gets a new one, so the last photo never lingers while the next loads.
const Photo = ({ photo, size }) => {
  const [loaded, setLoaded] = useState(false);
  return (
    <span
      className={classes.frame}
      style={{
        width: size.width,
        height: size.height,
        backgroundImage: loaded ? 'none' : photo.blur,
      }}
    >
      {photo.preview && !loaded && (
        <img className={classes.fill} src={photo.preview} alt="" aria-hidden="true" />
      )}
      <Picture
        photo={photo}
        size={size}
        alt={photo.alt}
        className={`${classes.fill} ${loaded ? '' : 'opacity-0'}`}
        onLoad={() => setLoaded(true)}
      />
    </span>
  );
};

// useLayoutEffect, except while the page is built (where it isn't needed)
const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const Lightbox = ({ contentRef }) => {
  const [photos, setPhotos] = useState([]);
  const [index, setIndex] = useState(-1); // -1: closed
  const [closing, setClosing] = useState(false);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [captionHeight, setCaptionHeight] = useState(0);

  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const captionRef = useRef(null);
  const openerRef = useRef(null); // the photo that was clicked, focused again on close
  const touchRef = useRef(null);
  const swipedAt = useRef(0);
  const actions = useRef({}); // for the key and touch handlers below

  const isOpen = index >= 0;
  const photo = photos[index];

  const go = (step) =>
    setIndex((current) => Math.min(photos.length - 1, Math.max(0, current + step)));
  const close = () => setClosing(true);
  actions.current = { go, close };

  // Opens the viewer when a photo in the post is clicked
  useEffect(() => {
    const content = contentRef.current;
    if (!content) return undefined;
    const onClick = (event) => {
      const link = event.target.closest(PHOTO_LINK);
      const figure = link?.closest('figure.photo');
      // ⌘/Ctrl/Shift-click and middle-click still open the photo in a new tab. Write mode's
      // preview handles clicks itself (and marks them with preventDefault) before this runs.
      if (!figure || !content.contains(figure) || event.defaultPrevented) return;
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      const figures = [...content.querySelectorAll('figure.photo')].filter(
        (each) => each.querySelector(PHOTO_LINK) && !each.closest('details:not([open])')
      );
      openerRef.current = link;
      setViewport({ width: window.innerWidth, height: window.innerHeight });
      setPhotos(figures.map(readPhoto));
      setIndex(Math.max(0, figures.indexOf(figure)));
      setClosing(false);
    };
    content.addEventListener('click', onClick);
    return () => content.removeEventListener('click', onClick);
  }, [contentRef]);

  // Closing fades the viewer out first
  useEffect(() => {
    if (!closing) return undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => {
      setIndex(-1);
      setClosing(false);
    }, reduced ? 0 : 150);
    return () => clearTimeout(timer);
  }, [closing]);

  // While it's open: the page behind doesn't scroll, keys work, and Tab stays in the viewer
  useEffect(() => {
    if (!isOpen) return undefined;
    const html = document.documentElement;
    const { body } = document;
    const scrollbar = window.innerWidth - html.clientWidth;
    const before = { overflow: html.style.overflow, paddingRight: body.style.paddingRight };
    html.style.overflow = 'hidden';
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
    closeRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event) => {
      if (event.key === 'Escape') actions.current.close();
      else if (event.key === 'ArrowLeft') actions.current.go(-1);
      else if (event.key === 'ArrowRight') actions.current.go(1);
      else if (event.key === 'Tab') {
        const focusable = [...dialogRef.current.querySelectorAll('button:not([disabled]), a[href]')];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const inside = dialogRef.current.contains(document.activeElement);
        if (!inside || (event.shiftKey && document.activeElement === first)) last.focus();
        else if (!event.shiftKey && document.activeElement === last) first.focus();
        else return;
      } else return;
      event.preventDefault();
    };
    const onResize = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      html.style.overflow = before.overflow;
      body.style.paddingRight = before.paddingRight;
      openerRef.current?.focus({ preventScroll: true });
    };
  }, [isOpen]);

  // The caption's height, so the photo can take up the rest of the screen
  useBrowserLayoutEffect(() => {
    if (isOpen) setCaptionHeight(captionRef.current ? captionRef.current.offsetHeight : 0);
  }, [isOpen, index, viewport.width]);

  if (!isOpen || !photo) return null;

  const size = fit(photo, viewport, captionHeight);
  const captionWidth = captionWidthFor(viewport.width);
  const neighbours = [index - 1, index + 1].filter((at) => photos[at]);
  const many = photos.length > 1;

  const onTouchStart = (event) => {
    const touch = event.touches[0];
    touchRef.current = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
  };

  // Swipe left or right for the next or previous photo, down to close.
  // Not while zoomed in with two fingers, when a swipe moves around the photo instead.
  const onTouchEnd = (event) => {
    const start = touchRef.current;
    touchRef.current = null;
    if (!start || (window.visualViewport && window.visualViewport.scale > 1.01)) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      swipedAt.current = Date.now();
      go(dx < 0 ? 1 : -1);
    } else if (dy > 90 && dy > Math.abs(dx) * 1.5) {
      swipedAt.current = Date.now();
      close();
    }
  };

  // A click anywhere but the buttons and links closes it (not right after a swipe,
  // or while selecting the caption's text)
  const onClick = (event) => {
    if (event.target.closest('button, a') || Date.now() - swipedAt.current < 500) return;
    if (String(window.getSelection?.() || '')) return;
    close();
  };

  return createPortal(
    // The keys (Esc, ← →) are handled on the whole page above, so no key handler here
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Photos"
      className={`${classes.overlay} ${closing ? classes.closing : ''}`}
      onClick={onClick}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {many && (
        <p className={classes.count} aria-hidden="true">
          {index + 1} / {photos.length}
        </p>
      )}
      <p className={classes.hidden} aria-live="polite">
        {many ? `Photo ${index + 1} of ${photos.length}` : 'Photo'}
        {photo.alt ? `: ${photo.alt}` : ''}
      </p>
      <button
        ref={closeRef}
        type="button"
        className={`${classes.button} ${classes.close}`}
        aria-label="Close"
        onClick={close}
      >
        <Icon path={CROSS} />
      </button>

      <figure className={classes.figure}>
        <Photo key={index} photo={photo} size={size} />
        {photo.caption && (
          <figcaption
            ref={captionRef}
            className={classes.caption}
            style={{ marginTop: CAPTION_GAP, width: captionWidth }}
            dangerouslySetInnerHTML={{ __html: photo.caption }}
          />
        )}
      </figure>

      {many && (
        <>
          <button
            type="button"
            className={`${classes.button} ${classes.previous}`}
            aria-label="Previous photo"
            disabled={index === 0}
            onClick={() => go(-1)}
          >
            <Icon path={LEFT} />
          </button>
          <button
            type="button"
            className={`${classes.button} ${classes.next}`}
            aria-label="Next photo"
            disabled={index === photos.length - 1}
            onClick={() => go(1)}
          >
            <Icon path={RIGHT} />
          </button>
        </>
      )}

      {/* The photos either side load in the background, so flipping through is instant */}
      <div hidden>
        {neighbours.map((at) => (
          <Picture
            key={at}
            photo={photos[at]}
            size={fit(photos[at], viewport, photos[at].caption ? captionHeight : 0)}
          />
        ))}
      </div>
    </div>,
    document.body
  );
};

export default Lightbox;

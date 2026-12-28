var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Saltline, Photo Gesture Viewer: a weekend of photos, and a dark room to look at
 * them one at a time.
 *
 * Frame: the album (title, favorites filter, photos by day edge to edge) | the
 * viewer over it (close, favorite, details | the photo | caption and filmstrip) |
 * a sheet with the photo’s details.
 *
 * A tapped photo grows out of its place in the album and shrinks back into the
 * place of whichever photo you end on. In the viewer: swipe to turn, pinch or
 * double tap to zoom, drag to look around, pull down to close, tap to hide the
 * controls. Each has a button or a key that does the same.
 *
 * Responsive contract: one 430px column at every width, full height. The viewer
 * fills the column, not the desktop. With a mouse, arrows appear at the sides.
 *
 * Color policy: the album uses tokens and one sea blue. The viewer is a dark
 * media surface in both schemes. Hearts on photos carry their own shadow.
 *
 * Fixture policy: twelve photographs from public/images, set on July 3 to 5, 2026.
 */

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {Icon} from '@astryxdesign/core/Icon';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  CameraIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  HeartIcon,
  InfoIcon,
  MapPinIcon,
  XIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from 'lucide-react';

// ============= PHOTOS =============

/** The photos live with the site, so the path follows wherever it is served from. */
function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

interface Photo {
  id: number;
  caption: string;
  day: 'Friday' | 'Saturday' | 'Sunday';
  time: string;
  place: string;
  lens: string;
  width: number;
  height: number;
  /** Columns out of six, and height in the album. */
  span: number;
  tall: number;
  rows?: number;
  /** File under public/images, and the part a cropped tile keeps in view. */
  src: string;
  focus?: string;
}

const PHOTOS: Photo[] = [
  {
    id: 1,
    caption: 'Dinner on the road',
    day: 'Friday',
    time: '6:12 PM',
    place: 'Highway 1, Jenner',
    lens: '24 mm',
    width: 1280,
    height: 720,
    span: 6,
    tall: 220,
    src: 'smb/smb-food-truck-catering.webp',
    focus: '50% 60%',
  },
  {
    id: 2,
    caption: 'First look at the water',
    day: 'Friday',
    time: '8:21 PM',
    place: 'Walk-On Beach',
    lens: '35 mm',
    width: 1280,
    height: 720,
    span: 3,
    tall: 200,
    src: 'catalog/scene-ocean-surf.webp',
    focus: '84% 50%',
  },
  {
    id: 3,
    caption: 'Lights on',
    day: 'Friday',
    time: '9:04 PM',
    place: 'The cabin',
    lens: '35 mm',
    width: 1280,
    height: 720,
    span: 3,
    tall: 200,
    src: 'catalog/life-cabin-retreat.webp',
    focus: '76% 50%',
  },
  {
    id: 4,
    caption: 'Nobody else here at seven',
    day: 'Saturday',
    time: '7:02 AM',
    place: 'Russian Gulch',
    lens: '35 mm',
    width: 1024,
    height: 768,
    span: 3,
    tall: 256,
    rows: 2,
    src: 'catalog/scene-waterfall-hike.webp',
    focus: '54% 50%',
  },
  {
    id: 5,
    caption: 'Following it down',
    day: 'Saturday',
    time: '7:40 AM',
    place: 'Russian Gulch',
    lens: '24 mm',
    width: 1280,
    height: 720,
    span: 3,
    tall: 126,
    src: 'catalog/media-river-forest.webp',
    focus: '30% 50%',
  },
  {
    id: 6,
    caption: 'Theo made these',
    day: 'Saturday',
    time: '9:15 AM',
    place: 'The cabin',
    lens: 'Close-up',
    width: 1024,
    height: 768,
    span: 3,
    tall: 126,
    src: 'catalog/scene-pancakes-morning.webp',
    focus: '50% 40%',
  },
  {
    id: 7,
    caption: 'Lunch',
    day: 'Saturday',
    time: '1:20 PM',
    place: 'The porch',
    lens: '35 mm',
    width: 1024,
    height: 768,
    span: 2,
    tall: 130,
    src: 'catalog/shop-healthy-bowl.webp',
    focus: '50% 50%',
  },
  {
    id: 8,
    caption: 'He wanted lunch too',
    day: 'Saturday',
    time: '1:32 PM',
    place: 'The meadow',
    lens: '85 mm',
    width: 1024,
    height: 768,
    span: 2,
    tall: 130,
    src: 'catalog/scene-golden-puppy.webp',
    focus: '52% 50%',
  },
  {
    id: 9,
    caption: 'The long way back',
    day: 'Saturday',
    time: '7:48 PM',
    place: 'Shell Beach',
    lens: '50 mm',
    width: 1024,
    height: 768,
    span: 2,
    tall: 130,
    src: 'catalog/smb-portrait-couple.webp',
    focus: '53% 60%',
  },
  {
    id: 10,
    caption: 'Stayed up for this',
    day: 'Saturday',
    time: '11:26 PM',
    place: 'Lake Sonoma',
    lens: '14 mm',
    width: 1280,
    height: 720,
    span: 6,
    tall: 220,
    src: 'catalog/shop-night-sky.webp',
    focus: '50% 30%',
  },
  {
    id: 11,
    caption: 'From the farm stand',
    day: 'Sunday',
    time: '9:10 AM',
    place: 'Highway 1, Gualala',
    lens: '50 mm',
    width: 1024,
    height: 768,
    span: 3,
    tall: 200,
    src: 'catalog/smb-plants-bouquet.webp',
    focus: '46% 50%',
  },
  {
    id: 12,
    caption: 'Noor turns thirty',
    day: 'Sunday',
    time: '3:35 PM',
    place: 'The cabin',
    lens: '50 mm',
    width: 960,
    height: 960,
    span: 3,
    tall: 200,
    src: 'smb/smb-omnichannel-cake.webp',
    focus: '50% 50%',
  },
];

const DAYS = [
  {name: 'Friday', date: 'July 3'},
  {name: 'Saturday', date: 'July 4'},
  {name: 'Sunday', date: 'July 5'},
] as const;

/** Fills its box, cropping what doesn’t fit. At its own shape nothing is cropped. */
function Picture({shot}: {shot: Photo}) {
  return (
    <img
      src={photo(shot.src)}
      alt=""
      draggable={false}
      {...stylex.props(s.picture)}
      style={{objectPosition: shot.focus}}
    />
  );
}

// ============= VIEWER =============

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const TOP = 64;
const FOOT = 150;
const GAP = 18;

/** Where a photo rests between the controls. */
function restingBox(photo: Photo, width: number, height: number): Box {
  const room = height - TOP - FOOT;
  const scale = Math.min(width / photo.width, room / photo.height);
  const w = photo.width * scale;
  const h = photo.height * scale;
  return {x: (width - w) / 2, y: TOP + (room - h) / 2, width: w, height: h};
}

interface View {
  zoom: number;
  x: number;
  y: number;
}

const REST: View = {zoom: 1, x: 0, y: 0};

function Viewer({
  photos,
  index,
  from,
  liked,
  captions,
  isReduced,
  onIndex,
  onLike,
  onInfo,
  tileBox,
  onClosed,
}: {
  photos: Photo[];
  index: number;
  from: Box;
  liked: number[];
  captions: Record<number, string>;
  isReduced: boolean;
  onIndex: (index: number) => void;
  onLike: (id: number) => void;
  onInfo: () => void;
  /** Where the photo sits in the album right now. */
  tileBox: (id: number) => Box | null;
  onClosed: () => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const flyer = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{width: number; height: number} | null>(null);
  const [phase, setPhase] = useState<'opening' | 'open' | 'closing'>('opening');
  const [view, setView] = useState(REST);
  const [turn, setTurn] = useState(0);
  const [pull, setPull] = useState({x: 0, y: 0});
  const [isDragging, setIsDragging] = useState(false);
  const [isBare, setIsBare] = useState(false);

  const photo = photos[index];
  const box = size ? restingBox(photo, size.width, size.height) : null;

  const pointers = useRef(new Map<number, {x: number; y: number}>());
  const gesture = useRef<{
    kind: 'wait' | 'turn' | 'pull' | 'pan' | 'pinch';
    x: number;
    y: number;
    at: number;
    view: View;
    spread: number;
  } | null>(null);
  const lastTap = useRef({at: 0, x: 0, y: 0});
  const tapTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useLayoutEffect(() => {
    const el = stage.current!;
    const measure = () => setSize({width: el.clientWidth, height: el.clientHeight});
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fly = (start: Box, end: Box, done: () => void) => {
    const el = flyer.current;
    const frame = (at: Box) => ({
      left: \`\${at.x}px\`,
      top: \`\${at.y}px\`,
      width: \`\${at.width}px\`,
      height: \`\${at.height}px\`,
    });
    if (!el || isReduced) {
      done();
      return;
    }
    const motion = el.animate([frame(start), frame(end)], {
      duration: 320,
      easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
      fill: 'both',
    });
    motion.onfinish = done;
  };

  // Grow out of the album once the stage has been measured.
  const hasOpened = useRef(false);
  useLayoutEffect(() => {
    if (!box || hasOpened.current) return;
    hasOpened.current = true;
    fly(from, box, () => setPhase('open'));
    closeButton.current?.focus({preventScroll: true});
  });

  useEffect(() => () => clearTimeout(tapTimer.current), []);

  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    el.scrollTo({
      left: index * 46 - el.clientWidth / 2 + 24,
      behavior: isReduced ? 'auto' : 'smooth',
    });
  }, [index, isReduced]);

  const close = () => {
    if (!box || phase !== 'open') return;
    const shrink = 1 - Math.min(0.4, Math.abs(pull.y) / 900);
    const now: Box = {
      width: box.width * view.zoom * shrink,
      height: box.height * view.zoom * shrink,
      x: 0,
      y: 0,
    };
    now.x = box.x + box.width / 2 + view.x + pull.x - now.width / 2;
    now.y = box.y + box.height / 2 + view.y + pull.y - now.height / 2;
    const home = tileBox(photo.id);
    setPhase('closing');
    if (!home) {
      onClosed();
      return;
    }
    requestAnimationFrame(() => fly(now, home, onClosed));
  };

  /** Keeps a zoomed photo from being dragged off its own edges. */
  const bound = (next: View): View => {
    if (!box || !size) return next;
    const zoom = Math.min(4, Math.max(1, next.zoom));
    const roomX = Math.max(0, (box.width * zoom - size.width) / 2);
    const roomY = Math.max(0, (box.height * zoom - size.height) / 2);
    return {
      zoom,
      x: Math.min(roomX, Math.max(-roomX, next.x)),
      y: Math.min(roomY, Math.max(-roomY, next.y)),
    };
  };

  const zoomAt = (zoom: number, clientX?: number, clientY?: number) => {
    if (!box) return;
    if (zoom <= 1) {
      setView(REST);
      return;
    }
    const rect = stage.current!.getBoundingClientRect();
    const px = clientX === undefined ? 0 : clientX - rect.left - (box.x + box.width / 2);
    const py = clientY === undefined ? 0 : clientY - rect.top - (box.y + box.height / 2);
    setView(now => {
      const by = zoom / now.zoom;
      return bound({zoom, x: px - (px - now.x) * by, y: py - (py - now.y) * by});
    });
  };

  const go = (to: number) => {
    if (to < 0 || to >= photos.length) return;
    setView(REST);
    onIndex(to);
  };

  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    if (phase !== 'open') return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, {x: event.clientX, y: event.clientY});
    const [a, b] = [...pointers.current.values()];
    gesture.current = {
      kind: b ? 'pinch' : view.zoom > 1 ? 'pan' : 'wait',
      x: b ? (a.x + b.x) / 2 : event.clientX,
      y: b ? (a.y + b.y) / 2 : event.clientY,
      at: event.timeStamp,
      view,
      spread: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0,
    };
    setIsDragging(true);
  };

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const now = gesture.current;
    if (!now || !pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, {x: event.clientX, y: event.clientY});
    const [a, b] = [...pointers.current.values()];
    if (now.kind === 'pinch' && b && box) {
      const zoom = Math.min(
        4.5,
        Math.max(0.8, (now.view.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / now.spread),
      );
      const rect = stage.current!.getBoundingClientRect();
      const px = now.x - rect.left - (box.x + box.width / 2);
      const py = now.y - rect.top - (box.y + box.height / 2);
      const by = zoom / now.view.zoom;
      setView({
        zoom,
        x: px - (px - now.view.x) * by + (a.x + b.x) / 2 - now.x,
        y: py - (py - now.view.y) * by + (a.y + b.y) / 2 - now.y,
      });
      return;
    }
    const dx = event.clientX - now.x;
    const dy = event.clientY - now.y;
    if (now.kind === 'wait') {
      if (Math.hypot(dx, dy) < 8) return;
      now.kind = Math.abs(dx) > Math.abs(dy) ? 'turn' : 'pull';
    }
    if (now.kind === 'turn') {
      const isEdge = (index === 0 && dx > 0) || (index === photos.length - 1 && dx < 0);
      setTurn(isEdge ? dx * 0.3 : dx);
    } else if (now.kind === 'pull') setPull({x: dx, y: dy});
    else if (now.kind === 'pan') {
      const free = {...now.view, x: now.view.x + dx, y: now.view.y + dy};
      const kept = bound(free);
      // Past the edge it follows at a third of the speed, then springs back.
      setView({
        ...kept,
        x: kept.x + (free.x - kept.x) * 0.3,
        y: kept.y + (free.y - kept.y) * 0.3,
      });
    }
  };

  const onUp = (event: PointerEvent<HTMLDivElement>) => {
    const now = gesture.current;
    if (!now || !pointers.current.delete(event.pointerId)) return;
    if (pointers.current.size > 0) {
      const [rest] = [...pointers.current.values()];
      gesture.current = {...now, kind: 'pan', x: rest.x, y: rest.y, view};
      return;
    }
    gesture.current = null;
    setIsDragging(false);
    const dx = event.clientX - now.x;
    const dy = event.clientY - now.y;
    const time = Math.max(1, event.timeStamp - now.at);
    if (now.kind === 'turn') {
      const isFlick = Math.abs(dx) / time > 0.45 && Math.abs(dx) > 24;
      if (isFlick || Math.abs(dx) > (size?.width ?? 390) * 0.35) go(index + (dx < 0 ? 1 : -1));
      setTurn(0);
      return;
    }
    if (now.kind === 'pull') {
      if (Math.abs(dy) > 110 || Math.abs(dy) / time > 0.8) close();
      else setPull({x: 0, y: 0});
      return;
    }
    if (now.kind === 'pinch' || view.zoom !== 1) setView(view.zoom <= 1.05 ? REST : bound(view));
    if (Math.hypot(dx, dy) > 8) return;

    const last = lastTap.current;
    const isDouble =
      event.timeStamp - last.at < 300 &&
      Math.hypot(event.clientX - last.x, event.clientY - last.y) < 40;
    lastTap.current = {at: isDouble ? 0 : event.timeStamp, x: event.clientX, y: event.clientY};
    clearTimeout(tapTimer.current);
    if (isDouble) zoomAt(view.zoom > 1 ? 1 : 2.5, event.clientX, event.clientY);
    else tapTimer.current = setTimeout(() => setIsBare(bare => !bare), 300);
  };

  const isOpen = phase === 'open';
  const isZoomed = view.zoom > 1;
  const dim = phase === 'open' ? 1 - Math.min(0.7, Math.abs(pull.y) / 420) : 0;
  const isHidden = isBare || isZoomed || pull.y !== 0 || phase === 'closing';
  const shrink = 1 - Math.min(0.4, Math.abs(pull.y) / 900);
  const isLiked = liked.includes(photo.id);
  const caption = captions[photo.id] ?? photo.caption;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={\`\${caption}, photo \${index + 1} of \${photos.length}\`}
      onKeyDown={event => {
        if (event.key === 'Escape') close();
        if (event.key === 'ArrowRight') go(index + 1);
        if (event.key === 'ArrowLeft') go(index - 1);
        if (event.key === '+' || event.key === '=') zoomAt(Math.min(4, view.zoom * 1.6));
        if (event.key === '-') zoomAt(view.zoom / 1.6);
        if (event.key === 'Tab') {
          // Keep focus in the room while it is open.
          const stops = [
            ...event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled])'),
          ];
          const first = stops[0];
          const final = stops[stops.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            final.focus();
          } else if (!event.shiftKey && document.activeElement === final) {
            event.preventDefault();
            first.focus();
          }
        }
      }}
      {...stylex.props(v.room)}>
      <div
        {...stylex.props(v.dark, !isDragging && v.fade)}
        style={{opacity: phase === 'opening' ? 1 : dim}}
      />
      <div
        ref={stage}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        {...stylex.props(v.stage)}>
        {size && isOpen && (
          <div
            {...stylex.props(v.track, !isDragging && v.glide)}
            style={{transform: \`translateX(\${-index * (size.width + GAP) + turn}px)\`}}>
            {photos.map((each, i) => {
              if (Math.abs(i - index) > 1) return null;
              const rest = restingBox(each, size.width, size.height);
              const isNow = i === index;
              return (
                <div
                  key={each.id}
                  {...stylex.props(v.slide, !isDragging && v.glide)}
                  style={{
                    left: i * (size.width + GAP) + rest.x,
                    top: rest.y,
                    width: rest.width,
                    height: rest.height,
                    transform: isNow
                      ? \`translate(\${view.x + pull.x}px, \${view.y + pull.y}px) scale(\${view.zoom * shrink})\`
                      : undefined,
                  }}>
                  <Picture shot={each} />
                </div>
              );
            })}
          </div>
        )}
        {!isOpen && (
          <div
            ref={flyer}
            {...stylex.props(v.flyer)}
            style={{left: from.x, top: from.y, width: from.width, height: from.height}}>
            <Picture shot={photo} />
          </div>
        )}
      </div>

      <div {...stylex.props(v.top, isHidden && v.gone)}>
        <button
          ref={closeButton}
          type="button"
          aria-label="Close"
          onClick={close}
          {...stylex.props(shell.tap, v.button)}>
          <Icon icon={XIcon} size="lg" />
        </button>
        <span {...stylex.props(v.count)}>
          {index + 1} of {photos.length}
        </span>
        <button
          type="button"
          aria-label="Favorite"
          aria-pressed={isLiked}
          onClick={() => onLike(photo.id)}
          {...stylex.props(shell.tap, v.button)}>
          <Icon
            icon={HeartIcon}
            size="lg"
            {...(isLiked ? {fill: '#FF6B6B', stroke: '#FF6B6B'} : {})}
          />
        </button>
      </div>

      {[-1, 1].map(by => {
        const isEnd = index + by < 0 || index + by >= photos.length;
        return (
          <button
            key={by}
            type="button"
            aria-label={by < 0 ? 'Previous photo' : 'Next photo'}
            disabled={isEnd}
            onClick={() => go(index + by)}
            {...stylex.props(
              shell.tap,
              v.button,
              v.arrow,
              by < 0 ? v.arrowStart : v.arrowEnd,
              (isHidden || isEnd) && v.gone,
            )}>
            <Icon icon={by < 0 ? ChevronLeftIcon : ChevronRightIcon} size="lg" />
          </button>
        );
      })}

      <div {...stylex.props(v.foot, isHidden && !isZoomed && v.gone, isZoomed && v.footZoomed)}>
        <div {...stylex.props(v.captionRow)}>
          <div {...stylex.props(shell.grow)} aria-live="polite">
            {!isZoomed && (
              <>
                <span {...stylex.props(shell.strong, shell.clip)}>{caption}</span>
                <span {...stylex.props(v.soft)}>
                  {photo.day}, {photo.time}
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            aria-label={isZoomed ? 'Zoom out' : 'Zoom in'}
            onClick={() => zoomAt(isZoomed ? 1 : 2.5)}
            {...stylex.props(shell.tap, v.button)}>
            <Icon icon={isZoomed ? ZoomOutIcon : ZoomInIcon} size="lg" />
          </button>
          {!isZoomed && (
            <button
              type="button"
              aria-label="Details"
              onClick={onInfo}
              {...stylex.props(shell.tap, v.button)}>
              <Icon icon={InfoIcon} size="lg" />
            </button>
          )}
        </div>
        {!isZoomed && (
          <div ref={strip} {...stylex.props(v.strip)}>
            {photos.map((each, i) => (
              <button
                key={each.id}
                type="button"
                aria-label={captions[each.id] ?? each.caption}
                aria-current={i === index ? 'true' : undefined}
                onClick={() => go(i)}
                {...stylex.props(shell.tap, v.thumb, i === index && v.thumbOn)}>
                <Picture shot={each} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============= STYLES =============

const PALETTE = {
  '--canvas': 'light-dark(#FFFFFF, #101518)',
  '--color-background-body': 'light-dark(#E6ECEE, #080B0C)',
  '--color-background-surface': 'light-dark(#FFFFFF, #1B2226)',
  '--color-accent': 'light-dark(#17607C, #86CFEA)',
  '--color-text-accent': 'light-dark(#17607C, #86CFEA)',
  '--color-on-accent': 'light-dark(#FFFFFF, #04222E)',
  '--color-accent-muted': 'light-dark(#E2EFF3, #18323C)',
} as CSSProperties;

const shell = stylex.create({
  page: {
    display: 'flex',
    justifyContent: 'center',
    height: '100dvh',
    overflow: 'hidden',
    backgroundColor: 'var(--color-background-body)',
    color: 'var(--color-text-primary)',
    fontFamily: 'var(--font-family-body)',
    WebkitFontSmoothing: 'antialiased',
  },
  phone: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    maxWidth: '430px',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: 'var(--canvas)',
    borderInlineWidth: {default: '0px', '@media (min-width: 640px)': '1px'},
    borderInlineStyle: 'solid',
    borderInlineColor: 'var(--color-border)',
  },
  scroll: {
    position: 'relative',
    flexGrow: 1,
    minHeight: 0,
    overflowY: 'auto',
    overflowX: 'hidden',
    overscrollBehavior: 'contain',
    scrollbarWidth: 'none',
    paddingInline: '20px',
    paddingBlockEnd: '32px',
  },
  grow: {flexGrow: 1, minWidth: 0},
  h1: {
    margin: 0,
    fontSize: '28px',
    lineHeight: '34px',
    fontWeight: 700,
    letterSpacing: '-0.025em',
    textWrap: 'balance',
  },
  h2: {margin: 0, fontSize: '19px', lineHeight: '26px', fontWeight: 700, letterSpacing: '-0.01em'},
  strong: {fontSize: '16px', lineHeight: '22px', fontWeight: 600},
  body: {margin: 0, fontSize: '15px', lineHeight: '22px', textWrap: 'pretty'},
  note: {
    margin: 0,
    fontSize: '14px',
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    textWrap: 'pretty',
  },
  clip: {display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  tap: {
    appearance: 'none',
    margin: 0,
    padding: 0,
    borderWidth: '0px',
    borderStyle: 'none',
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    outlineWidth: {default: '0px', ':focus-visible': '2px'},
    outlineStyle: 'solid',
    outlineColor: 'var(--color-accent)',
    outlineOffset: '2px',
    touchAction: 'manipulation',
  },
  cta: {height: '50px', fontSize: '16px', fontWeight: 600},
  mid: {height: '44px', fontSize: '15px', fontWeight: 600},
  sheet: {maxWidth: '430px'},
  sheetBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    paddingBlockStart: '4px',
    paddingBlockEnd: 'max(8px, env(safe-area-inset-bottom))',
  },
});

const s = stylex.create({
  picture: {
    display: 'block',
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    pointerEvents: 'none',
    userSelect: 'none',
  },
  album: {paddingInline: 0},
  top: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: '12px',
    paddingInline: '20px',
    paddingBlockStart: '22px',
    paddingBlockEnd: '6px',
  },
  liked: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    height: '44px',
    paddingInline: '16px',
    borderRadius: '22px',
    backgroundColor: 'var(--color-accent-muted)',
    color: 'var(--color-text-accent)',
    fontSize: '15px',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  likedOn: {backgroundColor: 'var(--color-accent)', color: 'var(--color-on-accent)'},
  day: {
    display: 'flex',
    alignItems: 'baseline',
    gap: '8px',
    paddingInline: '20px',
    paddingBlock: '16px 8px',
  },
  grid: {display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '3px'},
  tile: {position: 'relative', display: 'block', overflow: 'hidden', outlineOffset: '-4px'},
  // Out of the flow, so the photo never decides how tall its row is.
  crop: {position: 'absolute', inset: 0},
  away: {visibility: 'hidden'},
  heart: {
    position: 'absolute',
    insetBlockEnd: '8px',
    insetInlineStart: '8px',
    display: 'flex',
    color: '#FFFFFF',
    filter: 'drop-shadow(0 1px 2px rgba(0, 0, 0, 0.5))',
  },
  empty: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '14px',
    paddingInline: '20px',
    paddingBlock: '28px',
  },
  fact: {display: 'flex', alignItems: 'center', gap: '14px', minHeight: '46px'},
});

const v = stylex.create({
  room: {
    position: 'absolute',
    inset: 0,
    zIndex: 10,
    overflow: 'hidden',
    color: '#FFFFFF',
    colorScheme: 'dark',
  },
  dark: {
    position: 'absolute',
    inset: 0,
    backgroundColor: '#07090A',
    animationName: stylex.keyframes({from: {opacity: 0}}),
    animationDuration: {default: '240ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  fade: {
    transitionProperty: 'opacity',
    transitionDuration: {default: '260ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
  },
  stage: {
    position: 'absolute',
    inset: 0,
    touchAction: 'none',
    userSelect: 'none',
    overflow: 'hidden',
  },
  track: {position: 'absolute', inset: 0},
  glide: {
    transitionProperty: 'transform',
    transitionDuration: {default: '320ms', '@media (prefers-reduced-motion: reduce)': '0ms'},
    transitionTimingFunction: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
  },
  slide: {position: 'absolute'},
  flyer: {position: 'absolute', overflow: 'hidden'},
  top: {
    position: 'absolute',
    insetInline: 0,
    insetBlockStart: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: '64px',
    paddingInline: '8px',
    transitionProperty: 'opacity',
    transitionDuration: '180ms',
  },
  foot: {
    position: 'absolute',
    insetInline: 0,
    insetBlockEnd: 0,
    paddingBlockEnd: 'max(14px, env(safe-area-inset-bottom))',
    transitionProperty: 'opacity',
    transitionDuration: '180ms',
  },
  footZoomed: {pointerEvents: 'none'},
  gone: {opacity: 0, pointerEvents: 'none', visibility: 'hidden'},
  button: {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: '48px',
    height: '48px',
    borderRadius: '24px',
    backgroundColor: {default: 'rgba(7, 9, 10, 0.4)', ':hover': 'rgba(255, 255, 255, 0.16)'},
    outlineColor: '#FFFFFF',
    pointerEvents: 'auto',
  },
  arrow: {
    position: 'absolute',
    insetBlockStart: 'calc(50% - 67px)',
    display: {default: 'none', '@media (hover: hover)': 'grid'},
    backgroundColor: {default: 'rgba(7, 9, 10, 0.5)', ':hover': 'rgba(7, 9, 10, 0.8)'},
  },
  arrowStart: {insetInlineStart: '10px'},
  arrowEnd: {insetInlineEnd: '10px'},
  count: {fontSize: '15px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  captionRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    minHeight: '56px',
    paddingInlineStart: '20px',
    paddingInlineEnd: '8px',
  },
  soft: {display: 'block', fontSize: '14px', lineHeight: '20px', color: '#B9C2C6'},
  strip: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    height: '62px',
    paddingInline: '20px',
    overflowX: 'auto',
    scrollbarWidth: 'none',
  },
  thumb: {
    flexShrink: 0,
    width: '40px',
    height: '52px',
    borderRadius: '9px',
    overflow: 'hidden',
    opacity: 0.55,
    outlineColor: '#FFFFFF',
    transitionProperty: 'opacity, transform',
    transitionDuration: '180ms',
  },
  thumbOn: {opacity: 1, boxShadow: '0 0 0 2.5px #FFFFFF'},
});

// ============= PAGE =============

export default function MobilePhotoGestureViewer() {
  const phone = useRef<HTMLDivElement>(null);
  const tiles = useRef(new Map<number, HTMLButtonElement>());
  const [liked, setLiked] = useState([3, 10]);
  const [isLikedOnly, setIsLikedOnly] = useState(false);
  /** The photos being looked at, kept while the viewer is open. */
  const [open, setOpen] = useState<{photos: Photo[]; index: number; from: Box} | null>(null);
  const [captions, setCaptions] = useState<Record<number, string>>({});
  const [isInfo, setIsInfo] = useState(false);
  const [draft, setDraft] = useState('');
  const isReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const returnTo = useRef<number | null>(null);

  // The album takes focus back once it is no longer inert.
  useEffect(() => {
    if (open || returnTo.current === null) return;
    tiles.current.get(returnTo.current)?.focus({preventScroll: true});
    returnTo.current = null;
  }, [open]);

  const shown = isLikedOnly ? PHOTOS.filter(each => liked.includes(each.id)) : PHOTOS;
  const current = open ? open.photos[open.index] : PHOTOS[0];

  const boxOf = (id: number): Box | null => {
    const el = tiles.current.get(id);
    if (!el || !phone.current) return null;
    el.scrollIntoView({block: 'nearest'});
    const outer = phone.current.getBoundingClientRect();
    const inner = el.getBoundingClientRect();
    return {
      x: inner.left - outer.left - phone.current.clientLeft,
      y: inner.top - outer.top,
      width: inner.width,
      height: inner.height,
    };
  };

  return (
    <div {...stylex.props(shell.page)} style={PALETTE}>
      <div ref={phone} {...stylex.props(shell.phone)}>
        <main inert={open !== null} {...stylex.props(shell.scroll, s.album)}>
          <header {...stylex.props(s.top)}>
            <div {...stylex.props(shell.grow)}>
              <Heading level={1} xstyle={shell.h1}>
                Sea Ranch
              </Heading>
              <p {...stylex.props(shell.body)}>With Noor and Theo</p>
            </div>
            <button
              type="button"
              aria-pressed={isLikedOnly}
              onClick={() => setIsLikedOnly(now => !now)}
              {...stylex.props(shell.tap, s.liked, isLikedOnly && s.likedOn)}>
              <Icon icon={HeartIcon} size="sm" fill={isLikedOnly ? 'currentColor' : 'none'} />
              Favorites {liked.length}
            </button>
          </header>

          {shown.length === 0 && (
            <div {...stylex.props(s.empty)}>
              <p {...stylex.props(shell.body)}>
                No favorites yet. Open a photo and tap the heart to keep it here.
              </p>
              <Button
                label="Show all photos"
                xstyle={shell.mid}
                onClick={() => setIsLikedOnly(false)}
              />
            </div>
          )}

          {DAYS.map(day => {
            const own = shown.filter(each => each.day === day.name);
            if (own.length === 0) return null;
            return (
              <section key={day.name}>
                <div {...stylex.props(s.day)}>
                  <Heading level={2} xstyle={shell.h2}>
                    {day.name}
                  </Heading>
                  <span {...stylex.props(shell.note)}>{day.date}</span>
                </div>
                <div {...stylex.props(s.grid)}>
                  {own.map(photo => {
                    const isAway = open !== null && current.id === photo.id;
                    return (
                      <button
                        key={photo.id}
                        ref={el => {
                          if (el) tiles.current.set(photo.id, el);
                          else tiles.current.delete(photo.id);
                        }}
                        type="button"
                        aria-label={\`Open \${captions[photo.id] ?? photo.caption}\`}
                        onClick={() => {
                          const from = boxOf(photo.id);
                          if (from) setOpen({photos: shown, index: shown.indexOf(photo), from});
                        }}
                        {...stylex.props(shell.tap, s.tile, isAway && s.away)}
                        style={{
                          gridColumn: \`span \${isLikedOnly ? 6 : photo.span}\`,
                          gridRow: !isLikedOnly && photo.rows ? \`span \${photo.rows}\` : undefined,
                          height: isLikedOnly || photo.rows ? undefined : photo.tall,
                          aspectRatio: isLikedOnly ? \`\${photo.width} / \${photo.height}\` : undefined,
                        }}>
                        <span {...stylex.props(s.crop)}>
                          <Picture shot={photo} />
                        </span>
                        {liked.includes(photo.id) && (
                          <span {...stylex.props(s.heart)}>
                            <Icon icon={HeartIcon} size="sm" fill="currentColor" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </main>

        {open && (
          <Viewer
            photos={open.photos}
            index={open.index}
            from={open.from}
            liked={liked}
            captions={captions}
            isReduced={isReduced}
            onIndex={index => setOpen(now => now && {...now, index})}
            onLike={id =>
              setLiked(now => (now.includes(id) ? now.filter(each => each !== id) : [...now, id]))
            }
            onInfo={() => {
              setDraft(captions[current.id] ?? current.caption);
              setIsInfo(true);
            }}
            tileBox={boxOf}
            onClosed={() => {
              returnTo.current = current.id;
              setOpen(null);
            }}
          />
        )}
      </div>

      <BottomSheet
        isOpen={isInfo}
        onOpenChange={setIsInfo}
        label="Photo details"
        height="hug"
        padding={5}
        xstyle={shell.sheet}>
        <form
          {...stylex.props(shell.sheetBody)}
          onSubmit={event => {
            event.preventDefault();
            setCaptions(now => ({...now, [current.id]: draft.trim() || current.caption}));
            setIsInfo(false);
          }}>
          <TextInput label="Caption" size="lg" value={draft} onChange={setDraft} />
          <div>
            <div {...stylex.props(s.fact)}>
              <Icon icon={ClockIcon} size="md" color="secondary" />
              <span {...stylex.props(shell.body)}>
                {current.day}, {DAYS.find(each => each.name === current.day)!.date} at{' '}
                {current.time}
              </span>
            </div>
            <div {...stylex.props(s.fact)}>
              <Icon icon={MapPinIcon} size="md" color="secondary" />
              <span {...stylex.props(shell.body)}>{current.place}</span>
            </div>
            <div {...stylex.props(s.fact)}>
              <Icon icon={CameraIcon} size="md" color="secondary" />
              <span {...stylex.props(shell.body)}>{current.lens}</span>
            </div>
          </div>
          <Button label="Save" type="submit" variant="primary" width="100%" xstyle={shell.cta} />
        </form>
      </BottomSheet>
    </div>
  );
}
`;export{e as default};
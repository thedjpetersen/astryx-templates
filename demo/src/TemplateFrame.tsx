import {useEffect, useRef, useState} from 'react';

import {onFrameReady, sendScheme, sendTheme} from './embedChannel';
import {embedPath} from './routes';
import type {SchemePref} from './scheme';
import type {TemplateEntry} from './templateRegistry';
import type {ThemeId} from './templateThemes';
import {ThumbImage} from './Thumb';

interface TemplateFrameProps {
  id: string;
  title: string;
  scheme: SchemePref;
  /** The template's own theme if left out. */
  theme?: ThemeId;
  /**
   * The narrowest window the template gets. In a smaller box it is laid out
   * this wide and scaled down, so a desktop layout stays a desktop layout.
   */
  minWidth?: number;
  onScale?: (scale: number) => void;
}

/** A live template in its own viewport. Give it `key={id}` when the id can change. */
export function TemplateFrame({
  id,
  title,
  scheme,
  theme = 'own',
  minWidth,
  onScale,
}: TemplateFrameProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [isReady, setIsReady] = useState(false);
  const [scale, setScale] = useState(1);
  // The first scheme and theme go in the URL; later ones are messages, so
  // switching never reloads the template or loses what you typed into it.
  const [src] = useState(() => embedPath(id, {scheme, theme}));

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    return onFrameReady(frame, () => setIsReady(true));
  }, []);

  useEffect(() => {
    if (isReady && frameRef.current) sendScheme(frameRef.current, scheme);
  }, [isReady, scheme]);

  useEffect(() => {
    if (isReady && frameRef.current) sendTheme(frameRef.current, theme);
  }, [isReady, theme]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || minWidth === undefined) {
      setScale(1);
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.min(1, entry.contentRect.width / minWidth);
      setScale(next);
      onScale?.(next);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [minWidth, onScale]);

  return (
    <div ref={boxRef} className="template-frame" data-ready={isReady}>
      <iframe
        ref={frameRef}
        title={title}
        style={
          scale < 1
            ? {
                width: `${100 / scale}%`,
                height: `${100 / scale}%`,
                transform: `scale(${scale})`,
              }
            : undefined
        }
        src={src}
      />
      <div className="template-frame-skeleton" aria-hidden="true" />
    </div>
  );
}

interface LivePreviewProps {
  template: TemplateEntry;
  scheme: SchemePref;
  /** The viewport the template thinks it is in. Pictures use 1280×800 and 390×700. */
  width: number;
  height: number;
  /** Load the running template at all. Off, this is only the picture. */
  isLive?: boolean;
}

// Long enough that clicking through a few examples only loads the last one.
const SETTLE_MS = 450;

/**
 * A look-only preview: the picture at once, then the running template over it,
 * drawn at a real viewport size and scaled to fit. It stays sharp on any
 * screen, and nobody waits for it. Give it `key={template.id}`.
 */
export function LivePreview({
  template,
  scheme,
  width,
  height,
  isLive = true,
}: LivePreviewProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [isNear, setIsNear] = useState(false);
  const [boxWidth, setBoxWidth] = useState(0);

  useEffect(() => {
    const element = boxRef.current;
    if (!element || !isLive) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const near = new IntersectionObserver(([entry]) => {
      clearTimeout(timer);
      if (entry.isIntersecting) timer = setTimeout(() => setIsNear(true), SETTLE_MS);
    });
    near.observe(element);
    const size = new ResizeObserver(([entry]) => setBoxWidth(entry.contentRect.width));
    size.observe(element);
    return () => {
      clearTimeout(timer);
      near.disconnect();
      size.disconnect();
    };
  }, [isLive]);

  const scale = boxWidth / width;
  return (
    <div
      ref={boxRef}
      className="live-preview"
      style={{aspectRatio: `${width} / ${height}`}}
      aria-hidden="true"
      inert>
      <ThumbImage template={template} isEager />
      {isLive && isNear && scale > 0 ? (
        <div
          className="live-preview-artboard"
          style={{
            width,
            height,
            transform: `scale(${scale})`,
          }}>
          <TemplateFrame id={template.id} title={template.name} scheme={scheme} />
        </div>
      ) : null}
    </div>
  );
}

import {useEffect, useRef, useState} from 'react';

import {onFrameReady, sendScheme} from './embedChannel';
import type {SchemePref} from './scheme';

interface TemplateFrameProps {
  id: string;
  title: string;
  scheme: SchemePref;
  className?: string;
}

/** A live template in its own viewport. Give it `key={id}` when the id can change. */
export function TemplateFrame({id, title, scheme, className = ''}: TemplateFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [isReady, setIsReady] = useState(false);
  // The first scheme goes in the URL; later ones are messages, so switching
  // theme never reloads the template or loses what you typed into it.
  const [initialScheme] = useState(scheme);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    return onFrameReady(frame, () => setIsReady(true));
  }, []);

  useEffect(() => {
    if (isReady && frameRef.current) sendScheme(frameRef.current, scheme);
  }, [isReady, scheme]);

  return (
    <div className={`template-frame ${className}`} data-ready={isReady}>
      <iframe
        ref={frameRef}
        title={title}
        src={`${import.meta.env.BASE_URL}?embed=1&scheme=${initialScheme}#${id}`}
      />
      <div className="template-frame-skeleton" aria-hidden="true" />
    </div>
  );
}

interface ScaledPreviewProps {
  id: string;
  name: string;
  scheme: SchemePref;
  /** The viewport the template thinks it is in. */
  width: number;
  height: number;
}

/**
 * A look-only preview, drawn at a real viewport size and scaled to the box it
 * is in. It mounts as it nears the screen, so the page never loads templates
 * nobody scrolls to.
 */
export function ScaledPreview({id, name, scheme, width, height}: ScaledPreviewProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [isNear, setIsNear] = useState(false);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setIsNear(true);
        near.disconnect();
      },
      {rootMargin: '240px'},
    );
    near.observe(box);
    const size = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / width));
    size.observe(box);
    return () => {
      near.disconnect();
      size.disconnect();
    };
  }, [width]);

  return (
    <div
      ref={boxRef}
      className="scaled-preview"
      style={{aspectRatio: `${width} / ${height}`}}
      aria-hidden="true"
      inert>
      {isNear && scale > 0 ? (
        <div
          className="scaled-preview-artboard"
          style={{width, height, transform: `scale(${scale})`}}>
          <TemplateFrame id={id} title={name} scheme={scheme} />
        </div>
      ) : (
        <div className="template-frame-skeleton" />
      )}
    </div>
  );
}

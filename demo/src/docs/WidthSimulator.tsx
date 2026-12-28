import {MoveHorizontalIcon} from 'lucide-react';
import {useEffect, useId, useRef, useState} from 'react';
import type {CSSProperties} from 'react';

import {templateHref} from '../routes';
import type {SchemePref} from '../scheme';
import {TemplateFrame} from '../TemplateFrame';
import {templatesById} from '../templateRegistry';
import {useIsPhone} from '../useMediaQuery';

const MIN = 360;
const MAX = 1040;
const STAGE_HEIGHT = 500;

const SAMPLES = [
  {id: 'storefront-browse', label: 'Storefront'},
  {id: 'invoice-builder', label: 'Invoice'},
  {id: 'mobile-store-aisle-finder', label: 'Phone app'},
];

const BREAKPOINTS = [
  {label: 'Phone', width: 390},
  {label: 'Tablet', width: 768},
  {label: 'Desktop', width: 1040},
];

const clamp = (width: number) => Math.round(Math.min(MAX, Math.max(MIN, width)));

const deviceFor = (width: number) =>
  width < 600 ? 'Phone' : width < 1000 ? 'Tablet' : 'Desktop';

/** A live template in a window you can drag from a phone to a desktop. */
export function WidthSimulator({scheme}: {scheme: SchemePref}) {
  const sliderId = useId();
  const stageRef = useRef<HTMLDivElement>(null);
  const isPhone = useIsPhone();
  const [sample, setSample] = useState(SAMPLES[0].id);
  const [width, setWidth] = useState(768);
  const [stageWidth, setStageWidth] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const drag = useRef({x: 0, width: 0});

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(([entry]) => setStageWidth(entry.contentRect.width));
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // One scale for every width, so the window really does grow as you drag. A
  // phone has no room for that, so there the window always fills the stage.
  const scale = stageWidth === 0 ? 0 : Math.min(1, stageWidth / (isPhone ? width : MAX));

  return (
    <div className="simulator">
      <div className="simulator-bar">
        <div className="site-segmented" role="group" aria-label="Template">
          {SAMPLES.map(({id, label}) => (
            <button
              key={id}
              type="button"
              aria-pressed={sample === id}
              onClick={() => setSample(id)}>
              {label}
            </button>
          ))}
        </div>
        <output htmlFor={sliderId}>
          <strong>{width}px</strong>
          {deviceFor(width)}
        </output>
        <a href={templateHref(sample)}>Open it</a>
      </div>

      <div className="simulator-controls">
        <div className="simulator-chips" role="group" aria-label="Common widths">
          {BREAKPOINTS.map(({label, width: preset}) => (
            <button
              key={label}
              type="button"
              aria-pressed={width === preset}
              onClick={() => setWidth(preset)}>
              {label} <span>{preset}px</span>
            </button>
          ))}
        </div>
        <label htmlFor={sliderId} className="visually-hidden">
          Window width
        </label>
        <input
          id={sliderId}
          type="range"
          min={MIN}
          max={MAX}
          value={width}
          aria-valuetext={`${width} pixels, ${deviceFor(width)}`}
          style={{'--fill': `${((width - MIN) / (MAX - MIN)) * 100}%`} as CSSProperties}
          onChange={event => setWidth(Number(event.target.value))}
        />
      </div>

      <div ref={stageRef} className="simulator-stage" style={{height: STAGE_HEIGHT}}>
        {scale > 0 ? (
          <div
            className="simulator-window"
            data-dragging={isDragging}
            style={{width: width * scale, height: STAGE_HEIGHT}}>
            <div
              className="simulator-artboard"
              style={{width, height: STAGE_HEIGHT / scale, transform: `scale(${scale})`}}>
              <TemplateFrame
                key={sample}
                id={sample}
                title={`${templatesById.get(sample)?.name} at ${width}px`}
                scheme={scheme}
              />
            </div>
            {/* The slider above is the keyboard way to do this. */}
            <div
              className="simulator-handle"
              aria-hidden="true"
              onPointerDown={event => {
                event.currentTarget.setPointerCapture(event.pointerId);
                drag.current = {x: event.clientX, width};
                setIsDragging(true);
              }}
              onPointerMove={event => {
                if (!isDragging) return;
                // The window is centered, so its edge moves half as far as it grows.
                const moved = ((event.clientX - drag.current.x) * 2) / scale;
                setWidth(clamp(drag.current.width + moved));
              }}
              onPointerUp={() => setIsDragging(false)}
              onPointerCancel={() => setIsDragging(false)}>
              <span>
                <MoveHorizontalIcon size={15} strokeWidth={2} />
              </span>
            </div>
          </div>
        ) : null}
      </div>

    </div>
  );
}

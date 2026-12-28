import {createContext, useContext} from 'react';

import type {SchemePref} from './scheme';
import type {TemplateEntry} from './templateRegistry';
import {useMediaQuery} from './useMediaQuery';

export type ResolvedScheme = 'light' | 'dark';

/** The scheme on screen now. With 'system' it follows the OS as it changes. */
export function useResolvedScheme(scheme: SchemePref): ResolvedScheme {
  const osIsDark = useMediaQuery('(prefers-color-scheme: dark)');
  return scheme === 'system' ? (osIsDark ? 'dark' : 'light') : scheme;
}

/** Set once by the app, so every thumbnail switches together. */
export const SchemeContext = createContext<ResolvedScheme>('light');

/** These were captured on a phone (312×560); the rest are 640×400. */
export const isMobileTemplate = (template: TemplateEntry): boolean =>
  template.id.startsWith('mobile-') || template.category === 'Mobile';

export const thumbUrl = (id: string, scheme: ResolvedScheme): string =>
  `${import.meta.env.BASE_URL}thumbs/${scheme}/${id}.webp`;

interface ThumbImageProps {
  template: TemplateEntry;
  /** Overrides the current scheme, for theme samples. */
  scheme?: ResolvedScheme;
  /** For images that are on screen when the page opens. */
  isEager?: boolean;
}

export function ThumbImage({template, scheme, isEager = false}: ThumbImageProps) {
  const current = useContext(SchemeContext);
  const [width, height] = isMobileTemplate(template) ? [312, 560] : [640, 400];
  return (
    <img
      className="thumb-image"
      src={thumbUrl(template.id, scheme ?? current)}
      width={width}
      height={height}
      alt=""
      loading={isEager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
    />
  );
}

/** A 16:10 picture of a template. Phone apps stand in a phone on a plain backdrop. */
export function Thumb(props: ThumbImageProps) {
  return isMobileTemplate(props.template) ? (
    <div className="thumb thumb-studio">
      <div className="thumb-phone">
        <ThumbImage {...props} />
      </div>
    </div>
  ) : (
    <div className="thumb">
      <ThumbImage {...props} />
    </div>
  );
}

/** Three templates in one 3:2 picture: one large and two small, or three phones. */
export function ThumbCollage({templates}: {templates: TemplateEntry[]}) {
  const isPhones = templates.every(isMobileTemplate);
  // A phone in a small web tile reads as an empty tile.
  const web = templates.filter(template => !isMobileTemplate(template));
  const shown = (isPhones || web.length < 3 ? templates : web).slice(0, 3);
  return (
    <div className={`thumb-collage${isPhones ? ' thumb-studio' : ''}`} data-count={shown.length}>
      {shown.map(template =>
        isPhones ? (
          <div key={template.id} className="thumb-phone">
            <ThumbImage template={template} />
          </div>
        ) : (
          <Thumb key={template.id} template={template} />
        ),
      )}
    </div>
  );
}

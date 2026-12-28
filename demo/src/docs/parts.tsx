import {HashIcon} from 'lucide-react';
import {useEffect, useState} from 'react';
import type {ReactNode} from 'react';

import {CopyButton} from '../CopyButton';
import {DOC_SECTIONS} from '../docsSections';
import type {DocSectionId} from '../docsSections';
import {cachedHighlight, highlight} from '../highlight';
import {docsHref} from '../routes';

/** A linkable heading. Its text comes from docsSections, the source of the page menu. */
export function DocHeading({section, id}: {section: DocSectionId; id: string}) {
  const title = DOC_SECTIONS.find(s => s.id === section)?.headings.find(h => h.id === id)?.title;
  return (
    <h2 id={`doc-${id}`} className="doc-heading">
      <a href={docsHref(section, id)}>
        {title}
        <HashIcon size={15} strokeWidth={2} aria-hidden="true" />
      </a>
    </h2>
  );
}

interface CodeProps {
  code: string;
  /** File name, or what the commands do. */
  title: string;
  language?: 'tsx' | 'shell';
}

/** Code with a title and a copy button. Shell commands copy without the prompt. */
export function Code({code, title, language = 'tsx'}: CodeProps) {
  const [html, setHtml] = useState(() => cachedHighlight(code));

  useEffect(() => {
    if (language !== 'tsx') return;
    let isStale = false;
    highlight(code).then(
      marked => {
        if (!isStale) setHtml(marked);
      },
      () => {}, // the plain text is already readable
    );
    return () => {
      isStale = true;
    };
  }, [code, language]);

  return (
    <figure className="doc-code">
      <figcaption>
        <span>{title}</span>
        <CopyButton text={code} ariaLabel={`Copy ${title}`} />
      </figcaption>
      {language === 'tsx' && html !== null ? (
        <div className="doc-code-body" tabIndex={0} dangerouslySetInnerHTML={{__html: html}} />
      ) : (
        <div className="doc-code-body" tabIndex={0}>
          <pre>
            <code>
              {language === 'shell'
                ? code.split('\n').map((line, index) => (
                    <span key={index} className={line.startsWith('#') ? 'doc-comment' : undefined}>
                      {line}
                      {'\n'}
                    </span>
                  ))
                : code}
            </code>
          </pre>
        </div>
      )}
    </figure>
  );
}

export function Note({children}: {children: ReactNode}) {
  return <aside className="doc-note">{children}</aside>;
}

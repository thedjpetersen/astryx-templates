import type {LucideIcon} from 'lucide-react';

import {chipsThatFit, cliCommand, distinctiveComponents} from './catalog';
import {CopyButton} from './CopyButton';
import type {SchemePref} from './scheme';
import type {TemplateEntry} from './templateRegistry';
import {templatesById} from './templateRegistry';
import {Thumb, ThumbCollage, ThumbImage} from './Thumb';

/** One row of the command menu, and what the pane beside it can show. */
export interface Command {
  id: string;
  /** Rows with the same group sit under one heading. */
  group: string;
  label: string;
  description: string;
  meta: string;
  icon: LucideIcon;
  run: () => void;
  template?: TemplateEntry;
  /** Templates this command leads to. */
  samples?: TemplateEntry[];
  /** The theme this command switches to. */
  scheme?: SchemePref;
  /** What is on the page this command opens. */
  contents?: string[];
}

const THEME_SAMPLE = 'dashboard-executive-summary';

function ThemeSample({scheme}: {scheme: SchemePref}) {
  const template = templatesById.get(THEME_SAMPLE);
  if (!template) return null;
  return (
    <div className="thumb inspector-theme" data-scheme={scheme}>
      {scheme === 'dark' ? null : <ThumbImage template={template} scheme="light" isEager />}
      {scheme === 'light' ? null : <ThumbImage template={template} scheme="dark" isEager />}
    </div>
  );
}

function TemplateDetail({template}: {template: TemplateEntry}) {
  const command = cliCommand(template.id);
  const components = distinctiveComponents(template);
  const chips = chipsThatFit(components, 4, 36);
  const rest = components.slice(chips.length);
  return (
    <>
      {components.length > 0 ? (
        <ul className="inspector-chips" aria-label="Astryx components">
          {chips.map(name => (
            <li key={name}>{name}</li>
          ))}
          {rest.length > 0 ? (
            <li title={rest.join(', ')}>
              <span aria-hidden="true">+{rest.length}</span>
              <span className="visually-hidden">and {rest.length} more</span>
            </li>
          ) : null}
        </ul>
      ) : null}
      <div className="inspector-command">
        <code>
          {command.split(/(?<= )/).map((word, index) => (
            <span key={index}>{word}</span>
          ))}
        </code>
        <CopyButton text={command} ariaLabel={`Copy the CLI command for ${template.name}`} />
      </div>
    </>
  );
}

/** Shows what the highlighted row is before you open it. */
export function CommandInspector({command}: {command: Command}) {
  const {template, samples, scheme, contents, icon: Glyph} = command;
  return (
    <div className="command-inspector" role="group" aria-label={`About ${command.label}`}>
      {template ? (
        <Thumb key={template.id} template={template} isEager />
      ) : scheme ? (
        <ThemeSample scheme={scheme} />
      ) : samples ? (
        <ThumbCollage key={command.id} templates={samples} />
      ) : (
        <div className="thumb thumb-studio inspector-glyph">
          <span>
            <Glyph size={26} strokeWidth={1.5} aria-hidden="true" />
          </span>
        </div>
      )}
      <div className="inspector-copy">
        <h2>{command.label}</h2>
        <p className="inspector-meta">
          {command.meta}
          {template ? (
            <span className="site-badge">{template.kind === 'page' ? 'Page' : 'Block'}</span>
          ) : null}
        </p>
        <p className="inspector-description">{command.description}</p>
        {contents && contents.length > 0 ? (
          <ul className="inspector-contents">
            {contents.map(title => (
              <li key={title}>{title}</li>
            ))}
          </ul>
        ) : null}
        {template ? <TemplateDetail template={template} /> : null}
      </div>
    </div>
  );
}

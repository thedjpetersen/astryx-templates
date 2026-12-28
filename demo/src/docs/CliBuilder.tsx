import {ArrowRightIcon, ChevronsUpDownIcon} from 'lucide-react';
import {useId, useMemo, useRef, useState} from 'react';

import {cliCommand, DEFAULT_FOLDER, searchTemplates} from '../catalog';
import {CommandLine} from '../CopyButton';
import {templateHref} from '../routes';
import {templates, templatesById} from '../templateRegistry';
import type {TemplateEntry} from '../templateRegistry';
import {Thumb, ThumbImage} from '../Thumb';

const STARTERS = [
  'storefront-browse',
  'dashboard-executive-summary',
  'invoice-builder',
  'ai-chat-artifact',
  'mobile-store-aisle-finder',
  'venue-seat-picker',
];

const OPTION_COUNT = 30;

/** What the CLI will do with this destination. Mirrors its own path rules. */
function outcomeOf(template: TemplateEntry, destination: string) {
  const to = destination.trim();
  if (to === '') return 'Prints the source. Add a folder to write a file.';
  if (/^(\/|~|\.\.(\/|$))/.test(to)) return 'The CLI only writes inside your project folder.';
  if (/\.(tsx?|jsx?|[mc]js|s?css|json|md|html)$/.test(to)) {
    return (
      <>
        Writes <code>{to}</code>
      </>
    );
  }
  const file = template.kind === 'page' ? 'page.tsx' : `${template.id}.tsx`;
  return (
    <>
      Writes <code>{`${to.replace(/\/+$/, '')}/${file}`}</code>
    </>
  );
}

interface TemplatePickerProps {
  value: TemplateEntry;
  onChange: (template: TemplateEntry) => void;
}

function TemplatePicker({value, onChange}: TemplatePickerProps) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  // null while closed, when the field shows the chosen template.
  const [search, setSearch] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const isOpen = search !== null;

  const options = useMemo(() => {
    if (search === null) return [];
    if (search.trim() !== '') return searchTemplates(templates, search).slice(0, OPTION_COUNT);
    return STARTERS.map(id => templatesById.get(id)).filter(entry => entry !== undefined);
  }, [search]);

  const open = () => {
    if (isOpen) return;
    setSearch('');
    setActive(0);
  };
  const pick = (template: TemplateEntry | undefined) => {
    if (template) onChange(template);
    setSearch(null);
  };
  const move = (step: number) => {
    const next = (active + step + options.length) % options.length;
    setActive(next);
    listRef.current?.children[next]?.scrollIntoView({block: 'nearest'});
  };

  return (
    <div
      className="cli-picker"
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setSearch(null);
      }}>
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-label="Template"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={options[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder="Search templates"
        value={search ?? value.name}
        onClick={open}
        onChange={event => {
          setSearch(event.target.value);
          setActive(0);
        }}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!isOpen) open();
            else if (options.length > 0) move(event.key === 'ArrowDown' ? 1 : -1);
          } else if (event.key === 'Enter' && isOpen) {
            pick(options[active]);
          } else if (event.key === 'Escape') {
            setSearch(null);
          }
        }}
      />
      <ChevronsUpDownIcon size={15} strokeWidth={1.75} aria-hidden="true" />
      {isOpen ? (
        <div className="cli-options">
          {options.length === 0 ? <p>Nothing matches “{search.trim()}”.</p> : null}
          <ul ref={listRef} id={listId} role="listbox" aria-label="Templates">
            {options.map((template, index) => (
              <li
                key={template.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                onPointerMove={() => setActive(index)}
                // Keep focus in the field, so its blur does not close the list first.
                onPointerDown={event => event.preventDefault()}
                onClick={() => pick(template)}>
                <span className="mini-thumb">
                  <ThumbImage template={template} />
                </span>
                <strong>{template.name}</strong>
                <span>{template.category}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** Pick a template and a folder, and copy the command that puts one in the other. */
export function CliBuilder() {
  const folderId = useId();
  const [template, setTemplate] = useState(
    () => templatesById.get('storefront-browse') ?? templates[0],
  );
  const [folder, setFolder] = useState(DEFAULT_FOLDER);

  return (
    <div className="cli-builder">
      <a className="cli-preview" href={templateHref(template.id)} tabIndex={-1} aria-hidden="true">
        <Thumb key={template.id} template={template} isEager />
      </a>
      <div className="cli-fields">
        <div className="cli-field">
          <span aria-hidden="true">Template</span>
          <TemplatePicker value={template} onChange={setTemplate} />
        </div>
        <div className="cli-field">
          <label htmlFor={folderId}>Destination</label>
          <input
            id={folderId}
            type="text"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={folder}
            placeholder={DEFAULT_FOLDER}
            onChange={event => setFolder(event.target.value)}
          />
        </div>
        <a className="cli-open" href={templateHref(template.id)}>
          Open live preview
          <ArrowRightIcon size={14} strokeWidth={2} aria-hidden="true" />
        </a>
      </div>
      <div className="cli-output">
        <CommandLine command={cliCommand(template.id, folder)} name="the command" />
        <p aria-live="polite">{outcomeOf(template, folder)}</p>
      </div>
    </div>
  );
}

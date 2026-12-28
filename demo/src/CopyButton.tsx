import {CheckIcon, CopyIcon} from 'lucide-react';
import {useEffect, useState} from 'react';

async function copyText(text: string) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  // Plain-http hosts have no Clipboard API.
  const field = document.createElement('textarea');
  field.value = text;
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);
  field.select();
  const ok = document.execCommand('copy');
  field.remove();
  if (!ok) throw new Error('Copy was refused');
}

interface CopyButtonProps {
  /** The text, or a way to get it when it is not loaded yet. */
  text: string;
  label?: string;
  /** What a screen reader hears; say what is copied. */
  ariaLabel: string;
  className?: string;
  disabled?: boolean;
}

export function CopyButton({
  text,
  label = 'Copy',
  ariaLabel,
  className = 'site-copy',
  disabled,
}: CopyButtonProps) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (state === 'idle') return;
    const timer = setTimeout(() => setState('idle'), 1800);
    return () => clearTimeout(timer);
  }, [state]);

  useEffect(() => setState('idle'), [text]);

  const shown = state === 'copied' ? 'Copied' : state === 'failed' ? 'Can’t copy' : label;

  return (
    <button
      type="button"
      className={className}
      data-state={state}
      disabled={disabled}
      aria-label={state === 'copied' ? 'Copied' : ariaLabel}
      onClick={event => {
        event.preventDefault();
        event.stopPropagation();
        copyText(text).then(
          () => setState('copied'),
          () => setState('failed'),
        );
      }}>
      {state === 'copied' ? (
        <CheckIcon size={14} strokeWidth={2.25} aria-hidden="true" />
      ) : (
        <CopyIcon size={14} strokeWidth={1.75} aria-hidden="true" />
      )}
      <span aria-live="polite">{shown}</span>
    </button>
  );
}

/** One shell command with a copy button. */
export function CommandLine({command, name}: {command: string; name: string}) {
  return (
    <div className="site-command">
      <code>
        <span aria-hidden="true">$ </span>
        {command}
      </code>
      <CopyButton text={command} ariaLabel={`Copy ${name}`} />
    </div>
  );
}

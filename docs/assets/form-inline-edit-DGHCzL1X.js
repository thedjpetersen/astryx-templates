var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Inline Edit Form: workspace settings for Brightlake, a product analytics
 * tool. There is no Save button; every value is edited where it is read.
 *
 * Frame: Layout height="fill". A header holds the brand and breadcrumb; the
 * content region scrolls a 720px column of property cards; a 320px end panel
 * lists recent changes, newest first.
 *
 * Interaction contract:
 * - A value is a button. Click it, or focus it and press Enter, to edit in
 *   place. Up and Down move between values.
 * - Text rows: Enter saves, Esc cancels. The long text row saves on
 *   Cmd/Ctrl+Enter so Enter can add a line. Opening another row saves a valid
 *   edit; an invalid one stays open with its reason.
 * - Choices, switches and swatches save as soon as they change.
 * - Every save shows an undo toast and adds an entry to the change list. The
 *   toast, the entry, and Cmd/Ctrl+Z all undo.
 * - The template opens with the web address in edit mode.
 *
 * Responsive contract:
 * - >=1120px: settings column plus the change list panel.
 * - 640-1119px: the change list moves below the settings.
 * - <640px: labels stack above values, the pencil hint is always visible, and
 *   the toast spans the viewport.
 *
 * Container policy: one card per group, one row per property.
 * Fixture policy: fixed values and dates; new entries read "Just now".
 */

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {InputGroup, InputGroupText} from '@astryxdesign/core/InputGroup';
import {Kbd} from '@astryxdesign/core/Kbd';
import {
  Layout,
  LayoutContent,
  LayoutHeader,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {Heading} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {useClipboard, useHotkeys, useMediaQuery} from '@astryxdesign/core/hooks';
import {ArrowRightIcon, CheckIcon, CopyIcon, PencilIcon} from 'lucide-react';

// ============= FIXTURES =============

type TextField =
  | 'name'
  | 'slug'
  | 'description'
  | 'billingEmail'
  | 'supportEmail';
type ChoiceField = 'timezone' | 'currency' | 'retention' | 'weekStart';
type FieldId = TextField | ChoiceField | 'tint' | 'domainJoin';

const SAVED: Record<FieldId, string> = {
  name: 'Harborline Goods',
  slug: 'harborline',
  description:
    'Product analytics for the Harborline store and mobile apps. The growth team owns dashboards; ask in #analytics about event names.',
  tint: 'lagoon',
  billingEmail: 'finance@harborline.co',
  supportEmail: 'support@harborline.co',
  timezone: 'pt',
  weekStart: 'monday',
  currency: 'usd',
  retention: '24',
  domainJoin: 'on',
};

const LABELS: Record<FieldId, string> = {
  name: 'Name',
  slug: 'Web address',
  description: 'Description',
  tint: 'Color',
  billingEmail: 'Invoices go to',
  supportEmail: 'Replies go to',
  timezone: 'Time zone',
  weekStart: 'Week starts on',
  currency: 'Currency',
  retention: 'Keep raw events for',
  domainJoin: 'Join by email domain',
};

const TINTS = [
  {id: 'lagoon', label: 'Lagoon', color: 'light-dark(#0B7285, #4CC3D9)'},
  {id: 'moss', label: 'Moss', color: 'light-dark(#3B7A3E, #84CC88)'},
  {id: 'ochre', label: 'Ochre', color: 'light-dark(#9A6700, #E6B450)'},
  {id: 'brick', label: 'Brick', color: 'light-dark(#B0413A, #F0938C)'},
  {id: 'dusk', label: 'Dusk', color: 'light-dark(#4B5BA8, #A3B0F2)'},
];

const OPTIONS: Record<ChoiceField, Array<{value: string; label: string}>> = {
  timezone: [
    {value: 'pt', label: 'Pacific Time (Los Angeles)'},
    {value: 'ct', label: 'Central Time (Chicago)'},
    {value: 'et', label: 'Eastern Time (New York)'},
    {value: 'gmt', label: 'Greenwich Mean Time (London)'},
    {value: 'cet', label: 'Central European Time (Berlin)'},
    {value: 'jst', label: 'Japan Standard Time (Tokyo)'},
  ],
  currency: [
    {value: 'usd', label: 'US dollar'},
    {value: 'eur', label: 'Euro'},
    {value: 'gbp', label: 'British pound'},
    {value: 'jpy', label: 'Japanese yen'},
  ],
  retention: [
    {value: '6', label: '6 months'},
    {value: '12', label: '12 months'},
    {value: '24', label: '24 months'},
    {value: '60', label: '5 years'},
  ],
  weekStart: [
    {value: 'sunday', label: 'Sunday'},
    {value: 'monday', label: 'Monday'},
  ],
};

const WORKSPACE_ID = 'wsp_7Kd2mQx94Lr';
const EDITOR = 'Imani Osei';
const TAKEN_SLUGS = ['acme', 'demo', 'admin'];
const EMAIL_PATTERN = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

/** What a stored value looks like in the change list. */
function display(field: FieldId, value: string): string {
  if (field === 'tint') {
    return TINTS.find(tint => tint.id === value)?.label ?? value;
  }
  if (field === 'domainJoin') return value === 'on' ? 'On' : 'Off';
  if (field in OPTIONS) {
    return (
      OPTIONS[field as ChoiceField].find(option => option.value === value)
        ?.label ?? value
    );
  }
  return value === '' ? 'Empty' : value;
}

function problemWith(field: TextField, value: string): string | null {
  const text = value.trim();
  if (field === 'name' && text === '') return 'A workspace needs a name.';
  if (field === 'slug') {
    if (text === '') return 'Enter an address.';
    if (!SLUG_PATTERN.test(text)) {
      return 'Use lowercase letters, numbers and hyphens.';
    }
    if (TAKEN_SLUGS.includes(text)) return \`\${text} is taken.\`;
  }
  if (
    (field === 'billingEmail' || field === 'supportEmail') &&
    !EMAIL_PATTERN.test(text)
  ) {
    return 'Enter a full address, like name@company.com.';
  }
  return null;
}

interface Change {
  id: number;
  field: FieldId;
  from: string;
  to: string;
  who: string;
  when: string;
  isUndone?: boolean;
}

const PAST_CHANGES: Change[] = [
  {
    id: 3,
    field: 'retention',
    from: '12',
    to: '24',
    who: 'Imani Osei',
    when: 'Jun 30',
  },
  {
    id: 2,
    field: 'billingEmail',
    from: 'hello@harborline.co',
    to: 'finance@harborline.co',
    who: 'Theo Lindqvist',
    when: 'Jun 12',
  },
  {
    id: 1,
    field: 'timezone',
    from: 'et',
    to: 'pt',
    who: 'Imani Osei',
    when: 'May 27',
  },
];

// ============= STYLES =============

/** Brand color, set on the root so StyleX rules can read it as a token. */
const BRAND_TOKENS = {
  '--lake-brand': 'light-dark(#0B7285, #4CC3D9)',
} as CSSProperties;

const PHONE = '@media (max-width: 639px)';
const TOUCH = '@media (hover: none)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const rise = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(12px)'},
  to: {opacity: 1, transform: 'translateY(0)'},
});

const settle = stylex.keyframes({
  '0%': {opacity: 0, transform: 'scale(0.8)'},
  '12%': {opacity: 1, transform: 'scale(1)'},
  '80%': {opacity: 1},
  '100%': {opacity: 0},
});

const styles = stylex.create({
  root: {height: '100dvh', width: '100%', fontSize: 14},
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    height: 56,
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
  },
  mark: {display: 'block', color: 'var(--lake-brand)', flexShrink: 0},
  brand: {fontWeight: 600},
  crumb: {color: 'var(--color-text-secondary)'},
  slash: {color: 'var(--color-border-emphasized)'},
  headerEnd: {marginInlineStart: 'auto'},

  column: {
    maxWidth: 720,
    marginInline: 'auto',
    boxSizing: 'border-box',
    paddingInline: {default: 'var(--spacing-6)', [PHONE]: 'var(--spacing-4)'},
    paddingBlockStart: {
      default: 'var(--spacing-8)',
      [PHONE]: 'var(--spacing-5)',
    },
    paddingBlockEnd: 104,
  },
  hero: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-4)',
    marginBlockEnd: 'var(--spacing-6)',
  },
  logo: (color: string) => ({
    display: 'grid',
    placeItems: 'center',
    width: 56,
    height: 56,
    flexShrink: 0,
    borderRadius: 'var(--radius-container)',
    backgroundColor: color,
    color: 'var(--color-background-card)',
    fontSize: 26,
    fontWeight: 700,
    transitionProperty: 'background-color',
    transitionDuration: '180ms',
  }),
  heroText: {minWidth: 0},
  title: {
    fontSize: 26,
    lineHeight: '32px',
    letterSpacing: '-0.02em',
    overflowWrap: 'anywhere',
  },
  heroUrl: {color: 'var(--color-text-secondary)', overflowWrap: 'anywhere'},

  group: {marginBlockEnd: 'var(--spacing-6)'},
  groupTitle: {
    marginBlockEnd: 'var(--spacing-2)',
    fontSize: 15,
    lineHeight: '22px',
    fontWeight: 600,
  },
  card: {
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--color-border)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-card)',
  },

  // Property row
  row: {
    display: 'grid',
    gridTemplateColumns: {
      default: '184px minmax(0, 1fr)',
      [PHONE]: 'minmax(0, 1fr)',
    },
    columnGap: 'var(--spacing-3)',
    alignItems: 'start',
    paddingBlockStart: {default: 6, [PHONE]: 10},
    paddingBlockEnd: {default: 6, [PHONE]: 4},
    paddingInlineStart: 'var(--spacing-4)',
    paddingInlineEnd: 6,
    borderTopWidth: {default: 1, ':first-child': 0},
    borderTopStyle: 'solid',
    borderTopColor: 'var(--color-border)',
  },
  label: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    minHeight: {default: 40, [PHONE]: 20},
    color: 'var(--color-text-secondary)',
  },
  saved: {
    display: 'inline-flex',
    color: 'var(--color-text-success)',
    animationName: settle,
    animationDuration: '1800ms',
    animationFillMode: 'both',
  },
  cell: {
    display: 'flex',
    alignItems: 'center',
    minHeight: 40,
    minWidth: 0,
    paddingInline: 10,
    marginInlineStart: {default: 0, [PHONE]: -10},
  },
  value: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 'var(--spacing-2)',
    width: {default: '100%', [PHONE]: 'calc(100% + 10px)'},
    minHeight: 40,
    boxSizing: 'border-box',
    marginInlineStart: {default: 0, [PHONE]: -10},
    marginBlockStart: {default: 0, [PHONE]: -4},
    paddingBlock: 9,
    paddingInline: 10,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: {
      default: 'transparent',
      ':hover': 'var(--color-overlay-hover)',
    },
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    lineHeight: '22px',
    textAlign: 'start',
    cursor: 'text',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
    outlineWidth: 2,
    outlineColor: 'var(--color-accent)',
    outlineOffset: -2,
    // The pencil hint follows hover and focus on the button itself.
    '--pencil': {
      default: '0',
      ':hover': '1',
      ':focus-visible': '1',
      [TOUCH]: '1',
      [PHONE]: '1',
    },
  },
  valueText: {flexGrow: 1, minWidth: 0, overflowWrap: 'anywhere'},
  valueQuiet: {color: 'var(--color-text-secondary)'},
  pencil: {
    display: 'inline-flex',
    flexShrink: 0,
    paddingBlockStart: 3,
    color: 'var(--color-text-secondary)',
    opacity: 'var(--pencil)',
    transitionProperty: 'opacity',
    transitionDuration: '120ms',
  },
  editor: {
    paddingInlineEnd: 10,
    paddingBlock: 2,
    marginBlockStart: {default: 0, [PHONE]: 4},
  },
  editorFoot: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 'var(--spacing-3)',
    rowGap: 'var(--spacing-2)',
    paddingBlock: 8,
  },
  editorNote: {
    flexGrow: 1,
    flexBasis: 160,
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },
  editorError: {color: 'var(--color-text-error)'},
  editorActions: {display: 'flex', alignItems: 'center', gap: 4},
  hintKeys: {display: {default: 'inline-flex', [PHONE]: 'none'}},
  // The ghost trigger pads its label; pull it back onto the value column.
  choice: {marginInlineStart: -12},
  mono: {
    fontFamily: 'var(--font-family-code)',
    fontSize: 13,
    overflowWrap: 'anywhere',
  },
  tintRow: {display: 'flex', gap: 6},
  tint: {
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    width: 28,
    height: 28,
    borderRadius: 'var(--radius-full)',
    color: 'var(--color-background-card)',
    cursor: 'pointer',
    outlineStyle: {default: 'none', ':has(:focus-visible)': 'solid'},
    outlineWidth: 2,
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  tintFill: (color: string) => ({backgroundColor: color}),
  tintInput: {
    position: 'absolute',
    inset: 0,
    margin: 0,
    opacity: 0,
    cursor: 'inherit',
  },
  spread: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
    width: '100%',
  },

  // Change list
  log: {padding: 'var(--spacing-5)'},
  logInline: {padding: 0},
  logList: {listStyle: 'none', margin: 0, padding: 0},
  entry: {
    position: 'relative',
    display: 'grid',
    gridTemplateColumns: '24px minmax(0, 1fr)',
    columnGap: 'var(--spacing-3)',
    paddingBlockEnd: 'var(--spacing-5)',
  },
  entryLine: {
    position: 'absolute',
    insetInlineStart: 11.5,
    insetBlockStart: 30,
    insetBlockEnd: 6,
    width: 1,
    backgroundColor: 'var(--color-border-emphasized)',
  },
  entryHead: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 'var(--spacing-2)',
    lineHeight: '24px',
  },
  entryField: {fontWeight: 600, minWidth: 0},
  entryWhen: {
    marginInlineStart: 'auto',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
    whiteSpace: 'nowrap',
  },
  entryDiff: {
    fontSize: 13,
    lineHeight: '19px',
    color: 'var(--color-text-secondary)',
    overflowWrap: 'anywhere',
  },
  entryArrow: {
    display: 'inline-block',
    verticalAlign: '-2px',
    marginInline: 6,
  },
  entryTo: {color: 'var(--color-text-primary)'},
  struck: {textDecorationLine: 'line-through'},
  entryUndo: {marginInlineStart: -10, marginBlockStart: 2},
  clamp: {
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: 3,
    overflow: 'hidden',
  },

  // Toast
  toastDock: {
    position: 'fixed',
    insetInline: 0,
    insetBlockEnd: {default: 'var(--spacing-5)', [PHONE]: 'var(--spacing-3)'},
    display: 'flex',
    justifyContent: 'center',
    paddingInline: 'var(--spacing-3)',
    pointerEvents: 'none',
    zIndex: 5,
  },
  toast: {
    pointerEvents: 'auto',
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    boxSizing: 'border-box',
    width: {default: 'auto', [PHONE]: '100%'},
    minHeight: 48,
    paddingInlineStart: 'var(--spacing-4)',
    paddingInlineEnd: 'var(--spacing-2)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-inverted)',
    color: 'var(--color-background-card)',
    boxShadow: 'var(--shadow-high)',
    animationName: {default: rise, [REDUCED]: 'none'},
    animationDuration: '200ms',
  },
  toastText: {flexGrow: 1},
  toastUndo: {
    height: 32,
    paddingInline: 'var(--spacing-3)',
    borderWidth: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: {
      default: 'transparent',
      ':hover': 'color-mix(in srgb, currentColor 14%, transparent)',
    },
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
    outlineWidth: 2,
    outlineColor: 'currentColor',
    outlineOffset: -2,
  },
});

// ============= PIECES =============

/** Brightlake mark: a horizon line and its reflection. */
function LakeMark({size}: {size: number}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true">
      <path d="M4 11a8 8 0 0 1 16 0H4Z" />
      <rect x="4" y="13.4" width="16" height="2.4" rx="1.2" opacity="0.75" />
      <rect x="7" y="17.4" width="10" height="2.4" rx="1.2" opacity="0.5" />
    </svg>
  );
}

function Row({
  field,
  label,
  isJustSaved,
  children,
}: {
  field: string;
  label: string;
  isJustSaved: boolean;
  children: ReactNode;
}) {
  return (
    <div data-row={field} {...stylex.props(styles.row)}>
      <div {...stylex.props(styles.label)}>
        {label}
        {isJustSaved && (
          <span aria-hidden="true" {...stylex.props(styles.saved)}>
            <Icon icon={CheckIcon} size="xsm" color="inherit" />
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

function ChangeList({
  changes,
  isInline,
  onUndo,
}: {
  changes: Change[];
  isInline: boolean;
  onUndo: (id: number) => void;
}) {
  return (
    <section
      aria-labelledby="recent-changes"
      {...stylex.props(styles.log, isInline && styles.logInline)}>
      <Heading level={2} id="recent-changes" xstyle={styles.groupTitle}>
        Recent changes
      </Heading>
      <ol {...stylex.props(styles.logList)}>
        {changes.map((change, index) => (
          <li key={change.id} {...stylex.props(styles.entry)}>
            {index < changes.length - 1 && (
              <span aria-hidden="true" {...stylex.props(styles.entryLine)} />
            )}
            <Avatar name={change.who} size={24} />
            <div>
              <div {...stylex.props(styles.entryHead)}>
                <span {...stylex.props(styles.entryField)}>
                  {LABELS[change.field]}
                </span>
                <span {...stylex.props(styles.entryWhen)}>
                  {change.isUndone ? 'Undone' : change.when}
                </span>
              </div>
              <div
                {...stylex.props(
                  styles.entryDiff,
                  styles.clamp,
                  change.isUndone && styles.struck,
                )}>
                {/* Long text would swamp the list, so only its new value. */}
                {change.field !== 'description' && (
                  <>
                    {display(change.field, change.from)}
                    <span {...stylex.props(styles.entryArrow)}>
                      <Icon icon={ArrowRightIcon} size="xsm" label="to" />
                    </span>
                  </>
                )}
                <span
                  {...stylex.props(!change.isUndone && styles.entryTo)}>
                  {display(change.field, change.to)}
                </span>
              </div>
              {change.when === 'Just now' && !change.isUndone && (
                <div {...stylex.props(styles.entryUndo)}>
                  <Button
                    label={\`Undo \${LABELS[change.field].toLowerCase()} change\`}
                    variant="ghost"
                    size="sm"
                    onClick={() => onUndo(change.id)}>
                    Undo
                  </Button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ============= PAGE =============

export default function FormInlineEditTemplate() {
  const [values, setValues] = useState(SAVED);
  const [editing, setEditing] = useState<{
    field: TextField;
    draft: string;
  } | null>({field: 'slug', draft: SAVED.slug});
  const [showsProblem, setShowsProblem] = useState(false);
  const [changes, setChanges] = useState(PAST_CHANGES);
  const [toast, setToast] = useState<{id: number; text: string} | null>(null);
  const [justSaved, setJustSaved] = useState<{field: FieldId; at: number}>();
  const columnRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(4);
  const {copy, isCopied} = useClipboard({announce: 'Workspace ID copied'});
  const hasPanel = useMediaQuery('(min-width: 1120px)');

  useEffect(() => {
    if (toast === null) return undefined;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  const save = (field: FieldId, to: string) => {
    const from = values[field];
    if (from === to) return;
    const id = nextId.current;
    nextId.current += 1;
    setValues(current => ({...current, [field]: to}));
    setChanges(current => [
      {id, field, from, to, who: EDITOR, when: 'Just now'},
      ...current,
    ]);
    setToast({id, text: \`\${LABELS[field]} changed\`});
    setJustSaved({field, at: id});
  };

  const undo = (id: number) => {
    const change = changes.find(item => item.id === id);
    if (!change || change.isUndone) return;
    setValues(current => ({...current, [change.field]: change.from}));
    setChanges(current =>
      current.map(item => (item.id === id ? {...item, isUndone: true} : item)),
    );
    setToast(null);
  };

  useHotkeys([
    {
      keys: 'mod+z',
      onPress: event => {
        const last = changes.find(
          change => change.when === 'Just now' && !change.isUndone,
        );
        if (last) {
          event.preventDefault();
          undo(last.id);
        }
      },
    },
  ]);

  /** Put focus back on the value the person was editing. */
  const focusValue = (field: TextField) =>
    requestAnimationFrame(() =>
      columnRef.current
        ?.querySelector<HTMLElement>(\`[data-row="\${field}"] [data-value]\`)
        ?.focus(),
    );

  /** Saves the open row. Returns false if its value is not valid. */
  const commit = (): boolean => {
    if (editing === null) return true;
    if (problemWith(editing.field, editing.draft) !== null) {
      setShowsProblem(true);
      return false;
    }
    save(editing.field, editing.draft.trim());
    setEditing(null);
    setShowsProblem(false);
    return true;
  };

  const cancel = () => {
    if (editing === null) return;
    focusValue(editing.field);
    setEditing(null);
    setShowsProblem(false);
  };

  const open = (field: TextField) => {
    if (!commit()) {
      // Send focus back to the row that still needs fixing.
      columnRef.current
        ?.querySelector<HTMLElement>(
          \`[data-row="\${editing?.field}"] :is(input, textarea)\`,
        )
        ?.focus();
      return;
    }
    setEditing({field, draft: values[field]});
  };

  /** Up and Down walk the values the way a property inspector does. */
  const onColumnKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const target = event.target as HTMLElement;
    if (!target.hasAttribute('data-value')) return;
    const all = [
      ...event.currentTarget.querySelectorAll<HTMLElement>('[data-value]'),
    ];
    const next =
      all[all.indexOf(target) + (event.key === 'ArrowDown' ? 1 : -1)];
    if (next) {
      event.preventDefault();
      next.focus();
    }
  };

  const isSaved = (field: FieldId) => justSaved?.field === field;

  const textRow = (field: TextField, note?: string) => {
    const isEditing = editing?.field === field;
    const isLong = field === 'description';
    const problem =
      isEditing && showsProblem ? problemWith(field, editing.draft) : null;
    const onKeyDown = (
      event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        cancel();
      } else if (
        event.key === 'Enter' &&
        (!isLong || event.metaKey || event.ctrlKey)
      ) {
        event.preventDefault();
        if (commit()) focusValue(field);
      }
    };
    const shared = {
      label: LABELS[field],
      isLabelHidden: true,
      hasAutoFocus: true,
      value: isEditing ? editing.draft : '',
      onChange: (draft: string) => {
        setEditing({field, draft});
        setShowsProblem(false);
      },
      onKeyDown,
      status: problem ? ({type: 'error'} as const) : undefined,
    };
    return (
      <Row
        key={isSaved(field) ? \`\${field}-\${justSaved?.at}\` : field}
        field={field}
        label={LABELS[field]}
        isJustSaved={isSaved(field) && !isEditing}>
        {isEditing ? (
          <div {...stylex.props(styles.editor)}>
            {field === 'slug' ? (
              <InputGroup label={LABELS.slug} isLabelHidden size="lg">
                <InputGroupText>brightlake.io/</InputGroupText>
                <TextInput {...shared} />
              </InputGroup>
            ) : isLong ? (
              <TextArea {...shared} rows={3} />
            ) : (
              <TextInput {...shared} size="lg" />
            )}
            <div {...stylex.props(styles.editorFoot)}>
              <span
                role={problem ? 'alert' : undefined}
                {...stylex.props(
                  styles.editorNote,
                  problem !== null && styles.editorError,
                )}>
                {problem ?? note}
              </span>
              <span {...stylex.props(styles.editorActions)}>
                <span {...stylex.props(styles.hintKeys)}>
                  <Kbd keys="esc" />
                </span>
                <Button
                  label="Cancel"
                  variant="ghost"
                  size="sm"
                  onClick={cancel}
                />
                <span {...stylex.props(styles.hintKeys)}>
                  <Kbd keys={isLong ? 'mod+enter' : 'enter'} />
                </span>
                <Button
                  label="Save"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    if (commit()) focusValue(field);
                  }}
                />
              </span>
            </div>
          </div>
        ) : (
          <button
            type="button"
            data-value=""
            aria-label={\`Edit \${LABELS[field].toLowerCase()}, \${display(field, values[field])}\`}
            onClick={() => open(field)}
            {...stylex.props(styles.value)}>
            <span
              {...stylex.props(
                styles.valueText,
                values[field] === '' && styles.valueQuiet,
              )}>
              {field === 'slug' && (
                <span {...stylex.props(styles.valueQuiet)}>brightlake.io/</span>
              )}
              {values[field] || 'Add a description'}
            </span>
            <span aria-hidden="true" {...stylex.props(styles.pencil)}>
              <Icon icon={PencilIcon} size="xsm" color="inherit" />
            </span>
          </button>
        )}
      </Row>
    );
  };

  const choiceRow = (field: Exclude<ChoiceField, 'weekStart'>) => (
    <Row
      key={isSaved(field) ? \`\${field}-\${justSaved?.at}\` : field}
      field={field}
      label={LABELS[field]}
      isJustSaved={isSaved(field)}>
      <div {...stylex.props(styles.cell)}>
        <div {...stylex.props(styles.choice)}>
          <Selector
            label={LABELS[field]}
            isLabelHidden
            variant="ghost"
            placement="below"
            controlStyle={{fontWeight: 400}}
            options={OPTIONS[field]}
            value={values[field]}
            onChange={value => save(field, value)}
          />
        </div>
      </div>
    </Row>
  );

  const tint = TINTS.find(item => item.id === values.tint) ?? TINTS[0];
  const changeList = (isInline: boolean) => (
    <ChangeList changes={changes} isInline={isInline} onUndo={undo} />
  );

  return (
    <div style={BRAND_TOKENS} {...stylex.props(styles.root)}>
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <div {...stylex.props(styles.header)}>
              <span {...stylex.props(styles.mark)}>
                <LakeMark size={24} />
              </span>
              <span {...stylex.props(styles.brand)}>Brightlake</span>
              <span aria-hidden="true" {...stylex.props(styles.slash)}>
                /
              </span>
              <span {...stylex.props(styles.crumb)}>Settings</span>
              <span {...stylex.props(styles.headerEnd)}>
                <Avatar name={EDITOR} size={32} />
              </span>
            </div>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0} role="main">
            <div
              ref={columnRef}
              onKeyDown={onColumnKeyDown}
              {...stylex.props(styles.column)}>
              <div {...stylex.props(styles.hero)}>
                <span {...stylex.props(styles.logo(tint.color))}>
                  {values.name[0]?.toUpperCase()}
                </span>
                <div {...stylex.props(styles.heroText)}>
                  <Heading level={1} xstyle={styles.title}>
                    {values.name}
                  </Heading>
                  <span {...stylex.props(styles.heroUrl)}>
                    brightlake.io/{values.slug}
                  </span>
                </div>
              </div>

              <section aria-labelledby="group-general" {...stylex.props(styles.group)}>
                <Heading
                  level={2}
                  id="group-general"
                  xstyle={styles.groupTitle}>
                  General
                </Heading>
                <div {...stylex.props(styles.card)}>
                  {textRow('name', 'Shown in invites and email reports.')}
                  {textRow('slug', 'Links to the old address will stop working.')}
                  {textRow('description', 'Shown when people switch workspace.')}
                  <Row
                    key={isSaved('tint') ? \`tint-\${justSaved?.at}\` : 'tint'}
                    field="tint"
                    label={LABELS.tint}
                    isJustSaved={isSaved('tint')}>
                    <div {...stylex.props(styles.cell)}>
                      <div
                        role="radiogroup"
                        aria-label={LABELS.tint}
                        {...stylex.props(styles.tintRow)}>
                        {TINTS.map(item => (
                          <label
                            key={item.id}
                            title={item.label}
                            {...stylex.props(
                              styles.tint,
                              styles.tintFill(item.color),
                            )}>
                            <input
                              type="radio"
                              name="workspace-tint"
                              aria-label={item.label}
                              checked={item.id === values.tint}
                              onChange={() => save('tint', item.id)}
                              {...stylex.props(styles.tintInput)}
                            />
                            {item.id === values.tint && (
                              <Icon icon={CheckIcon} size="xsm" color="inherit" />
                            )}
                          </label>
                        ))}
                      </div>
                    </div>
                  </Row>
                </div>
              </section>

              <section aria-labelledby="group-email" {...stylex.props(styles.group)}>
                <Heading level={2} id="group-email" xstyle={styles.groupTitle}>
                  Email
                </Heading>
                <div {...stylex.props(styles.card)}>
                  {textRow('billingEmail', 'Receipts and payment reminders too.')}
                  {textRow('supportEmail', 'Used on alerts and reports.')}
                  <Row
                    key={
                      isSaved('domainJoin')
                        ? \`join-\${justSaved?.at}\`
                        : 'domainJoin'
                    }
                    field="domainJoin"
                    label={LABELS.domainJoin}
                    isJustSaved={isSaved('domainJoin')}>
                    <div {...stylex.props(styles.cell)}>
                      <span {...stylex.props(styles.spread)}>
                        <span>Anyone with a harborline.co address</span>
                        <Switch
                          label={LABELS.domainJoin}
                          isLabelHidden
                          size="sm"
                          value={values.domainJoin === 'on'}
                          onChange={isOn =>
                            save('domainJoin', isOn ? 'on' : 'off')
                          }
                        />
                      </span>
                    </div>
                  </Row>
                </div>
              </section>

              <section aria-labelledby="group-reports" {...stylex.props(styles.group)}>
                <Heading
                  level={2}
                  id="group-reports"
                  xstyle={styles.groupTitle}>
                  Reports
                </Heading>
                <div {...stylex.props(styles.card)}>
                  {choiceRow('timezone')}
                  <Row
                    key={
                      isSaved('weekStart')
                        ? \`week-\${justSaved?.at}\`
                        : 'weekStart'
                    }
                    field="weekStart"
                    label={LABELS.weekStart}
                    isJustSaved={isSaved('weekStart')}>
                    <div {...stylex.props(styles.cell)}>
                      <SegmentedControl
                        label={LABELS.weekStart}
                        value={values.weekStart}
                        onChange={value => save('weekStart', value)}>
                        {OPTIONS.weekStart.map(option => (
                          <SegmentedControlItem key={option.value} {...option} />
                        ))}
                      </SegmentedControl>
                    </div>
                  </Row>
                  {choiceRow('currency')}
                  {choiceRow('retention')}
                </div>
              </section>

              <section aria-labelledby="group-account" {...stylex.props(styles.group)}>
                <Heading
                  level={2}
                  id="group-account"
                  xstyle={styles.groupTitle}>
                  Account
                </Heading>
                <div {...stylex.props(styles.card)}>
                  <Row field="plan" label="Plan" isJustSaved={false}>
                    <div {...stylex.props(styles.cell)}>
                      <span {...stylex.props(styles.spread)}>
                        <span>Team, 14 of 20 seats</span>
                        <Badge label="Renews Sep 1" variant="neutral" />
                      </span>
                    </div>
                  </Row>
                  <Row field="id" label="Workspace ID" isJustSaved={false}>
                    <div {...stylex.props(styles.cell)}>
                      <span {...stylex.props(styles.spread)}>
                        <span {...stylex.props(styles.mono)}>
                          {WORKSPACE_ID}
                        </span>
                        <IconButton
                          label={isCopied ? 'Copied' : 'Copy workspace ID'}
                          variant="ghost"
                          size="sm"
                          icon={
                            <Icon
                              icon={isCopied ? CheckIcon : CopyIcon}
                              size="sm"
                            />
                          }
                          onClick={() => void copy(WORKSPACE_ID)}
                        />
                      </span>
                    </div>
                  </Row>
                </div>
              </section>

              {!hasPanel && changeList(true)}
            </div>

            {toast && (
              <div {...stylex.props(styles.toastDock)}>
                <div key={toast.id} {...stylex.props(styles.toast)}>
                  <span {...stylex.props(styles.toastText)}>{toast.text}</span>
                  <button
                    type="button"
                    onClick={() => undo(toast.id)}
                    {...stylex.props(styles.toastUndo)}>
                    Undo
                  </button>
                </div>
              </div>
            )}
            <VisuallyHidden role="status">
              {toast ? \`\${toast.text}. Undo is available.\` : ''}
            </VisuallyHidden>
          </LayoutContent>
        }
        end={
          hasPanel ? (
            <LayoutPanel
              hasDivider
              padding={0}
              width={320}
              role="complementary"
              label="Recent changes">
              {changeList(false)}
            </LayoutPanel>
          ) : undefined
        }
      />
    </div>
  );
}
`;export{e as default};
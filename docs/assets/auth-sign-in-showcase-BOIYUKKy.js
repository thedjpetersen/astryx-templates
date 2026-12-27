var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Sign-in & Registration Showcase: the front door of Lumenroute, a fleet
 * dispatch console.
 *
 * Frame: a two-column split. The start column holds the brand, a 380px form
 * and the account switch; the end column is a brand panel of geometric route
 * art over one customer quote.
 *
 * Interaction contract:
 * - Four ways in, as tabs: passkey (the remembered account), password, email
 *   link with a six-digit code, and single sign-on by company domain. The
 *   email address carries across tabs.
 * - Registration has a live strength meter and rule list, then confirms the
 *   address with the same code step.
 * - Every path has a real failure: wrong password, wrong code, unknown
 *   domain, malformed email. Each names what to do next.
 * - The dashed "Demo" row fills in the fixture for the current step, so any
 *   path can be walked without reading the source. Delete it in production.
 *
 * Responsive contract:
 * - >=960px: form and brand panel side by side.
 * - <960px: the brand panel becomes a 128px art strip above the form and the
 *   quote is dropped. The form column never exceeds 380px.
 *
 * Fixture policy: fake accounts and codes; art is inline SVG; the one moving
 * dot stops under prefers-reduced-motion.
 */

import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {FormLayout} from '@astryxdesign/core/FormLayout';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VisuallyHidden} from '@astryxdesign/core/VisuallyHidden';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {
  ArrowLeftIcon,
  Building2Icon,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  FingerprintIcon,
  KeyRoundIcon,
  MailIcon,
} from 'lucide-react';

// ============= FIXTURES =============

type Method = 'passkey' | 'password' | 'email' | 'sso';
type View = 'sign-in' | 'register' | 'code' | 'reset' | 'done';

const ACCOUNT = {name: 'Ada Chen', email: 'ada.chen@lumenroute.com'};
/** An obviously fake password, printed on the Demo row. */
const DEMO_PASSWORD = 'Solar-Batteries-42';
const DEMO_CODE = '481093';
const CODE_LENGTH = 6;
const RESEND_SECONDS = 24;

const METHODS: Array<{id: Method; label: string; icon: typeof MailIcon}> = [
  {id: 'passkey', label: 'Passkey', icon: FingerprintIcon},
  {id: 'password', label: 'Password', icon: KeyRoundIcon},
  {id: 'email', label: 'Email link', icon: MailIcon},
  {id: 'sso', label: 'SSO', icon: Building2Icon},
];

const SSO_DOMAINS: Record<string, {company: string; provider: string}> = {
  'lumenroute.com': {company: 'Lumenroute', provider: 'Okta'},
  'harborvine.com': {company: 'Harbor & Vine', provider: 'Google Workspace'},
  'northhaul.co': {company: 'Northhaul Freight', provider: 'Microsoft Entra'},
};

const PASSWORD_RULES: Array<{label: string; test: (value: string) => boolean}> =
  [
    {label: '12 characters', test: value => value.length >= 12},
    {label: 'A capital letter', test: value => /[A-Z]/.test(value)},
    {label: 'A number', test: value => /\\d/.test(value)},
    {label: 'A symbol', test: value => /[^A-Za-z0-9]/.test(value)},
  ];
const STRENGTH = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];

const EMAIL_PATTERN = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;

const emailProblem = (email: string) =>
  EMAIL_PATTERN.test(email.trim())
    ? undefined
    : 'Enter a full address, like name@company.com.';

const cleanDomain = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/^https?:\\/\\//, '')
    .replace(/^.*@/, '')
    .replace(/\\/.*$/, '');

// ============= STYLES =============

/** Brand colors, set on the root so StyleX rules can read them as tokens. */
const BRAND_TOKENS = {
  '--lumen-brand': 'light-dark(#0B7A5B, #4FD9AC)',
  '--lumen-brand-soft':
    'light-dark(rgba(11, 122, 91, 0.08), rgba(79, 217, 172, 0.12))',
  // The panel stays green in both schemes and only drops in lightness.
  '--lumen-panel': 'light-dark(#0C4535, #0A2A21)',
  '--lumen-panel-1': 'light-dark(#125C47, #0F3B2E)',
  '--lumen-panel-2': 'light-dark(#1B7A5E, #15523F)',
  '--lumen-panel-3': 'light-dark(#3FA583, #26775C)',
  '--lumen-panel-ink': 'light-dark(#F4F0E2, #E9E6DA)',
  '--lumen-panel-pop': 'light-dark(#FFC24B, #F2B23C)',
} as CSSProperties;

const BRAND = 'var(--lumen-brand)';
const INK = 'var(--lumen-panel-ink)';
const NARROW = '@media (max-width: 959px)';
const REDUCED = '@media (prefers-reduced-motion: reduce)';

const enter = stylex.keyframes({
  from: {opacity: 0, transform: 'translateY(6px)'},
  to: {opacity: 1, transform: 'translateY(0)'},
});

const shake = stylex.keyframes({
  '0%, 100%': {transform: 'translateX(0)'},
  '20%': {transform: 'translateX(-8px)'},
  '45%': {transform: 'translateX(6px)'},
  '70%': {transform: 'translateX(-4px)'},
  '85%': {transform: 'translateX(2px)'},
});

const pulse = stylex.keyframes({
  '0%': {boxShadow: '0 0 0 0 var(--lumen-brand-soft)'},
  '50%': {boxShadow: '0 0 0 14px var(--lumen-brand-soft)'},
  '100%': {boxShadow: '0 0 0 0 var(--lumen-brand-soft)'},
});

const styles = stylex.create({
  root: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(480px, 1fr) minmax(0, 1.1fr)',
      [NARROW]: 'minmax(0, 1fr)',
    },
    gridTemplateRows: {default: 'minmax(0, 1fr)', [NARROW]: '128px 1fr'},
    minHeight: '100dvh',
    width: '100%',
    fontSize: 14,
    backgroundColor: 'var(--color-background-surface)',
  },
  formSide: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    boxSizing: 'border-box',
    paddingInline: {default: 'var(--spacing-8)', [NARROW]: 'var(--spacing-5)'},
    paddingBlock: {default: 'var(--spacing-6)', [NARROW]: 'var(--spacing-5)'},
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    fontSize: 15,
    fontWeight: 600,
  },
  mark: {display: 'block', color: BRAND},
  formWrap: {
    width: '100%',
    maxWidth: 380,
    marginInline: 'auto',
    // Top-anchored, so switching method never moves the title.
    paddingBlockStart: {
      default: 'clamp(40px, 13vh, 128px)',
      [NARROW]: 'var(--spacing-6)',
    },
  },
  title: {
    fontSize: 26,
    lineHeight: '32px',
    letterSpacing: '-0.02em',
    outline: 'none',
  },
  subtitle: {
    marginBlockStart: 6,
    marginBlockEnd: 'var(--spacing-6)',
    color: 'var(--color-text-secondary)',
    lineHeight: '21px',
  },
  strong: {color: 'var(--color-text-primary)', fontWeight: 600},

  // Method tabs
  methods: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: 'var(--spacing-2)',
    marginBlockEnd: 'var(--spacing-5)',
  },
  method: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 64,
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'transparent',
    boxShadow: {
      default: 'inset 0 0 0 1px var(--color-border-emphasized)',
      ':hover': 'inset 0 0 0 1px var(--color-text-secondary)',
    },
    color: 'var(--color-text-secondary)',
    fontFamily: 'inherit',
    fontSize: 13,
    lineHeight: '16px',
    fontWeight: 500,
    cursor: 'pointer',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
    outlineWidth: 2,
    outlineColor: 'var(--color-accent)',
    outlineOffset: 2,
  },
  methodOn: {
    backgroundColor: 'var(--lumen-brand-soft)',
    boxShadow: {
      default: \`inset 0 0 0 2px \${BRAND}\`,
      ':hover': \`inset 0 0 0 2px \${BRAND}\`,
    },
    color: 'var(--color-text-primary)',
  },
  body: {
    animationName: {default: enter, [REDUCED]: 'none'},
    animationDuration: '200ms',
    animationTimingFunction: 'ease-out',
  },
  shaken: {
    animationName: {default: shake, [REDUCED]: 'none'},
    animationDuration: '360ms',
  },
  submit: {marginBlockStart: 'var(--spacing-1)'},
  bannerGap: {marginBlockEnd: 'var(--spacing-4)'},

  // Passkey
  passkey: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 'var(--spacing-4)',
    marginBlockEnd: 'var(--spacing-4)',
    paddingBlock: 'var(--spacing-6)',
    paddingInline: 'var(--spacing-4)',
    borderRadius: 'var(--radius-container)',
    backgroundColor: 'var(--color-background-muted)',
  },
  sensor: {
    display: 'grid',
    placeItems: 'center',
    width: 72,
    height: 72,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-background-card)',
    color: BRAND,
    boxShadow: 'var(--shadow-low)',
  },
  sensorOn: {
    animationName: {default: pulse, [REDUCED]: 'none'},
    animationDuration: '1100ms',
    animationIterationCount: 'infinite',
  },
  account: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minWidth: 0,
  },
  accountName: {display: 'block', fontWeight: 600, lineHeight: '20px'},
  quiet: {
    display: 'block',
    fontSize: 13,
    lineHeight: '18px',
    color: 'var(--color-text-secondary)',
  },

  // Fields
  passwordRow: {position: 'relative'},
  reveal: {position: 'absolute', insetInlineEnd: 4, insetBlockEnd: 4},
  passwordControl: {paddingInlineEnd: 40},
  between: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-3)',
  },
  textButton: {
    padding: 0,
    borderWidth: 0,
    borderRadius: 4,
    backgroundColor: 'transparent',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 14,
    fontWeight: 600,
    textDecorationLine: 'underline',
    textDecorationColor: {
      default: 'var(--color-border-emphasized)',
      ':hover': 'currentColor',
    },
    textUnderlineOffset: 4,
    cursor: 'pointer',
    outlineStyle: {default: 'none', ':focus-visible': 'solid'},
    outlineWidth: 2,
    outlineColor: 'var(--color-accent)',
    outlineOffset: 3,
  },
  provider: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    minHeight: 60,
    paddingInline: 'var(--spacing-3)',
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--lumen-brand-soft)',
  },
  providerTile: {
    display: 'grid',
    placeItems: 'center',
    width: 36,
    height: 36,
    flexShrink: 0,
    borderRadius: 'var(--radius-inner)',
    backgroundColor: 'var(--color-background-card)',
    color: BRAND,
    fontWeight: 700,
  },
  strength: {marginBlockStart: 10},
  strengthBars: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 4,
  },
  strengthBar: {
    height: 4,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-border-emphasized)',
    transitionProperty: 'background-color',
    transitionDuration: '160ms',
  },
  barLow: {backgroundColor: 'var(--color-error)'},
  barMid: {backgroundColor: 'var(--color-warning)'},
  barHigh: {backgroundColor: BRAND},
  rules: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    rowGap: 2,
    listStyle: 'none',
    margin: 0,
    marginBlockStart: 10,
    padding: 0,
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
  },
  rule: {display: 'flex', alignItems: 'center', gap: 6},
  ruleMet: {color: 'var(--color-text-primary)'},
  ruleTick: {display: 'grid', placeItems: 'center', width: 14, height: 14},
  ruleTickMet: {color: BRAND},
  ruleDot: {
    width: 4,
    height: 4,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'currentColor',
  },

  // Code entry
  codeRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr)) 12px repeat(3, minmax(0, 1fr))',
    alignItems: 'center',
    gap: 'var(--spacing-2)',
  },
  codeDash: {
    height: 2,
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--color-border-emphasized)',
  },
  codeBox: {
    width: '100%',
    height: 56,
    boxSizing: 'border-box',
    padding: 0,
    borderWidth: 0,
    borderRadius: 'var(--radius-element)',
    backgroundColor: 'var(--color-background-card)',
    boxShadow: {
      default: 'inset 0 0 0 1px var(--color-border-emphasized)',
      ':focus': \`inset 0 0 0 2px \${BRAND}\`,
    },
    outline: 'none',
    color: 'var(--color-text-primary)',
    fontFamily: 'inherit',
    fontSize: 24,
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
    textAlign: 'center',
  },
  codeBoxBad: {
    boxShadow: {
      default: 'inset 0 0 0 2px var(--color-error)',
      ':focus': 'inset 0 0 0 2px var(--color-error)',
    },
  },
  codeNote: {
    minHeight: 20,
    marginBlockStart: 'var(--spacing-3)',
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-text-secondary)',
    fontVariantNumeric: 'tabular-nums',
  },
  codeError: {color: 'var(--color-text-error)'},
  back: {marginInlineStart: -12, marginBlockEnd: 'var(--spacing-3)'},

  // Demo row
  demo: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3)',
    marginBlockStart: 'var(--spacing-5)',
    minHeight: 44,
    paddingInlineStart: 'var(--spacing-3)',
    paddingInlineEnd: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'var(--color-border-emphasized)',
    borderRadius: 'var(--radius-element)',
    fontSize: 13,
    color: 'var(--color-text-secondary)',
  },
  demoValue: {
    flexGrow: 1,
    minWidth: 0,
    fontFamily: 'var(--font-family-code)',
    color: 'var(--color-text-primary)',
    overflowWrap: 'anywhere',
  },
  switchRow: {
    marginBlockStart: 'auto',
    paddingBlockStart: 'var(--spacing-8)',
    textAlign: 'center',
    color: 'var(--color-text-secondary)',
  },

  // Done
  doneMark: {
    display: 'grid',
    placeItems: 'center',
    width: 56,
    height: 56,
    marginBlockEnd: 'var(--spacing-5)',
    borderRadius: 'var(--radius-full)',
    backgroundColor: 'var(--lumen-brand-soft)',
    color: BRAND,
  },

  // Brand panel
  panel: {
    display: 'flex',
    flexDirection: 'column',
    order: {default: 1, [NARROW]: -1},
    minWidth: 0,
    overflow: 'hidden',
    margin: {default: 'var(--spacing-3)', [NARROW]: 0},
    borderRadius: {default: 'var(--radius-container)', [NARROW]: 0},
    backgroundColor: 'var(--lumen-panel)',
    color: INK,
  },
  art: {position: 'relative', flexGrow: 1, minHeight: 0},
  artSvg: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    display: 'block',
  },
  vehicle: {display: {default: 'inline', [REDUCED]: 'none'}},
  quote: {
    display: {default: 'block', [NARROW]: 'none'},
    margin: 0,
    paddingInline: 'var(--spacing-8)',
    paddingBlock: 'var(--spacing-8)',
  },
  quoteText: {
    margin: 0,
    maxWidth: 520,
    fontFamily: 'var(--font-family-heading)',
    fontSize: 22,
    lineHeight: '30px',
    fontWeight: 500,
    letterSpacing: '-0.01em',
    color: INK,
    textWrap: 'balance',
  },
  quoteBy: {
    marginBlockStart: 'var(--spacing-4)',
    fontSize: 14,
    lineHeight: '20px',
    color: INK,
  },
  quoteRole: {display: 'block', opacity: 0.76},
});

// ============= BRAND ART =============

function RouteMark() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      {...stylex.props(styles.mark)}>
      <path
        d="M5 19V10a4 4 0 0 1 4-4h2.5a4 4 0 0 1 4 4v4a4 4 0 0 0 3.5 4"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="5" cy="19" r="2.6" fill="currentColor" />
      <circle cx="19" cy="5.5" r="2.6" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

/**
 * One character per 100-unit tile. q/w/e/r are quarter discs centred on the
 * top-left, top-right, bottom-right and bottom-left corners; capitals are the
 * same shape one step darker. o is a disc, c concentric rings, s stripes.
 */
const TILES = [
  'Eq.Wso',
  '.Rwe.Q',
  'oEs.cW',
  'q.RE.r',
  'W.oq.s',
  '.cEw.E',
  'sR.Q.w',
  'E.w.oR',
];

const QUARTER: Record<string, string> = {
  q: 'M0 0H100A100 100 0 0 1 0 100Z',
  w: 'M100 0V100A100 100 0 0 1 0 0Z',
  e: 'M100 100H0A100 100 0 0 1 100 0Z',
  r: 'M0 100V0A100 100 0 0 1 100 100Z',
};

function Tile({kind}: {kind: string}): ReactNode {
  const quarter = QUARTER[kind.toLowerCase()];
  if (quarter) {
    return (
      <path
        d={quarter}
        fill={
          kind === kind.toLowerCase()
            ? 'var(--lumen-panel-2)'
            : 'var(--lumen-panel-1)'
        }
      />
    );
  }
  if (kind === 'o') {
    return <circle cx="50" cy="50" r="50" fill="var(--lumen-panel-1)" />;
  }
  if (kind === 'c') {
    return (
      <g fill="none" stroke="var(--lumen-panel-3)" strokeWidth="6">
        <circle cx="50" cy="50" r="44" />
        <circle cx="50" cy="50" r="28" />
        <circle cx="50" cy="50" r="12" />
      </g>
    );
  }
  if (kind === 's') {
    return (
      <g fill="var(--lumen-panel-1)">
        {[0, 25, 50, 75].map(y => (
          <rect key={y} x="0" y={y} width="100" height="12.5" />
        ))}
      </g>
    );
  }
  return null;
}

const ROUTE =
  'M50 840V600A50 50 0 0 1 100 550H200A50 50 0 0 0 250 500V400A50 50 0 0 1 300 350H400A50 50 0 0 0 450 300V200A50 50 0 0 1 500 150H640';
const STOPS = [
  {x: 50, y: 630},
  {x: 150, y: 550},
  {x: 250, y: 450},
  {x: 350, y: 350},
  {x: 450, y: 250},
];

function RouteArt({isStrip}: {isStrip: boolean}) {
  return (
    <svg
      viewBox={isStrip ? '0 300 600 200' : '0 0 600 800'}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      {...stylex.props(styles.artSvg)}>
      {TILES.map((row, y) =>
        [...row].map((kind, x) => (
          <g key={\`\${x}-\${y}\`} transform={\`translate(\${x * 100} \${y * 100})\`}>
            <Tile kind={kind} />
          </g>
        )),
      )}
      <path
        d={ROUTE}
        fill="none"
        stroke="var(--lumen-panel-ink)"
        strokeWidth="14"
        strokeLinecap="round"
      />
      {STOPS.map(stop => (
        <circle
          key={stop.y}
          cx={stop.x}
          cy={stop.y}
          r="13"
          fill="var(--lumen-panel)"
          stroke="var(--lumen-panel-ink)"
          strokeWidth="7"
        />
      ))}
      <circle
        r="12"
        fill="var(--lumen-panel-pop)"
        stroke="var(--lumen-panel)"
        strokeWidth="4"
        {...stylex.props(styles.vehicle)}>
        <animateMotion
          path={ROUTE}
          dur="14s"
          begin="-7.5s"
          repeatCount="indefinite"
        />
      </circle>
    </svg>
  );
}

// ============= FORM PIECES =============

function DemoRow({
  value,
  action,
  onUse,
}: {
  value: string;
  action: string;
  onUse: () => void;
}) {
  return (
    <div {...stylex.props(styles.demo)}>
      <span>Demo</span>
      <span {...stylex.props(styles.demoValue)}>{value}</span>
      <Button label={action} size="sm" variant="ghost" onClick={onUse} />
    </div>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  error,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  autoComplete: 'current-password' | 'new-password';
}) {
  const [isShown, setIsShown] = useState(false);
  return (
    <div>
      <div {...stylex.props(styles.passwordRow)}>
        <TextInput
          label={label}
          type={isShown ? 'text' : 'password'}
          size="lg"
          autoComplete={autoComplete}
          controlXstyle={styles.passwordControl}
          value={value}
          onChange={onChange}
        />
        <span {...stylex.props(styles.reveal)}>
          <IconButton
            label={isShown ? 'Hide password' : 'Show password'}
            variant="ghost"
            size="sm"
            icon={<Icon icon={isShown ? EyeOffIcon : EyeIcon} size="sm" />}
            onClick={() => setIsShown(!isShown)}
          />
        </span>
      </div>
      {error && (
        <div
          role="alert"
          {...stylex.props(styles.quiet, styles.codeError)}
          style={{marginTop: 6}}>
          {error}
        </div>
      )}
    </div>
  );
}

function StrengthBar({isOn, met}: {isOn: boolean; met: number}) {
  return (
    <span
      {...stylex.props(
        styles.strengthBar,
        isOn && styles.barLow,
        isOn && met > 1 && styles.barMid,
        isOn && met > 3 && styles.barHigh,
      )}
    />
  );
}

function StrengthMeter({password}: {password: string}) {
  const met = PASSWORD_RULES.filter(rule => rule.test(password)).length;
  return (
    <div {...stylex.props(styles.strength)}>
      <div aria-hidden="true" {...stylex.props(styles.strengthBars)}>
        {PASSWORD_RULES.map((rule, index) => (
          <StrengthBar key={rule.label} isOn={index < met} met={met} />
        ))}
      </div>
      <VisuallyHidden role="status">
        {password === '' ? '' : \`Password strength: \${STRENGTH[met]}\`}
      </VisuallyHidden>
      <ul {...stylex.props(styles.rules)}>
        {PASSWORD_RULES.map(rule => {
          const isMet = rule.test(password);
          return (
            <li
              key={rule.label}
              {...stylex.props(styles.rule, isMet && styles.ruleMet)}>
              <span
                {...stylex.props(
                  styles.ruleTick,
                  isMet && styles.ruleTickMet,
                )}>
                {isMet ? (
                  <Icon icon={CheckIcon} size="xsm" color="inherit" label="Met" />
                ) : (
                  <span {...stylex.props(styles.ruleDot)} />
                )}
              </span>
              {rule.label}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Six boxes, one value: typing advances, Backspace retreats, paste fills. */
function CodeInput({
  code,
  hasError,
  onChange,
}: {
  code: string;
  hasError: boolean;
  onChange: (code: string) => void;
}) {
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  const focusBox = (index: number) =>
    boxes.current[Math.max(0, Math.min(CODE_LENGTH - 1, index))]?.focus();

  useEffect(() => {
    if (code === '') boxes.current[0]?.focus();
  }, [code]);

  const type = (index: number, raw: string) => {
    const digits = raw.replace(/\\D/g, '');
    if (digits === '') return;
    // A box can receive its old digit plus the new one; keep the new one.
    const next =
      digits.length > 2
        ? digits.slice(0, CODE_LENGTH)
        : code.slice(0, index) + digits.slice(-1) + code.slice(index + 1);
    onChange(next);
    focusBox(digits.length > 2 ? next.length : index + 1);
  };

  const onKeyDown = (index: number, event: KeyboardEvent) => {
    if (event.key === 'Backspace') {
      event.preventDefault();
      const at = code[index] ? index : index - 1;
      if (at < 0) return;
      onChange(code.slice(0, at) + code.slice(at + 1));
      focusBox(at);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      focusBox(index - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      focusBox(Math.min(index + 1, code.length));
    }
  };

  const onPaste = (event: ClipboardEvent) => {
    const digits = event.clipboardData
      .getData('text')
      .replace(/\\D/g, '')
      .slice(0, CODE_LENGTH);
    if (digits === '') return;
    event.preventDefault();
    onChange(digits);
    focusBox(digits.length);
  };

  const box = (index: number) => (
    <input
      key={index}
      ref={node => {
        boxes.current[index] = node;
      }}
      type="text"
      inputMode="numeric"
      autoComplete={index === 0 ? 'one-time-code' : 'off'}
      aria-label={\`Digit \${index + 1} of \${CODE_LENGTH}\`}
      aria-invalid={hasError || undefined}
      value={code[index] ?? ''}
      onChange={event => type(index, event.target.value)}
      onKeyDown={event => onKeyDown(index, event)}
      onPaste={onPaste}
      onFocus={event => event.target.select()}
      {...stylex.props(styles.codeBox, hasError && styles.codeBoxBad)}
    />
  );

  return (
    <div
      role="group"
      aria-label="Six-digit code"
      {...stylex.props(styles.codeRow)}>
      {[0, 1, 2].map(box)}
      <span aria-hidden="true" {...stylex.props(styles.codeDash)} />
      {[3, 4, 5].map(box)}
    </div>
  );
}

// ============= PAGE =============

export default function AuthSignInShowcaseTemplate() {
  const [view, setView] = useState<View>('sign-in');
  const [codeFor, setCodeFor] = useState<'sign-in' | 'register'>('sign-in');
  const [method, setMethod] = useState<Method>('passkey');
  const [email, setEmail] = useState(ACCOUNT.email);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [domain, setDomain] = useState('');
  const [code, setCode] = useState('');
  const [isRemembered, setIsRemembered] = useState(true);
  const [hasAgreed, setHasAgreed] = useState(false);
  const [hasTried, setHasTried] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [failure, setFailure] = useState<'password' | 'code' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [resendIn, setResendIn] = useState(0);

  const pending = useRef<ReturnType<typeof setTimeout>>(undefined);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const isStrip = useMediaQuery('(max-width: 959px)');

  useEffect(() => () => clearTimeout(pending.current), []);

  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const timer = setTimeout(() => setResendIn(resendIn - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  /** Stands in for the network: runs the outcome after a short wait. */
  const wait = (then: () => void, ms = 900) => {
    setIsBusy(true);
    pending.current = setTimeout(() => {
      setIsBusy(false);
      then();
    }, ms);
  };

  const show = (next: View) => {
    clearTimeout(pending.current);
    setIsBusy(false);
    setView(next);
    setHasTried(false);
    setFailure(null);
    if (next !== 'code') requestAnimationFrame(() => titleRef.current?.focus());
  };

  const pickMethod = (next: Method) => {
    clearTimeout(pending.current);
    setIsBusy(false);
    setMethod(next);
    setHasTried(false);
    setFailure(null);
  };

  const sendCode = (reason: 'sign-in' | 'register') =>
    wait(() => {
      setCodeFor(reason);
      setCode('');
      setResendIn(RESEND_SECONDS);
      show('code');
    });

  const checkCode = (value: string) => {
    setCode(value);
    setFailure(null);
    if (value.length < CODE_LENGTH) return;
    wait(() => {
      if (value === DEMO_CODE) {
        show('done');
      } else {
        setFailure('code');
        setAttempt(count => count + 1);
        setCode('');
      }
    }, 700);
  };

  const match = SSO_DOMAINS[cleanDomain(domain)];
  const badEmail = hasTried ? emailProblem(email) : undefined;
  const isStrong = PASSWORD_RULES.every(rule => rule.test(password));

  const submitSignIn = (event: FormEvent) => {
    event.preventDefault();
    if (isBusy) return;
    if (method === 'passkey') {
      wait(() => show('done'), 1500);
      return;
    }
    setHasTried(true);
    if (method === 'password') {
      if (emailProblem(email) || password === '') return;
      setFailure(null);
      wait(() => {
        if (password === DEMO_PASSWORD) {
          show('done');
        } else {
          setFailure('password');
          setAttempt(count => count + 1);
        }
      });
    } else if (method === 'email') {
      if (!emailProblem(email)) sendCode('sign-in');
    } else if (match) {
      wait(() => show('done'), 1200);
    }
  };

  const submitRegister = (event: FormEvent) => {
    event.preventDefault();
    if (isBusy) return;
    setHasTried(true);
    if (name.trim() === '' || emailProblem(email) || !isStrong || !hasAgreed) {
      return;
    }
    sendCode('register');
  };

  const emailField = (label: string) => (
    <TextInput
      label={label}
      type="email"
      size="lg"
      autoComplete="email"
      placeholder="name@company.com"
      value={email}
      onChange={setEmail}
      status={badEmail ? {type: 'error', message: badEmail} : undefined}
    />
  );

  const submitButton = (label: string) => (
    <div {...stylex.props(styles.submit)}>
      <Button
        type="submit"
        label={label}
        variant="primary"
        size="lg"
        width="100%"
        isLoading={isBusy}
      />
    </div>
  );

  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step =
      event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const index = METHODS.findIndex(item => item.id === method);
    const next = METHODS[(index + step + METHODS.length) % METHODS.length];
    pickMethod(next.id);
    document.getElementById(\`method-\${next.id}\`)?.focus();
  };

  const methodBody: Record<Method, ReactNode> = {
    passkey: (
      <>
        <div {...stylex.props(styles.passkey)}>
          <span {...stylex.props(styles.sensor, isBusy && styles.sensorOn)}>
            <svg
              width="36"
              height="36"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              aria-hidden="true">
              <path d="M12 11v2.5c0 2.6-.6 4.8-1.6 6.8" />
              <path d="M8.6 12a3.4 3.4 0 0 1 6.8 0v1.5c0 2.4-.4 4.6-1.2 6.6" />
              <path d="M5.4 15.8c.3-1.2.4-2.4.4-3.8a6.2 6.2 0 0 1 12.4 0c0 1.9-.1 3.8-.5 5.6" />
              <path d="M3.2 10.4a9 9 0 0 1 15.2-4.8M20.7 9.6c.2.8.3 1.6.3 2.4" />
              <path d="M7.7 18.6c-.2.5-.4 1-.7 1.5" />
            </svg>
          </span>
          <div {...stylex.props(styles.account)}>
            <Avatar name={ACCOUNT.name} size={36} />
            <span>
              <span {...stylex.props(styles.accountName)}>{ACCOUNT.name}</span>
              <span {...stylex.props(styles.quiet)}>{ACCOUNT.email}</span>
            </span>
          </div>
        </div>
        <VisuallyHidden role="status">
          {isBusy ? 'Waiting for your fingerprint or face' : ''}
        </VisuallyHidden>
        {submitButton('Continue with passkey')}
      </>
    ),
    password: (
      <>
        {failure === 'password' && (
          <div {...stylex.props(styles.bannerGap)}>
            <Banner
              status="error"
              title="That password does not match"
              description="Try again, or use an email link."
            />
          </div>
        )}
        <FormLayout>
          {emailField('Email')}
          <PasswordField
            label="Password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            error={
              hasTried && password === '' ? 'Enter your password.' : undefined
            }
          />
          <div {...stylex.props(styles.between)}>
            <CheckboxInput
              label="Stay signed in"
              size="sm"
              value={isRemembered}
              onChange={setIsRemembered}
            />
            <button
              type="button"
              onClick={() => show('reset')}
              {...stylex.props(styles.textButton)}>
              Forgot password?
            </button>
          </div>
          {submitButton('Sign in')}
        </FormLayout>
        <DemoRow
          value={DEMO_PASSWORD}
          action="Fill in"
          onUse={() => {
            setEmail(ACCOUNT.email);
            setPassword(DEMO_PASSWORD);
            setFailure(null);
          }}
        />
      </>
    ),
    email: (
      <FormLayout>
        {emailField('Email')}
        <Text color="secondary">
          We send a link and a six-digit code. Use whichever is easier.
        </Text>
        {submitButton('Email me a link')}
      </FormLayout>
    ),
    sso: (
      <>
        <FormLayout>
          <TextInput
            label="Company domain"
            size="lg"
            autoComplete="off"
            placeholder="company.com"
            value={domain}
            onChange={value => {
              setDomain(value);
              setHasTried(false);
            }}
            status={
              hasTried && !match
                ? {
                    type: 'error',
                    message:
                      cleanDomain(domain) === ''
                        ? 'Enter your company domain.'
                        : \`No single sign-on for \${cleanDomain(domain)}. Check the spelling or use another method.\`,
                  }
                : undefined
            }
          />
          {match && (
            <div {...stylex.props(styles.provider)}>
              <span aria-hidden="true" {...stylex.props(styles.providerTile)}>
                {match.provider[0]}
              </span>
              <span role="status">
                <span {...stylex.props(styles.accountName)}>
                  {match.company}
                </span>
                <span {...stylex.props(styles.quiet)}>
                  Signs in with {match.provider}
                </span>
              </span>
            </div>
          )}
          {submitButton(
            match ? \`Continue with \${match.provider}\` : 'Continue',
          )}
        </FormLayout>
        <DemoRow
          value="harborvine.com"
          action="Fill in"
          onUse={() => {
            setDomain('harborvine.com');
            setHasTried(false);
          }}
        />
      </>
    ),
  };

  const heading = (title: string, subtitle?: ReactNode) => (
    <>
      <Heading ref={titleRef} level={1} tabIndex={-1} xstyle={styles.title}>
        {title}
      </Heading>
      <div {...stylex.props(styles.subtitle)}>{subtitle}</div>
    </>
  );

  const backButton = (label: string, onClick: () => void) => (
    <div {...stylex.props(styles.back)}>
      <Button
        label={label}
        variant="ghost"
        size="sm"
        icon={<Icon icon={ArrowLeftIcon} size="sm" />}
        onClick={onClick}
      />
    </div>
  );

  const signIn = (
    <>
      {heading('Sign in', 'Pick up where your shift left off.')}
      <div
        role="tablist"
        aria-label="Sign-in method"
        onKeyDown={onTabKeyDown}
        {...stylex.props(styles.methods)}>
        {METHODS.map(item => (
          <button
            key={item.id}
            id={\`method-\${item.id}\`}
            type="button"
            role="tab"
            aria-selected={item.id === method}
            aria-controls="method-panel"
            tabIndex={item.id === method ? 0 : -1}
            onClick={() => pickMethod(item.id)}
            {...stylex.props(
              styles.method,
              item.id === method && styles.methodOn,
            )}>
            <Icon icon={item.icon} size="sm" color="inherit" />
            {item.label}
          </button>
        ))}
      </div>
      <div
        key={\`\${method}-\${attempt}\`}
        id="method-panel"
        role="tabpanel"
        aria-labelledby={\`method-\${method}\`}
        {...stylex.props(styles.body, failure !== null && styles.shaken)}>
        <form noValidate onSubmit={submitSignIn}>
          {methodBody[method]}
        </form>
      </div>
    </>
  );

  const register = (
    <>
      {heading('Create your account', 'Free for the first 10 vehicles.')}
      <form noValidate onSubmit={submitRegister} {...stylex.props(styles.body)}>
        <FormLayout>
          <TextInput
            label="Full name"
            size="lg"
            autoComplete="name"
            value={name}
            onChange={setName}
            status={
              hasTried && name.trim() === ''
                ? {type: 'error', message: 'Enter your name.'}
                : undefined
            }
          />
          {emailField('Work email')}
          <div>
            <PasswordField
              label="Password"
              autoComplete="new-password"
              value={password}
              onChange={setPassword}
              error={
                hasTried && !isStrong
                  ? 'Meet all four rules to continue.'
                  : undefined
              }
            />
            <StrengthMeter password={password} />
          </div>
          <CheckboxInput
            label="I agree to the terms and privacy policy"
            size="sm"
            value={hasAgreed}
            onChange={setHasAgreed}
            status={
              hasTried && !hasAgreed
                ? {type: 'error', message: 'Agree to the terms to continue.'}
                : undefined
            }
          />
          {submitButton('Create account')}
        </FormLayout>
      </form>
    </>
  );

  const codeView = (
    <>
      {backButton('Back', () => show(codeFor))}
      {heading(
        'Check your email',
        <>
          We sent a link and a code to{' '}
          <span {...stylex.props(styles.strong)}>{email.trim()}</span>.
        </>,
      )}
      <div
        key={attempt}
        {...stylex.props(styles.body, failure === 'code' && styles.shaken)}>
        <CodeInput
          code={code}
          hasError={failure === 'code'}
          onChange={checkCode}
        />
        <div
          role="status"
          {...stylex.props(
            styles.codeNote,
            failure === 'code' && styles.codeError,
          )}>
          {isBusy
            ? 'Checking the code'
            : failure === 'code'
              ? 'That code did not work. Enter the newest one.'
              : resendIn > 0
                ? \`Send a new code in \${resendIn} seconds\`
                : ''}
        </div>
        {resendIn === 0 && !isBusy && (
          <button
            type="button"
            onClick={() => {
              setResendIn(RESEND_SECONDS);
              setFailure(null);
              setCode('');
            }}
            {...stylex.props(styles.textButton)}>
            Send a new code
          </button>
        )}
      </div>
      <DemoRow
        value={DEMO_CODE}
        action="Enter it"
        onUse={() => !isBusy && checkCode(DEMO_CODE)}
      />
    </>
  );

  const resetView = (
    <>
      {backButton('Back to sign in', () => show('sign-in'))}
      {heading(
        'Reset your password',
        'We email you a link and a code to get back in.',
      )}
      <form
        noValidate
        onSubmit={event => {
          event.preventDefault();
          setHasTried(true);
          if (!isBusy && !emailProblem(email)) sendCode('sign-in');
        }}
        {...stylex.props(styles.body)}>
        <FormLayout>
          {emailField('Email')}
          {submitButton('Send reset link')}
        </FormLayout>
      </form>
    </>
  );

  const doneView = (
    <>
      <span {...stylex.props(styles.doneMark)}>
        <Icon icon={CheckIcon} size="lg" color="inherit" />
      </span>
      {heading(
        codeFor === 'register' && name.trim() !== ''
          ? \`Welcome, \${name.trim().split(' ')[0]}\`
          : \`Welcome back, \${ACCOUNT.name.split(' ')[0]}\`,
        'You are signed in. The dispatch board opens here.',
      )}
      <Button
        label="Sign out"
        size="lg"
        onClick={() => {
          setPassword('');
          setCode('');
          setName('');
          setHasAgreed(false);
          setCodeFor('sign-in');
          setEmail(ACCOUNT.email);
          show('sign-in');
        }}
      />
    </>
  );

  const views: Record<View, ReactNode> = {
    'sign-in': signIn,
    register,
    code: codeView,
    reset: resetView,
    done: doneView,
  };

  return (
    <div style={BRAND_TOKENS} {...stylex.props(styles.root)}>
      <main {...stylex.props(styles.formSide)}>
        <div {...stylex.props(styles.brand)}>
          <RouteMark />
          Lumenroute
        </div>
        <div {...stylex.props(styles.formWrap)}>{views[view]}</div>
        <div {...stylex.props(styles.switchRow)}>
          {view === 'sign-in' && (
            <>
              New to Lumenroute?{' '}
              <button
                type="button"
                onClick={() => {
                  setEmail('');
                  setPassword('');
                  show('register');
                }}
                {...stylex.props(styles.textButton)}>
                Create an account
              </button>
            </>
          )}
          {view === 'register' && (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => {
                  setEmail(ACCOUNT.email);
                  setPassword('');
                  show('sign-in');
                }}
                {...stylex.props(styles.textButton)}>
                Sign in
              </button>
            </>
          )}
        </div>
      </main>
      <aside {...stylex.props(styles.panel)}>
        <div {...stylex.props(styles.art)}>
          <RouteArt isStrip={isStrip} />
        </div>
        <figure {...stylex.props(styles.quote)}>
          <blockquote {...stylex.props(styles.quoteText)}>
            Our drivers noticed before our managers did. Routes just stopped
            colliding.
          </blockquote>
          <figcaption {...stylex.props(styles.quoteBy)}>
            Maya Okafor
            <span {...stylex.props(styles.quoteRole)}>
              Fleet operations, Harbor & Vine
            </span>
          </figcaption>
        </figure>
      </aside>
    </div>
  );
}
`;export{e as default};
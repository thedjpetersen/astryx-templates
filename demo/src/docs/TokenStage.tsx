import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Divider} from '@astryxdesign/core/Divider';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useLayoutEffect, useRef, useState} from 'react';

import {AstryxMark} from '../SiteHeader';

/**
 * A small order screen made of real Astryx parts. Each element lists the color
 * tokens it is painted with, and lights up when `token` is one of them.
 */
export function TokenStage({token, value, use}: {token: string; value: string; use: string}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);

  useLayoutEffect(() => {
    // From the figure, so the stage itself counts: it is the page background.
    setCount(stageRef.current?.parentElement?.querySelectorAll('[data-lit]').length ?? 0);
  }, [token]);

  const paint = (...names: string[]) => {
    const tokens = names.map(name => `--color-${name}`);
    return {
      'data-tokens': tokens.join(' '),
      'data-lit': tokens.includes(token) ? '' : undefined,
    };
  };

  return (
    <figure className="token-lab">
      <div
        ref={stageRef}
        className="token-stage"
        aria-hidden="true"
        inert
        {...paint('background-body')}>
        <div className="token-stage-bar" {...paint('background-surface', 'border')}>
          <span className="token-stage-mark" {...paint('brand')}>
            <AstryxMark />
          </span>
          <strong {...paint('text-primary')}>Corner Shop</strong>
          <span className="token-stage-link" {...paint('text-accent')}>
            Orders
          </span>
          <span {...paint('text-secondary')}>Products</span>
          <span className="token-stage-tip" {...paint('background-inverted')}>
            3 new
          </span>
        </div>
        <div className="token-stage-body">
          <Card padding={4} {...paint('background-card', 'border')}>
            <div className="token-stage-row">
              <span {...paint('text-secondary')}>Sales today</span>
              <Badge variant="success" label="+12%" />
            </div>
            <strong className="token-stage-kpi" {...paint('text-primary')}>
              $4,280
            </strong>
            <div className="token-stage-meter" {...paint('background-muted')}>
              <i {...paint('accent')} />
            </div>
            <Divider {...paint('border')} />
            <div className="token-stage-row">
              <span {...paint('text-primary')}>Goal</span>
              <span {...paint('text-secondary')}>$6,000</span>
            </div>
          </Card>
          <Card padding={4} {...paint('background-card', 'border')}>
            <span className="token-stage-label" {...paint('text-secondary')}>
              Discount code
            </span>
            <div className="token-stage-field" {...paint('border-emphasized')}>
              <TextInput isLabelHidden label="Discount code" value="SPRING10" onChange={() => {}} />
            </div>
            <div className="token-stage-buttons">
              <span className="token-stage-button" {...paint('accent')}>
                <Button
                  variant="primary"
                  label="Apply"
                  children={<span {...paint('on-accent')}>Apply</span>}
                />
              </span>
              <span className="token-stage-button" {...paint('text-disabled')}>
                <Button isDisabled label="Disabled" />
              </span>
            </div>
          </Card>
          <div className="token-stage-menu" {...paint('background-popover')}>
            <span {...paint('text-primary')}>Newest first</span>
            <span className="token-stage-picked" {...paint('accent-muted')}>
              Largest first
            </span>
            <span {...paint('text-primary')}>Oldest first</span>
          </div>
        </div>
      </div>
      <figcaption aria-live="polite">
        <i style={{backgroundColor: `var(${token})`}} />
        <code>{token}</code>
        <span>{value}</span>
        <span>{use}</span>
        <em>
          {count} {count === 1 ? 'element' : 'elements'}
        </em>
      </figcaption>
    </figure>
  );
}

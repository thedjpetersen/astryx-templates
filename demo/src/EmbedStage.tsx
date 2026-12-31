import {Component, Suspense, useEffect, useState} from 'react';
import type {ReactNode} from 'react';
import {Theme} from '@astryxdesign/core/theme';

import {astryxTheme} from './astryxTheme.js';
import {CATALOG_ORDER} from './catalogOrder';
import {announceReady, onSchemeMessage, onThemeMessage} from './embedChannel';
import {applyScheme, isScheme} from './scheme';
import type {SchemePref} from './scheme';
import {hasTemplate, templateComponent} from './templateModules';
import {isThemeId, loadTheme} from './templateThemes';
import type {StageTheme, ThemeId} from './templateThemes';

const param = (name: string) => new URLSearchParams(window.location.search).get(name);

function ReadySignal() {
  useEffect(announceReady, []);
  return null;
}

/** A template that throws still reports in, so its preview shows this and not a loading state. */
class TemplateBoundary extends Component<{children: ReactNode}, {hasFailed: boolean}> {
  state = {hasFailed: false};

  static getDerivedStateFromError() {
    return {hasFailed: true};
  }

  render() {
    if (!this.state.hasFailed) return this.props.children;
    return (
      <>
        <p style={{padding: 24}}>This template didn’t load. Reload the page to try again.</p>
        <ReadySignal />
      </>
    );
  }
}

/**
 * One bare template with no gallery around it, for `?embed=1#<template-id>`.
 * Every preview in the gallery is an iframe of this page, so a template's media
 * queries, viewport units and fixed elements resolve against the frame it is
 * shown in. `&scheme=light|dark|system` sets light or dark and `&theme=butter`
 * the theme; the gallery can change both later without a reload. Without a
 * theme, a template is shown in its own (see `templateThemes.ts`).
 */
export function EmbedStage() {
  const requested = decodeURIComponent(window.location.hash.replace(/^#/, ''));
  const id = hasTemplate(requested) ? requested : CATALOG_ORDER[0][1][0];
  const Template = templateComponent(id);
  const [scheme, setScheme] = useState<SchemePref>(() => {
    const first = param('scheme');
    return isScheme(first) ? first : 'system';
  });
  const [themeId, setThemeId] = useState<ThemeId>(() => {
    const first = param('theme');
    return isThemeId(first) ? first : 'own';
  });
  const [stage, setStage] = useState<StageTheme | null>(null);
  const mode = stage?.onlyMode ?? scheme;

  useEffect(() => onSchemeMessage(setScheme), []);
  useEffect(() => onThemeMessage(setThemeId), []);
  useEffect(() => applyScheme(mode), [mode]);

  // The last theme stays up while the next one loads, or if it cannot.
  useEffect(() => {
    let isStale = false;
    loadTheme(id, themeId).then(
      next => {
        if (!isStale) setStage(next);
      },
      () => {
        if (!isStale) setStage(current => current ?? {theme: astryxTheme});
      },
    );
    return () => {
      isStale = true;
    };
  }, [id, themeId]);

  if (!stage) return null;
  return (
    <TemplateBoundary>
      <Suspense fallback={null}>
        <Theme theme={stage.theme} mode={mode}>
          <Template />
        </Theme>
        <ReadySignal />
      </Suspense>
    </TemplateBoundary>
  );
}

export default EmbedStage;

import {Component, Suspense, useEffect, useState} from 'react';
import type {ReactNode} from 'react';

import {CATALOG_ORDER} from './catalogOrder';
import {announceReady, onSchemeMessage} from './embedChannel';
import {applyScheme, isScheme} from './scheme';
import type {SchemePref} from './scheme';
import {hasTemplate, templateComponent} from './templateModules';
import {templateTheme} from './templateThemes';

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
 * shown in. `&scheme=light|dark|system` sets the theme; the gallery can change
 * it later without a reload. A template with a theme in `templateThemes.tsx` is
 * shown in it, and any other in the gallery's.
 */
export function EmbedStage() {
  const requested = decodeURIComponent(window.location.hash.replace(/^#/, ''));
  const id = hasTemplate(requested) ? requested : CATALOG_ORDER[0][1][0];
  const Template = templateComponent(id);
  const Themed = templateTheme(id);
  const [scheme, setScheme] = useState<SchemePref>(() => {
    const first = new URLSearchParams(window.location.search).get('scheme');
    return isScheme(first) ? first : 'system';
  });

  useEffect(
    () =>
      onSchemeMessage(next => {
        applyScheme(next);
        setScheme(next);
      }),
    [],
  );

  return (
    <TemplateBoundary>
      <Suspense fallback={null}>
        {Themed ? <Themed mode={scheme}><Template /></Themed> : <Template />}
        <ReadySignal />
      </Suspense>
    </TemplateBoundary>
  );
}

export default EmbedStage;

var e=`// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Shoebox: an unsorted camera roll that you empty one day at a time.
 *
 * Frame: one phone column. Title bar | scrolling photos | tab bar. In select
 * mode the tab bar is replaced by a tray holding the picked photos.
 *
 * Filing a photo moves it out of the roll and into an album, so the count in
 * the title goes down. Every day suggests an album; the button beside the date
 * files the whole day. Tap Select and slide a finger sideways to pick a run.
 *
 * Responsive contract: fills the screen up to 430px; wider than that the column
 * stays 430px and sits in the middle of the page. Sheets come up from the bottom.
 *
 * Container policy: photos run edge to edge with 2px gaps. No cards.
 *
 * Fixture policy: 33 unsorted and 14 filed photographs from public/images. Look-alikes
 * are one photograph reframed and re-exposed. No clocks or randomness.
 */

import {useEffect, useRef, useState, type CSSProperties, type PointerEvent} from 'react';

import * as stylex from '@stylexjs/stylex';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {TextInput} from '@astryxdesign/core/TextInput';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  FolderIcon,
  HeartIcon,
  ImagesIcon,
  PlusIcon,
  XIcon,
} from 'lucide-react';

// ============= PHOTOS =============

/** The photos live with the site, so the path follows wherever it is served from. */
function photo(rel: string): string {
  return \`\${import.meta.env.BASE_URL}images/\${rel}\`;
}

/** How one shot differs from the file: where it is framed, how close, how exposed. */
interface Look {
  x?: number;
  y?: number;
  zoom?: number;
  flip?: boolean;
  filter?: string;
}

interface Photo {
  id: string;
  name: string;
  src: string;
  /** Width over height of the file. */
  ratio: number;
  look: Look;
  /** Shots of the same moment share a set. */
  set?: string;
  album: string | null;
  loved: boolean;
  removed: boolean;
}

interface Day {
  id: string;
  date: string;
  place: string;
  suggest: string;
  photos: string[];
}

const DAYS: Day[] = [
  {id: 'jun28', date: 'Saturday, June 28', place: 'Ramona Falls', suggest: 'hikes', photos: []},
  {id: 'jun19', date: 'Thursday, June 19', place: 'Mom’s birthday', suggest: 'family', photos: []},
  {id: 'jun14', date: 'Saturday, June 14', place: 'Cannon Beach', suggest: 'coast', photos: []},
  {id: 'jun5', date: 'Thursday, June 5', place: 'Work', suggest: 'keep', photos: []},
  {id: 'may30', date: 'Friday, May 30', place: 'Lost Lake', suggest: 'camping', photos: []},
  {id: 'may17', date: 'Saturday, May 17', place: 'Home', suggest: 'biscuit', photos: []},
  {id: 'apr12', date: 'Saturday, April 12', place: 'Kyoto', suggest: 'keep', photos: []},
];

type Shot = [name: string, src: string, look?: Look, set?: string];

const SQUARE = ['smb/smb-omnichannel-cake.webp', 'catalog/media-album-vinyl.webp'];
const WIDE = [
  'catalog/scene-ocean-surf.webp',
  'catalog/life-kyoto-travel.webp',
  'catalog/life-cabin-retreat.webp',
  'catalog/shop-night-sky.webp',
  'catalog/media-river-forest.webp',
  'catalog/media-trail-runner.webp',
  'catalog/media-team-founders.webp',
  'catalog/life-studio-team.webp',
  'catalog/life-cinema-still.webp',
  'catalog/smb-bath-after.webp',
];
function ratioOf(src: string): number {
  if (SQUARE.includes(src)) return 1;
  return WIDE.includes(src) || src.startsWith('smb/') ? 16 / 9 : 4 / 3;
}

const SHOTS: Record<string, Shot[]> = {
  jun28: [
    ['Ramona Falls from the bridge', 'catalog/scene-waterfall-hike.webp', {x: 50}, 'falls'],
    ['Theo, way ahead of us', 'catalog/media-trail-runner.webp', {x: 74}],
    ['The falls, a step closer', 'catalog/scene-waterfall-hike.webp', {x: 54, y: 34, zoom: 1.5}, 'falls'],
    ['The falls, too bright', 'catalog/scene-waterfall-hike.webp', {x: 42, zoom: 1.12, filter: 'brightness(1.65) saturate(.7)'}, 'falls'],
    ['Sandy River, early', 'catalog/media-river-forest.webp', {x: 30}],
    ['The pack, finally broken in', 'catalog/ecom-backpack.webp', {x: 46}],
    ['Lunch when we got back', 'catalog/shop-healthy-bowl.webp', {x: 50}],
    ['Tacos on the way home', 'smb/smb-food-truck-catering.webp', {x: 46, y: 100, zoom: 1.1}],
  ],
  jun19: [
    ['Mom’s cake', 'smb/smb-omnichannel-cake.webp', {}],
    ['Before everyone sat down', 'smb/smb-catering-private-events.webp', {x: 50}, 'table'],
    ['The table, a bit dark', 'smb/smb-catering-private-events.webp', {x: 34, zoom: 1.25, filter: 'brightness(.62)'}, 'table'],
    ['Flowers from Aunt Bea', 'catalog/smb-plants-bouquet.webp', {x: 46}],
    ['Theo’s burst tomato pasta', 'catalog/life-recipe-pasta.webp', {x: 50}],
    ['The new kitchen', 'smb/smb-home-renovation-after.webp', {x: 50}],
  ],
  jun14: [
    ['The wave', 'catalog/scene-ocean-surf.webp', {x: 78}, 'wave'],
    ['A second later', 'catalog/scene-ocean-surf.webp', {x: 100, y: 60, zoom: 1.45}, 'wave'],
    ['The wave, last light', 'catalog/scene-ocean-surf.webp', {x: 62, zoom: 1.1, filter: 'brightness(.6) saturate(1.2)'}, 'wave'],
    ['Nina and Theo', 'catalog/smb-portrait-couple.webp', {x: 52}],
    ['Bakery before the drive', 'smb/smb-cafe-bakery-preorder.webp', {x: 40}],
  ],
  jun5: [['The studio table, mid-project', 'catalog/life-studio-team.webp', {x: 40}]],
  may30: [
    ['Stars over the lake', 'catalog/shop-night-sky.webp', {x: 56}],
    ['The cabin with the lights on', 'catalog/life-cabin-retreat.webp', {x: 74}],
    ['Hot tub after dark', 'smb/smb-spa-massage-studio.webp', {x: 48}],
    ['Camp pancakes', 'catalog/scene-pancakes-morning.webp', {x: 50}],
    ['Coffee in town', 'catalog/shop-artisan-cafe.webp', {x: 38}],
  ],
  may17: [
    ['Biscuit in the clover', 'catalog/scene-golden-puppy.webp', {x: 50}, 'clover'],
    ['Biscuit, a little closer', 'catalog/scene-golden-puppy.webp', {x: 54, y: 22, zoom: 1.7, filter: 'brightness(1.12)'}, 'clover'],
    ['The path is in', 'smb/smb-landscaping-lawn-care.webp', {x: 40}],
    ['Monstera, new leaf', 'catalog/smb-plants-monstera.webp', {x: 50}],
    ['Elm Street at five', 'smb/smb-real-estate-agent.webp', {x: 40}],
  ],
  apr12: [
    ['Higashiyama before the crowds', 'catalog/life-kyoto-travel.webp', {x: 50}],
    ['The record shop upstairs', 'smb/smb-bookshop-record-store.webp', {x: 50}],
    ['Last dinner', 'smb/smb-restaurant-bistro.webp', {x: 34}],
  ],
};

const PHOTOS: Photo[] = [];
for (const day of DAYS) {
  SHOTS[day.id].forEach(([name, src, look = {}, set], i) => {
    const id = \`\${day.id}-\${i}\`;
    day.photos.push(id);
    PHOTOS.push({id, name, src, ratio: ratioOf(src), look, set, album: null, loved: false, removed: false});
  });
}

/** Photos that were already filed, so albums have covers from the start. */
const FILED: [string, Shot][] = [
  ['hikes', ['The viaduct from the ridge', 'catalog/life-cinema-still.webp', {x: 60}]],
  ['hikes', ['Summit, ten past ten', 'catalog/ecom-fieldwatch.webp', {x: 44}]],
  ['hikes', ['Eagle Creek', 'catalog/media-river-forest.webp', {x: 58, y: 60, zoom: 1.35, flip: true}]],
  ['family', ['Aunt Bea in her studio', 'catalog/smb-portrait-editorial.webp', {x: 42}]],
  ['family', ['The cousins, plotting', 'catalog/media-team-founders.webp', {x: 50}]],
  ['family', ['Nina and Theo’s wedding', 'smb/smb-photographer-portfolio.webp', {x: 42}]],
  ['coast', ['Manzanita', 'catalog/scene-ocean-surf.webp', {x: 8, y: 20, zoom: 1.3, flip: true}]],
  ['coast', ['Haystack Rock in February', 'catalog/media-album-vinyl.webp', {}]],
  ['camping', ['Kettle on', 'catalog/ecom-pourover.webp', {x: 40}]],
  ['camping', ['Timothy Lake', 'catalog/shop-night-sky.webp', {x: 6, y: 80, zoom: 1.3, flip: true}]],
  ['biscuit', ['Bath day with Juno', 'smb/smb-pet-grooming-salon.webp', {x: 46}]],
  ['biscuit', ['Puppy class', 'catalog/scene-golden-puppy.webp', {x: 58, y: 40, zoom: 1.25, flip: true}]],
  ['keep', ['Tile we both liked', 'catalog/smb-bath-after.webp', {x: 40}]],
  ['keep', ['Lamp for the study', 'catalog/ecom-lamp-ceramic.webp', {x: 78}]],
];
FILED.forEach(([album, [name, src, look = {}]], i) => {
  PHOTOS.push({id: \`old-\${i}\`, name, src, ratio: ratioOf(src), look, album, loved: i % 5 === 0, removed: false});
});

interface Album {
  id: string;
  name: string;
}

const ALBUMS: Album[] = [
  {id: 'hikes', name: 'Hikes'},
  {id: 'family', name: 'Family'},
  {id: 'coast', name: 'The coast'},
  {id: 'camping', name: 'Camping'},
  {id: 'biscuit', name: 'Biscuit'},
  {id: 'keep', name: 'To remember'},
];

const SETS = [
  {id: 'falls', title: 'Ramona Falls', best: 'jun28-0', why: 'All of the falls, and the ferns aren’t blown out'},
  {id: 'wave', title: 'The wave', best: 'jun14-0', why: 'Caught the curl with the sun behind it'},
  {id: 'table', title: 'The birthday table', best: 'jun19-1', why: 'You can see the candles and the food'},
  {id: 'clover', title: 'Biscuit in the clover', best: 'may17-0', why: 'Ears, paws and all'},
];

// ============= PRINTS =============

/** One photograph, filling whatever box it is put in. Buttons around it carry the name. */
function Print({shot, alt = ''}: {shot: Photo; alt?: string}) {
  const {x = 50, y = 50, zoom = 1, flip = false, filter} = shot.look;
  const at = \`\${x}% \${y}%\`;
  return (
    <img
      src={photo(shot.src)}
      alt={alt}
      draggable={false}
      decoding="async"
      {...stylex.props(styles.print)}
      style={{objectPosition: at, transformOrigin: at, transform: \`scale(\${flip ? -zoom : zoom}, \${zoom})\`, filter}}
    />
  );
}

// ============= STATE =============

type Tab = 'roll' | 'alike' | 'albums';

const TABS: {id: Tab; name: string; icon: typeof ImagesIcon}[] = [
  {id: 'roll', name: 'Unsorted', icon: ImagesIcon},
  {id: 'alike', name: 'Look-alikes', icon: CopyIcon},
  {id: 'albums', name: 'Albums', icon: FolderIcon},
];

function plural(n: number, one: string, many = \`\${one}s\`) {
  return \`\${n} \${n === 1 ? one : many}\`;
}

/**
 * How each photo in a day of \`n\` sits on the 4-wide grid. The first is 2 by 2;
 * the next few are 2 wide, as many as it takes for the last row to come out full.
 */
function span(i: number, n: number): 'hero' | 'big' | 'wide' | 'one' {
  if (n === 1) return 'hero';
  if (n === 2) return 'big';
  if (i === 0) return 'big';
  const wides = (4 - ((n + 3) % 4)) % 4;
  return i <= wides ? 'wide' : 'one';
}

const TOKENS = {
  '--sb': 'light-dark(#1B4FD8, #8AABFF)',
  '--sb-on': 'light-dark(#FFFFFF, #0A1430)',
  '--sb-tint': 'light-dark(#E6EDFF, #1C2745)',
} as CSSProperties;

export default function MobileCameraRollOrganizer() {
  const [tab, setTab] = useState<Tab>('roll');
  const [photos, setPhotos] = useState(PHOTOS);
  const [albums, setAlbums] = useState(ALBUMS);
  const [keepers, setKeepers] = useState<Record<string, string>>(() => Object.fromEntries(SETS.map(s => [s.id, s.best])));
  const [reviewed, setReviewed] = useState<string[]>([]);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [leaving, setLeaving] = useState<string[]>([]);
  const [filing, setFiling] = useState<string[] | null>(null);
  const [newName, setNewName] = useState<string | null>(null);
  const [openAlbum, setOpenAlbum] = useState<string | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [toast, setToast] = useState<{text: string; undo?: () => void} | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const sweep = useRef<{adding: boolean; seen: Set<string>} | null>(null);

  const byId = new Map(photos.map(p => [p.id, p]));
  const inRoll = (id: string) => {
    const p = byId.get(id);
    return p !== undefined && p.album === null && !p.removed;
  };
  const days = DAYS.map(d => ({...d, photos: d.photos.filter(inRoll)})).filter(d => d.photos.length > 0);
  const unsorted = days.reduce((n, d) => n + d.photos.length, 0);
  const sets = SETS.map(s => ({...s, photos: photos.filter(p => p.set === s.id && !p.removed)})).filter(
    s => s.photos.length > 1 && !reviewed.includes(s.id),
  );
  const albumPhotos = (id: string) => photos.filter(p => p.album === id && !p.removed);

  useEffect(() => {
    if (leaving.length === 0) return;
    const t = window.setTimeout(() => setLeaving([]), 220);
    return () => window.clearTimeout(t);
  }, [leaving]);

  useEffect(() => {
    if (toast === null) return;
    const t = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const goTo = (next: Tab) => {
    setTab(next);
    setToast(null);
    setOpenAlbum(null);
    setSelecting(false);
    setPicked([]);
    setScrolled(false);
    scroller.current?.scrollTo({top: 0});
  };

  const file = (ids: string[], albumId: string, name = albums.find(a => a.id === albumId)?.name ?? '') => {
    const before = photos;
    setFiling(null);
    setNewName(null);
    setViewing(null);
    setLeaving(ids);
    window.setTimeout(() => {
      setPhotos(now => now.map(p => (ids.includes(p.id) ? {...p, album: albumId} : p)));
      setPicked([]);
      setSelecting(false);
      setToast({text: \`\${plural(ids.length, 'photo')} filed in \${name}\`, undo: () => setPhotos(before)});
    }, 180);
  };

  const createAlbum = () => {
    const name = (newName ?? '').trim();
    if (name === '' || filing === null) return;
    const id = \`new-\${albums.length}\`;
    setAlbums(now => [{id, name}, ...now]);
    file(filing, id, name);
  };

  const keepOne = (setId: string) => {
    const set = sets.find(s => s.id === setId);
    if (!set) return;
    const before = photos;
    const drop = set.photos.filter(p => p.id !== keepers[setId]).map(p => p.id);
    setPhotos(now => now.map(p => (drop.includes(p.id) ? {...p, removed: true} : p)));
    setToast({text: \`Kept one, deleted \${drop.length}\`, undo: () => setPhotos(before)});
  };

  const toggle = (id: string) => setPicked(now => (now.includes(id) ? now.filter(x => x !== id) : [...now, id]));

  const sweepOver = (e: PointerEvent) => {
    const run = sweep.current;
    if (!run) return;
    const tile = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-photo]');
    const id = tile?.getAttribute('data-photo');
    if (!id || run.seen.has(id)) return;
    run.seen.add(id);
    setPicked(now => (run.adding ? (now.includes(id) ? now : [...now, id]) : now.filter(x => x !== id)));
  };

  const startSweep = (e: PointerEvent) => {
    if (!selecting || e.button !== 0) return;
    const id = (e.target as Element).closest('[data-photo]')?.getAttribute('data-photo');
    if (!id) return;
    sweep.current = {adding: !picked.includes(id), seen: new Set([id])};
    toggle(id);
  };

  const album = albums.find(a => a.id === openAlbum);
  const viewed = viewing ? byId.get(viewing) : undefined;
  const reel = viewed ? (viewed.album === null ? days.flatMap(d => d.photos) : albumPhotos(viewed.album).map(p => p.id)) : [];
  const at = viewed ? reel.indexOf(viewed.id) : -1;
  const title = album ? album.name : TABS.find(t => t.id === tab)?.name ?? '';

  return (
    <div style={TOKENS} {...stylex.props(styles.page)}>
      <main {...stylex.props(styles.phone)}>
        <header {...stylex.props(styles.bar, scrolled && styles.barLine)}>
          {album ? (
            <IconButton label="Back to albums" variant="ghost" icon={<Icon icon={ChevronLeftIcon} />} style={TOUCH} onClick={() => setOpenAlbum(null)} />
          ) : (
            <BoxMark />
          )}
          <span {...stylex.props(styles.barTitle, scrolled && styles.barTitleOn)} aria-hidden="true">{title}</span>
          {tab === 'roll' && unsorted > 0 ? (
            <button
              type="button"
              {...stylex.props(styles.textButton)}
              onClick={() => {
                setSelecting(!selecting);
                setPicked([]);
              }}>
              {selecting ? 'Cancel' : 'Select'}
            </button>
          ) : (
            <span {...stylex.props(styles.barSpace)} />
          )}
        </header>

        <div ref={scroller} {...stylex.props(styles.scroll)} onScroll={e => setScrolled(e.currentTarget.scrollTop > 34)}>
          <div {...stylex.props(styles.titleBlock)}>
            <h1 {...stylex.props(styles.title)}>{title}</h1>
            <p {...stylex.props(styles.lede)}>
              {tab === 'roll' ? (unsorted === 0 ? 'Nothing left to sort' : \`\${plural(unsorted, 'photo')} from \${plural(days.length, 'day')}\`) : null}
              {tab === 'alike' ? (sets.length === 0 ? 'No near-copies left' : \`\${plural(sets.length, 'moment')} you shot more than once\`) : null}
              {tab === 'albums' ? (album ? plural(albumPhotos(album.id).length, 'photo') : plural(albums.length, 'album')) : null}
            </p>
          </div>

          {tab === 'roll' && unsorted === 0 ? (
            <Empty title="The box is empty" body="Every photo has a home. New ones will show up here." action="See your albums" onAction={() => goTo('albums')} />
          ) : null}

          {tab === 'roll' ? (
            <div
              {...stylex.props(selecting && styles.sweepable)}
              onPointerDown={startSweep}
              onPointerMove={sweepOver}
              onPointerUp={() => (sweep.current = null)}
              onPointerCancel={() => (sweep.current = null)}>
              {days.map(day => {
                const allPicked = day.photos.every(id => picked.includes(id));
                const suggestion = albums.find(a => a.id === day.suggest);
                return (
                  <section key={day.id} aria-label={day.date}>
                    <div {...stylex.props(styles.dayHead)}>
                      <div {...stylex.props(styles.dayText)}>
                        <h2 {...stylex.props(styles.dayPlace)}>{day.place}</h2>
                        <span {...stylex.props(styles.dayDate)}>{day.date}</span>
                      </div>
                      {selecting ? (
                        <button
                          type="button"
                          {...stylex.props(styles.dayFile)}
                          onClick={() => setPicked(now => (allPicked ? now.filter(id => !day.photos.includes(id)) : [...new Set([...now, ...day.photos])]))}>
                          {allPicked ? 'None' : 'All'}
                        </button>
                      ) : suggestion ? (
                        <button type="button" {...stylex.props(styles.dayFile)} aria-label={\`File all \${day.photos.length} in \${suggestion.name}\`} onClick={() => file(day.photos, suggestion.id)}>
                          <Icon icon={FolderIcon} size="sm" />
                          <span {...stylex.props(styles.dayFileName)}>{suggestion.name}</span>
                        </button>
                      ) : null}
                    </div>
                    <div {...stylex.props(styles.grid)}>
                      {day.photos.map((id, i) => {
                        const shot = byId.get(id);
                        if (!shot) return null;
                        const size = span(i, day.photos.length);
                        const on = picked.includes(id);
                        return (
                          <button
                            key={id}
                            type="button"
                            data-photo={id}
                            aria-label={shot.name}
                            aria-pressed={selecting ? on : undefined}
                            {...stylex.props(styles.tile, styles[size], leaving.includes(id) && styles.tileGone)}
                            onClick={e => {
                              if (!selecting) setViewing(id);
                              else if (e.detail === 0) toggle(id);
                            }}>
                            <span {...stylex.props(styles.tileArt, on && styles.tileArtOn)}><Print shot={shot} /></span>
                            {shot.loved ? <span {...stylex.props(styles.tileHeart)}><Icon icon={HeartIcon} size="xsm" fill="currentColor" /></span> : null}
                            {selecting ? <span {...stylex.props(styles.tick, on && styles.tickOn)}>{on ? <Icon icon={CheckIcon} size="xsm" strokeWidth={3} /> : null}</span> : null}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : null}

          {tab === 'alike' && sets.length === 0 ? (
            <Empty title="One of each" body="When you take several shots of the same thing, they’ll be grouped here so you can keep the best." action="Back to unsorted" onAction={() => goTo('roll')} />
          ) : null}

          {tab === 'alike'
            ? sets.map(set => {
                const keeper = set.photos.find(p => p.id === keepers[set.id]) ?? set.photos[0];
                const extra = set.photos.length - 1;
                return (
                  <section key={set.id} aria-label={set.title} {...stylex.props(styles.set)}>
                    <div {...stylex.props(styles.setStage)}><Print shot={keeper} alt={keeper.name} /></div>
                    <div {...stylex.props(styles.setStrip)} role="radiogroup" aria-label={\`Which \${set.title} photo to keep\`}>
                      {set.photos.map(p => {
                        const on = p.id === keeper.id;
                        return (
                          <button key={p.id} type="button" role="radio" aria-checked={on} aria-label={p.name} {...stylex.props(styles.setThumb, on && styles.setThumbOn)} onClick={() => setKeepers(now => ({...now, [set.id]: p.id}))}>
                            <Print shot={p} />
                          </button>
                        );
                      })}
                      <div {...stylex.props(styles.setText)}>
                        <h2 {...stylex.props(styles.setTitle)}>{set.title}</h2>
                        <span {...stylex.props(styles.setWhy)}>{keeper.id === set.best ? set.why : keeper.name}</span>
                      </div>
                    </div>
                    <div {...stylex.props(styles.setActions)}>
                      <Button label="Keep all" size="lg" style={TALL} onClick={() => {
                        setReviewed(now => [...now, set.id]);
                        setToast({text: \`Kept all \${set.photos.length}\`, undo: () => setReviewed(now => now.filter(x => x !== set.id))});
                      }} />
                      <button type="button" {...stylex.props(styles.primary)} onClick={() => keepOne(set.id)}>Keep this, delete {extra}</button>
                    </div>
                  </section>
                );
              })
            : null}

          {tab === 'albums' && !album ? (
            <div {...stylex.props(styles.albumGrid)}>
              {albums.map(a => {
                const inside = albumPhotos(a.id);
                const cover = inside.slice(-3).reverse();
                return (
                  <button key={a.id} type="button" {...stylex.props(styles.album)} onClick={() => setOpenAlbum(a.id)}>
                    <span {...stylex.props(styles.pile)}>
                      {cover.length === 0 ? <span {...stylex.props(styles.pileEmpty)}><Icon icon={ImagesIcon} /></span> : null}
                      {cover[2] ? <span {...stylex.props(styles.sheet, styles.sheetC)}><Print shot={cover[2]} /></span> : null}
                      {cover[1] ? <span {...stylex.props(styles.sheet, styles.sheetB)}><Print shot={cover[1]} /></span> : null}
                      {cover[0] ? <span {...stylex.props(styles.sheet)}><Print shot={cover[0]} /></span> : null}
                    </span>
                    <span {...stylex.props(styles.albumName)}>{a.name}</span>
                    <span {...stylex.props(styles.albumCount)}>{inside.length}</span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {album ? (
            <div {...stylex.props(styles.grid3)}>
              {albumPhotos(album.id).map(p => (
                <button key={p.id} type="button" aria-label={p.name} {...stylex.props(styles.tile)} onClick={() => setViewing(p.id)}>
                  <span {...stylex.props(styles.tileArt)}><Print shot={p} /></span>
                  {p.loved ? <span {...stylex.props(styles.tileHeart)}><Icon icon={HeartIcon} size="xsm" fill="currentColor" /></span> : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div role="status" aria-live="polite" {...stylex.props(styles.toastDock)}>
          {toast ? (
            <div {...stylex.props(styles.toast)}>
              <span {...stylex.props(styles.toastText)}>{toast.text}</span>
              {toast.undo ? <button type="button" {...stylex.props(styles.toastButton)} onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button> : null}
              <button type="button" aria-label="Dismiss" {...stylex.props(styles.toastButton, styles.toastClose)} onClick={() => setToast(null)}><Icon icon={XIcon} size="sm" /></button>
            </div>
          ) : null}
        </div>

        {selecting ? (
          <div {...stylex.props(styles.tray)}>
            <div {...stylex.props(styles.trayPile)} aria-hidden="true">
              {picked.length === 0 ? <span {...stylex.props(styles.trayBlank)} /> : null}
              {picked.slice(-3).map((id, i, all) => {
                const p = byId.get(id);
                const back = all.length - 1 - i;
                return p ? <span key={id} {...stylex.props(styles.trayShot, back === 1 && styles.trayShotB, back === 2 && styles.trayShotC)}><Print shot={p} /></span> : null;
              })}
            </div>
            <span {...stylex.props(styles.trayText)}>{picked.length === 0 ? 'Tap photos, or slide across a row' : \`\${picked.length} picked\`}</span>
            {picked.length > 0 ? <button type="button" {...stylex.props(styles.primary)} onClick={() => setFiling(picked)}>File</button> : null}
          </div>
        ) : (
          <nav aria-label="Sections" {...stylex.props(styles.tabs)}>
            {TABS.map(t => {
              const on = t.id === tab;
              const badge = t.id === 'alike' ? sets.length : 0;
              return (
                <button key={t.id} type="button" aria-current={on ? 'page' : undefined} {...stylex.props(styles.tab, on && styles.tabOn)} onClick={() => goTo(t.id)}>
                  <span {...stylex.props(styles.tabIcon)}>
                    <Icon icon={t.icon} size="lg" strokeWidth={on ? 2.2 : 1.8} />
                    {badge > 0 ? <span {...stylex.props(styles.tabBadge)}>{badge}</span> : null}
                  </span>
                  {t.name}
                </button>
              );
            })}
          </nav>
        )}

        {viewed ? (
          <div role="dialog" aria-modal="true" aria-label={viewed.name} {...stylex.props(styles.viewer)} onKeyDown={e => {
            if (e.key === 'Escape') setViewing(null);
            if (e.key === 'ArrowRight' && at < reel.length - 1) setViewing(reel[at + 1]);
            if (e.key === 'ArrowLeft' && at > 0) setViewing(reel[at - 1]);
          }}>
            <div {...stylex.props(styles.viewerBar)}>
              <button type="button" autoFocus aria-label="Close photo" {...stylex.props(styles.viewerButton)} onClick={() => setViewing(null)}><Icon icon={XIcon} /></button>
              <span {...stylex.props(styles.viewerCount)}>{at + 1} of {reel.length}</span>
              <button type="button" aria-label="Love this photo" aria-pressed={viewed.loved} {...stylex.props(styles.viewerButton, viewed.loved && styles.viewerLoved)} onClick={() => setPhotos(now => now.map(p => (p.id === viewed.id ? {...p, loved: !p.loved} : p)))}>
                <Icon icon={HeartIcon} fill={viewed.loved ? 'currentColor' : 'none'} />
              </button>
            </div>
            <div {...stylex.props(styles.viewerArt)}>
              <div key={viewed.id} {...stylex.props(styles.viewerFrame)} style={{aspectRatio: viewed.ratio}}><Print shot={viewed} alt={viewed.name} /></div>
            </div>
            <div {...stylex.props(styles.viewerFoot)}>
              <button type="button" aria-label="Previous photo" disabled={at <= 0} {...stylex.props(styles.viewerButton)} onClick={() => setViewing(reel[at - 1])}><Icon icon={ChevronLeftIcon} /></button>
              <span {...stylex.props(styles.viewerName)}>{viewed.name}</span>
              <button type="button" aria-label="Next photo" disabled={at >= reel.length - 1} {...stylex.props(styles.viewerButton)} onClick={() => setViewing(reel[at + 1])}><Icon icon={ChevronRightIcon} /></button>
            </div>
            <button type="button" {...stylex.props(styles.viewerFile)} onClick={() => setFiling([viewed.id])}>{viewed.album === null ? 'File in an album' : 'Move to another album'}</button>
          </div>
        ) : null}
      </main>

      <BottomSheet
        label="Choose an album"
        isOpen={filing !== null}
        onOpenChange={open => {
          if (!open) {
            setFiling(null);
            setNewName(null);
          }
        }}>
        <div style={TOKENS} {...stylex.props(styles.pick)}>
          <Heading level={2}>File {plural(filing?.length ?? 0, 'photo')}</Heading>
          {newName === null ? (
            <button type="button" {...stylex.props(styles.pickRow)} onClick={() => setNewName('')}>
              <span {...stylex.props(styles.pickThumb, styles.pickNew)}><Icon icon={PlusIcon} /></span>
              <span {...stylex.props(styles.pickName)}>New album</span>
            </button>
          ) : (
            <form {...stylex.props(styles.newForm)} onSubmit={e => { e.preventDefault(); createAlbum(); }}>
              <TextInput label="Album name" value={newName} onChange={setNewName} size="lg" hasAutoFocus placeholder="Summer at the lake" width="100%" />
              <button type="submit" disabled={newName.trim() === ''} {...stylex.props(styles.primary, newName.trim() === '' && styles.primaryOff)}>Create</button>
            </form>
          )}
          {albums.map(a => {
            const inside = albumPhotos(a.id);
            const cover = inside.at(-1);
            return (
              <button key={a.id} type="button" {...stylex.props(styles.pickRow)} onClick={() => filing && file(filing, a.id)}>
                <span {...stylex.props(styles.pickThumb)}>{cover ? <Print shot={cover} /> : null}</span>
                <span {...stylex.props(styles.pickName)}>{a.name}</span>
                <span {...stylex.props(styles.albumCount)}>{inside.length}</span>
              </button>
            );
          })}
        </div>
      </BottomSheet>
    </div>
  );
}

function BoxMark() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" role="img" aria-label="Shoebox" {...stylex.props(styles.mark)}>
      <path d="M8 9l3-6 9 3-1.200 3z" fill="currentColor" opacity=".45" />
      <path d="M13 9l6.500-5 5 5z" fill="currentColor" opacity=".7" />
      <path d="M2.500 9h25v5h-25z" fill="currentColor" />
      <path d="M4 15.500h22V25a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" fill="currentColor" />
      <rect x="11" y="18.500" width="8" height="4" rx="1" fill="var(--color-background-surface)" />
    </svg>
  );
}

function Empty({title, body, action, onAction}: {title: string; body: string; action: string; onAction: () => void}) {
  return (
    <div {...stylex.props(styles.empty)}>
      <svg width="132" height="96" viewBox="0 0 132 96" aria-hidden="true">
        <path d="M22 40h88v46a6 6 0 0 1-6 6H28a6 6 0 0 1-6-6z" fill="var(--sb)" />
        <path d="M22 40h88l-9 13H31z" fill="var(--sb-on)" opacity=".22" />
        <path d="M22 40L8 22h34l12 18zM110 40l14-18H90L78 40z" fill="var(--sb)" opacity=".5" />
        <rect x="54" y="64" width="24" height="12" rx="2" fill="var(--sb-on)" />
      </svg>
      <Heading level={2}>{title}</Heading>
      <p {...stylex.props(styles.emptyBody)}>{body}</p>
      <button type="button" {...stylex.props(styles.primary)} onClick={onAction}>{action}</button>
    </div>
  );
}

const TOUCH: CSSProperties = {width: 44, height: 44};
const TALL: CSSProperties = {height: 44};

const focus = {outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '2px'} as const;

const rise = stylex.keyframes({from: {opacity: 0, transform: 'translateY(12px)'}, to: {opacity: 1, transform: 'none'}});
const appear = stylex.keyframes({from: {opacity: 0}, to: {opacity: 1}});

const styles = stylex.create({
  page: {display: 'flex', justifyContent: 'center', height: '100dvh', overflow: 'hidden', backgroundColor: 'var(--color-background-body)', color: 'var(--color-text-primary)', fontFamily: 'var(--font-family-body)'},
  phone: {position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', maxWidth: '430px', height: '100%', overflow: 'hidden', backgroundColor: 'var(--color-background-surface)', boxShadow: {default: 'none', '@media (min-width: 480px)': '0 0 0 1px var(--color-border)'}},
  bar: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '52px', flexShrink: 0, paddingInline: '8px 4px', borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'transparent', transitionProperty: 'border-color', transitionDuration: '160ms'},
  barLine: {borderBottomColor: 'var(--color-border)'},
  barTitle: {position: 'absolute', left: '50%', transform: 'translateX(-50%)', fontSize: '17px', fontWeight: 600, opacity: 0, transitionProperty: 'opacity', transitionDuration: '160ms', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  barTitleOn: {opacity: 1},
  barSpace: {width: '44px'},
  mark: {color: 'var(--sb)', marginInlineStart: '8px'},
  textButton: {height: '44px', paddingInline: '14px', borderWidth: 0, backgroundColor: 'transparent', color: 'var(--sb)', fontSize: '17px', fontWeight: 600, cursor: 'pointer', borderRadius: 'var(--radius-element)', ...focus},
  scroll: {flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', paddingBottom: '20px', overscrollBehavior: 'contain', containerType: 'inline-size'},
  titleBlock: {paddingInline: '16px', paddingBottom: '2px'},
  title: {margin: 0, fontFamily: 'var(--font-family-heading)', fontSize: '34px', lineHeight: 1.12, fontWeight: 700, letterSpacing: '-0.02em'},
  lede: {margin: 0, marginTop: '2px', fontSize: '15px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  sweepable: {touchAction: 'pan-y', userSelect: 'none'},
  dayHead: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', paddingInline: '16px 8px', paddingTop: '16px', paddingBottom: '8px'},
  dayText: {display: 'flex', flexDirection: 'column', minWidth: 0},
  dayPlace: {margin: 0, fontSize: '19px', lineHeight: '24px', fontWeight: 650, letterSpacing: '-0.01em'},
  dayDate: {fontSize: '13px', color: 'var(--color-text-secondary)'},
  dayFile: {display: 'flex', alignItems: 'center', gap: '6px', height: '44px', minWidth: '44px', justifyContent: 'center', maxWidth: '180px', paddingInline: '10px', borderWidth: 0, backgroundColor: {default: 'transparent', ':active': 'var(--sb-tint)'}, borderRadius: 'var(--radius-element)', color: 'var(--sb)', fontSize: '15px', fontWeight: 600, cursor: 'pointer', flexShrink: 0, ...focus},
  dayFileName: {overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  grid: {display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gridAutoRows: 'calc((100cqw - 6px) / 4)', gridAutoFlow: 'dense', gap: '2px'},
  grid3: {display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '2px', paddingTop: '12px'},
  tile: {position: 'relative', aspectRatio: '1', padding: 0, borderWidth: 0, backgroundColor: 'var(--color-background-muted)', overflow: 'hidden', cursor: 'pointer', transitionProperty: 'opacity, transform', transitionDuration: '180ms', outline: {default: 'none', ':focus-visible': '3px solid var(--color-accent)'}, outlineOffset: '-3px'},
  tileGone: {opacity: 0, transform: {default: 'scale(0.7) translateY(20px)', '@media (prefers-reduced-motion: reduce)': 'none'}},
  one: {aspectRatio: 'auto'},
  wide: {gridColumn: 'span 2', aspectRatio: 'auto'},
  big: {gridColumn: 'span 2', gridRow: 'span 2', aspectRatio: 'auto'},
  hero: {gridColumn: 'span 4', gridRow: 'span 2', aspectRatio: 'auto'},
  tileArt: {position: 'absolute', inset: 0, overflow: 'hidden', transitionProperty: 'transform, border-radius', transitionDuration: '140ms'},
  tileArtOn: {transform: 'scale(0.86)', borderRadius: '8px'},
  print: {display: 'block', width: '100%', height: '100%', objectFit: 'cover', userSelect: 'none', pointerEvents: 'none'},
  tileHeart: {position: 'absolute', left: '7px', bottom: '6px', color: '#fff', display: 'flex', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.5))'},
  tick: {position: 'absolute', right: '6px', bottom: '6px', width: '22px', height: '22px', boxSizing: 'border-box', display: 'grid', placeItems: 'center', borderRadius: '50%', borderWidth: '2px', borderStyle: 'solid', borderColor: '#fff', backgroundColor: 'rgba(0,0,0,.34)', color: 'var(--sb-on)', boxShadow: '0 0 3px rgba(0,0,0,.35)'},
  tickOn: {backgroundColor: 'var(--sb)'},
  set: {paddingTop: '18px'},
  setStage: {height: '246px', overflow: 'hidden'},
  setStrip: {display: 'flex', alignItems: 'center', gap: '8px', paddingInline: '16px', paddingTop: '10px'},
  setThumb: {width: '48px', height: '48px', flexShrink: 0, padding: 0, borderWidth: 0, borderRadius: '8px', overflow: 'hidden', cursor: 'pointer', opacity: 0.62, ...focus},
  setThumbOn: {opacity: 1, boxShadow: '0 0 0 2px var(--color-background-surface), 0 0 0 4px var(--sb)'},
  setText: {display: 'flex', flexDirection: 'column', minWidth: 0, paddingInlineStart: '6px'},
  setTitle: {margin: 0, fontSize: '16px', lineHeight: '20px', fontWeight: 650},
  setWhy: {fontSize: '13px', lineHeight: '17px', color: 'var(--color-text-secondary)'},
  setActions: {display: 'flex', justifyContent: 'space-between', gap: '10px', paddingInline: '16px', paddingTop: '12px'},
  primary: {display: 'inline-flex', alignItems: 'center', justifyContent: 'center', height: '44px', paddingInline: '20px', flexShrink: 0, borderWidth: 0, borderRadius: 'var(--radius-full)', backgroundColor: 'var(--sb)', color: 'var(--sb-on)', fontSize: '16px', fontWeight: 600, cursor: 'pointer', transform: {default: 'none', ':active': 'scale(0.97)'}, transitionProperty: 'transform', transitionDuration: '120ms', ...focus},
  primaryOff: {opacity: 0.4, cursor: 'default'},
  albumGrid: {display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', columnGap: '20px', rowGap: '22px', paddingInline: '20px', paddingTop: '22px'},
  album: {display: 'grid', gridTemplateColumns: '1fr auto', columnGap: '8px', padding: 0, borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', textAlign: 'start', cursor: 'pointer', borderRadius: '10px', ...focus},
  pile: {position: 'relative', gridColumn: '1 / -1', aspectRatio: '1', marginBottom: '12px'},
  pileEmpty: {position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', borderRadius: '6px', backgroundColor: 'var(--color-background-muted)', color: 'var(--color-text-secondary)'},
  sheet: {position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: '4px', borderWidth: '4px', borderStyle: 'solid', borderColor: '#fff', boxShadow: '0 1px 5px rgba(0,0,0,.28)'},
  sheetB: {transform: 'rotate(3.5deg)'},
  sheetC: {transform: 'rotate(-4deg)'},
  albumName: {fontSize: '16px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
  albumCount: {fontSize: '15px', color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums'},
  toastDock: {position: 'relative', height: 0, zIndex: 3},
  toast: {position: 'absolute', bottom: '10px', insetInline: '12px', display: 'flex', alignItems: 'center', minHeight: '48px', paddingInlineStart: '16px', paddingInlineEnd: '4px', borderRadius: '14px', backgroundColor: 'var(--color-background-inverted)', color: 'var(--color-background-surface)', boxShadow: 'var(--shadow-high)', animationName: rise, animationDuration: {default: '220ms', '@media (prefers-reduced-motion: reduce)': '1ms'}},
  toastText: {flex: 1, fontSize: '15px', fontWeight: 500},
  toastButton: {height: '44px', minWidth: '44px', paddingInline: '12px', borderWidth: 0, backgroundColor: 'transparent', color: 'inherit', fontSize: '15px', fontWeight: 700, cursor: 'pointer', borderRadius: '10px', outline: {default: 'none', ':focus-visible': '2px solid currentColor'}, outlineOffset: '-4px'},
  toastClose: {display: 'grid', placeItems: 'center', paddingInline: 0, opacity: 0.7},
  tabs: {display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', flexShrink: 0, height: '66px', paddingBottom: '6px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  tab: {display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '3px', borderWidth: 0, backgroundColor: 'transparent', color: 'var(--color-text-secondary)', fontSize: '12px', fontWeight: 550, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid var(--color-accent)'}, outlineOffset: '-4px'},
  tabOn: {color: 'var(--sb)'},
  tabIcon: {position: 'relative', display: 'flex'},
  tabBadge: {position: 'absolute', top: '-4px', left: '15px', minWidth: '18px', height: '18px', boxSizing: 'border-box', paddingInline: '5px', borderRadius: '9px', backgroundColor: 'var(--sb)', color: 'var(--sb-on)', fontSize: '11px', lineHeight: '18px', fontWeight: 700, textAlign: 'center', boxShadow: '0 0 0 2px var(--color-background-surface)'},
  tray: {display: 'flex', alignItems: 'center', gap: '14px', flexShrink: 0, height: '72px', paddingInline: '16px', borderTopWidth: '1px', borderTopStyle: 'solid', borderTopColor: 'var(--color-border)'},
  trayPile: {position: 'relative', width: '46px', height: '46px', flexShrink: 0},
  trayBlank: {position: 'absolute', inset: '1px', borderRadius: '5px', borderWidth: '2px', borderStyle: 'dashed', borderColor: 'var(--color-border-emphasized)'},
  trayShot: {position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: '4px', borderWidth: '2px', borderStyle: 'solid', borderColor: '#fff', boxShadow: '0 1px 4px rgba(0,0,0,.3)', animationName: rise, animationDuration: '180ms'},
  trayShotB: {transform: 'rotate(8deg)'},
  trayShotC: {transform: 'rotate(-8deg)'},
  trayText: {flex: 1, fontSize: '16px', fontWeight: 600, fontVariantNumeric: 'tabular-nums'},
  viewer: {position: 'absolute', inset: 0, zIndex: 5, display: 'flex', flexDirection: 'column', backgroundColor: '#0B0C0E', color: '#fff', animationName: appear, animationDuration: '160ms'},
  viewerBar: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '56px', paddingInline: '6px'},
  viewerButton: {display: 'grid', placeItems: 'center', width: '44px', height: '44px', borderWidth: 0, borderRadius: '50%', backgroundColor: {default: 'transparent', ':active': 'rgba(255,255,255,.16)'}, color: '#fff', cursor: 'pointer', opacity: {default: 1, ':disabled': 0.3}, outline: {default: 'none', ':focus-visible': '2px solid #fff'}},
  viewerLoved: {color: '#FF6B81'},
  viewerCount: {fontSize: '15px', fontVariantNumeric: 'tabular-nums', color: 'rgba(255,255,255,.72)'},
  viewerArt: {display: 'flex', alignItems: 'center', flex: 1, minHeight: 0, overflow: 'hidden'},
  viewerFrame: {width: '100%', maxHeight: '100%', overflow: 'hidden', animationName: appear, animationDuration: '180ms'},
  viewerFoot: {display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInline: '6px', paddingTop: '10px'},
  viewerName: {fontSize: '17px', fontWeight: 600, textAlign: 'center'},
  viewerFile: {height: '48px', marginInline: '16px', marginTop: '10px', marginBottom: '22px', borderWidth: 0, borderRadius: '24px', backgroundColor: '#fff', color: '#0B0C0E', fontSize: '16px', fontWeight: 650, cursor: 'pointer', outline: {default: 'none', ':focus-visible': '2px solid #fff'}, outlineOffset: '3px'},
  pick: {display: 'flex', flexDirection: 'column', gap: '4px', paddingBottom: '8px'},
  pickRow: {display: 'flex', alignItems: 'center', gap: '14px', minHeight: '60px', paddingInline: '4px 8px', borderWidth: 0, borderRadius: 'var(--radius-element)', backgroundColor: {default: 'transparent', ':active': 'var(--color-overlay-pressed)'}, color: 'inherit', textAlign: 'start', cursor: 'pointer', ...focus},
  pickThumb: {display: 'grid', placeItems: 'center', width: '46px', height: '46px', flexShrink: 0, borderRadius: '8px', overflow: 'hidden', backgroundColor: 'var(--color-background-muted)'},
  pickNew: {backgroundColor: 'var(--sb-tint)', color: 'var(--sb)'},
  pickName: {flex: 1, minWidth: 0, fontSize: '17px', fontWeight: 550},
  newForm: {display: 'flex', alignItems: 'flex-end', gap: '10px', paddingBlock: '8px'},
  empty: {display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', paddingInline: '36px', paddingTop: '96px', textAlign: 'center'},
  emptyBody: {margin: 0, marginBottom: '8px', fontSize: '16px', lineHeight: 1.45, color: 'var(--color-text-secondary)'},
});
`;export{e as default};
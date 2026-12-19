import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeFigma } from './fake_figma.mjs';
import { layoutKit } from './run_kit.mjs';

const AsyncFn = Object.getPrototypeOf(async function () {}).constructor;
const lib = readFileSync(new URL('./lib.js', import.meta.url), 'utf8');
const loadLib = (figma) => new Function('figma', 'data', lib)(figma, undefined);
const txt = (s) => ({ t: 'text', w: 'Text', w_: 0, h: 0, text: { s, size: 14, weight: 400, color: { v: 'Colour/text' } }, src: 'a.dart:1' });

const FULL_VARS = ['Colour/text', 'Colour/textMuted', 'Colour/background', 'Colour/surface', 'Colour/outline', 'Radii/card', 'Space/md'];

test('layout_kit: card catalog, set descriptions, group banners, and idempotent re-run', async () => {
  const notes = {
    'Buttons & pills/PrimaryButton': 'The main dark button of a page.',
    'Buttons & pills/PillButton': 'Small rounded button for adding.',
    'Stats/CategoryCard': 'One degree requirement and how much of it is done.',
    'Admin: people/GrantTile': 'One person role and what it covers.',
  };
  const kit = {
    components: [
      { section: 'Buttons & pills', cls: 'PrimaryButton' },
      { section: 'Buttons & pills', cls: 'PillButton' },
      { section: 'Stats', cls: 'CategoryCard' },
      { section: 'Admin: people', cls: 'GrantTile' },
    ],
  };

  const f = makeFigma({ variables: FULL_VARS });
  const page = f.page('02');
  await f.setCurrentPageAsync(page);

  const mkSec = (name) => {
    const s = f.createSection();
    s.name = name;
    page.appendChild(s);
    return s;
  };
  const mkSet = (sec, name, variants) => {
    const comps = variants.map(([vn, w, h, desc]) => {
      const c = f.createComponent();
      c.name = vn;
      c.resize(w, h);
      c.description = desc;
      return c;
    });
    const set = f.combineAsVariants(comps, sec);
    set.name = name;
    set.description = '';
    return set;
  };

  const sharedSec = mkSec('Buttons & pills');
  const pbSet = mkSet(sharedSec, 'Buttons & pills/PrimaryButton', [
    ['Size=Large', 240, 48, 'The main button.\nslots:Content=child\nsig:sig-pb-lg'],
    ['Size=Small', 140, 36, 'The main button.\nslots:Content=child\nsig:sig-pb-sm'],
  ]);
  const pbEx = f.createFrame();
  pbEx.name = 'Example: PrimaryButton';
  pbEx.resize(260, 64);
  sharedSec.appendChild(pbEx);

  const pillComp = f.createComponent();
  pillComp.name = 'Buttons & pills/PillButton';
  pillComp.resize(120, 36);
  sharedSec.appendChild(pillComp);

  const featSec = mkSec('Stats');
  const catSet = mkSet(featSec, 'Stats/CategoryCard', [
    ['State=Default', 400, 120, 'Degree requirement card.\nsig:sig-cat-1'],
    ['State=Complete', 400, 120, 'Degree requirement card.\nsig:sig-cat-2'],
  ]);
  const catEx = f.createFrame();
  catEx.name = 'Example: CategoryCard';
  catEx.resize(400, 140);
  featSec.appendChild(catEx);

  const adminSec = mkSec('Admin: people');
  const grantComp = f.createComponent();
  grantComp.name = 'Admin: people/GrantTile';
  grantComp.resize(360, 80);
  adminSec.appendChild(grantComp);

  const script = layoutKit(kit, notes);
  const run = () => new AsyncFn('figma', script)(f);

  const r1 = await run();
  assert.deepEqual(r1.overlaps, []);
  assert.equal(r1.emptySetDesc, 0);
  assert.deepEqual(r1.noNote, []);
  assert.equal(r1.sections, 3);
  assert.equal(r1.widgets, 4);

  // Set descriptions are populated and never leak sig: lines
  for (const s of [pbSet, catSet]) {
    assert.ok(s.description.trim().length > 0, `${s.name} should have a description`);
    assert.ok(!s.description.includes('sig:'), `${s.name} description must not contain sig:`);
  }
  assert.match(pbSet.description, /The main dark button of a page\./);
  assert.match(pbSet.description, /slots:Content=child/);

  // Every component and component set lives inside a Card · <cls> frame
  for (const sec of page.children.filter((n) => n.type === 'SECTION')) {
    const directOwners = sec.children.filter((n) => n.type === 'COMPONENT' || n.type === 'COMPONENT_SET');
    assert.deepEqual(directOwners, [], `${sec.name} should not contain bare components`);
    const cards = sec.children.filter((n) => n.type === 'FRAME' && n.name.startsWith('Card · '));
    assert.ok(cards.length > 0);
    for (const card of cards) {
      assert.equal(card.cornerRadius, 16);
      assert.equal(card.boundVariables.topLeftRadius.id, 'V:Radii/card');
      assert.equal(card.strokes[0].boundVariables.color.id, 'V:Colour/outline');
      const owner = card.findOne((n) => n.type === 'COMPONENT' || n.type === 'COMPONENT_SET');
      assert.ok(owner, `${card.name} must contain its component or set`);
    }
  }

  // Group banners carry sharedPluginData('pointer', 'group')
  const banners = page.children.filter((n) => n.type === 'FRAME' && n.name.startsWith('· '));
  assert.deepEqual(
    banners.map((b) => b.getSharedPluginData('pointer', 'group')).sort(),
    ['admin', 'feature', 'shared'],
  );

  // Re-run is strictly idempotent
  const countCards = () => page.findAll((n) => n.type === 'FRAME' && n.name.startsWith('Card · ')).length;
  const snap = () => JSON.stringify(page.children.map((n) => [n.name, n.x, n.y, n.width, n.height, n.children.length]));
  const beforeSnap = snap();
  const beforeCards = countCards();
  const beforeBanners = banners.length;

  const r2 = await run();
  assert.equal(r2.sections, r1.sections);
  assert.equal(r2.widgets, r1.widgets);
  assert.equal(countCards(), beforeCards);
  assert.equal(page.children.filter((n) => n.type === 'FRAME' && n.name.startsWith('· ')).length, beforeBanners);
  assert.deepEqual(r2.overlaps, []);
  assert.equal(r2.emptySetDesc, 0);
  assert.equal(snap(), beforeSnap);
});

test('lib: upsertComponent sets description on COMPONENT_SET and arrange handles card-wrapped owners', async () => {
  const f = makeFigma({ variables: FULL_VARS });
  const PB = loadLib(f);

  const def = {
    cls: 'AppPill',
    section: 'Buttons & pills',
    slots: ['child'],
    doc: 'A rounded pill button.',
    variants: [
      {
        name: 'Tone=Dark',
        sig: 'sig-pill-dark',
        tree: { t: 'frame', w: 'AppPill', comp: 'AppPill', sig: 'sig-pill-dark', w_: 120, h: 36, layout: { dir: 'row' }, c: [txt('Go')] },
      },
      {
        name: 'Tone=Light',
        sig: 'sig-pill-light',
        tree: { t: 'frame', w: 'AppPill', comp: 'AppPill', sig: 'sig-pill-light', w_: 120, h: 36, layout: { dir: 'row' }, c: [txt('Skip')] },
      },
    ],
  };

  const res = await PB.upsertComponent(def);
  const set = await f.getNodeByIdAsync(res.id);
  assert.equal(set.type, 'COMPONENT_SET');
  assert.equal(set.description, 'A rounded pill button.\nslots:Content=child');
  assert.ok(!set.description.includes('sig:'));

  // Wrap set and an old Example instance inside a Card · AppPill frame
  const sec = f.page('02').findOne((n) => n.type === 'SECTION' && n.name === 'Buttons & pills');
  const card = f.createFrame();
  card.name = 'Card · AppPill';
  sec.appendChild(card);
  const preview = f.createFrame();
  preview.name = 'Preview';
  card.appendChild(preview);
  preview.appendChild(set);
  const oldEx = set.children[0].createInstance();
  oldEx.name = 'Example: AppPill';
  preview.appendChild(oldEx);

  const arr = await PB.arrange({
    section: 'Buttons & pills',
    items: [{ cls: 'AppPill', example: def.variants[0].tree }],
  });
  assert.deepEqual(arr.missing, []);
  assert.equal(arr.placed, 1);
  assert.equal(oldEx.removed, true, 'old Example inside card should be removed');
  assert.equal(sec.findAll((n) => n.name === 'Example: AppPill').length, 1, 'exactly one new Example created');
  assert.equal(set.parent, preview, 'set stays inside card until next layout pass');
});

test('lib: placeScreen redraws COMPONENT variant inside Screen / <section> COMPONENT_SET in place', async () => {
  const f = makeFigma({ variables: FULL_VARS });
  const PB = loadLib(f);

  const page = f.page('03');
  await f.setCurrentPageAsync(page);
  const v = f.createComponent();
  v.name = 'Device=Phone, State=Full';
  v.setSharedPluginData('pointer', 'id', 'id: home · state: Full · device: Phone');
  v.resize(390, 800);
  const oldChild = f.createText();
  oldChild.characters = 'Stale';
  v.appendChild(oldChild);
  const set = f.combineAsVariants([v], page);
  set.name = 'Screen / Home';
  const inst = v.createInstance();

  const st = await PB.placeScreen({
    screen: 'home',
    state: 'Full',
    device: 'Phone',
    tree: { t: 'frame', w: 'Scaffold', w_: 390, h: 844, fill: { v: 'Colour/surface' }, c: [txt('Fresh')] },
  }, 'Home');

  assert.equal(st.frameId, v.id);
  assert.equal(v.name, 'Device=Phone, State=Full');
  assert.equal(v.getSharedPluginData('pointer', 'id'), 'id: home · state: Full · device: Phone');
  assert.equal(v.width, 390);
  assert.equal(v.height, 844);
  assert.equal(v.clipsContent, true);
  assert.equal(v.findOne((n) => n.type === 'TEXT').characters, 'Fresh');
  assert.equal(await inst.getMainComponentAsync(), v);
  assert.equal(page.children.filter((n) => n.type === 'SECTION').length, 0);
});

test('fake_figma: new plugin API helpers work as expected', async () => {
  const f = makeFigma({ variables: FULL_VARS });
  const p = f.createPage();
  p.name = '03b Screen Components';
  f.root.insertChild(0, p);
  assert.equal(f.root.children[0], p);
  await p.loadAsync();

  const auto = f.createAutoLayout('HORIZONTAL');
  assert.equal(auto.layoutMode, 'HORIZONTAL');
  auto.cornerRadius = 12;
  assert.equal(auto.cornerRadius, 12);
  assert.equal(auto.topRightRadius, 12);
  assert.equal(auto.bottomLeftRadius, 12);
  auto.setExplicitVariableModeForCollection('c1', 'm');

  const child = f.createLine();
  const poly = f.createPolygon();
  auto.appendChild(child);
  auto.insertChild(0, poly);
  assert.deepEqual(auto.children, [poly, child]);

  const holder = f.createFrame();
  holder.appendChild(auto);
  auto.name = 'Promoted';
  auto.setSharedPluginData('pointer', 'k', 'v');
  const comp = f.createComponentFromNode(auto);
  assert.equal(comp.type, 'COMPONENT');
  assert.equal(comp.name, 'Promoted');
  assert.equal(comp.getSharedPluginData('pointer', 'k'), 'v');
  assert.equal(comp.parent, holder);
  assert.deepEqual(comp.children, [poly, child]);
  assert.equal(auto.removed, true);

  const cols = await f.variables.getLocalVariableCollectionsAsync();
  assert.ok(Array.isArray(cols[0].modes));
  assert.equal(cols[0].modes[0].modeId, 'm');
});

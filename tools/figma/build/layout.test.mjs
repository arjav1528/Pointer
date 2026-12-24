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

test('lib: overflowDirection VERTICAL and clipsContent true when t.overflow === vertical', async () => {
  const f = makeFigma({ variables: FULL_VARS });
  const PB = loadLib(f);

  const st = await PB.placeScreen({
    screen: 'scroll',
    state: 'Default',
    device: 'Phone',
    tree: {
      t: 'frame',
      w: 'Scaffold',
      w_: 390,
      h: 844,
      fill: { v: 'Colour/surface' },
      c: [
        {
          t: 'frame',
          w: 'SingleChildScrollView',
          w_: 390,
          h: 600,
          overflow: 'vertical',
          c: [txt('Scrollable content')],
        },
      ],
    },
  }, 'Scroll');

  const root = await f.getNodeByIdAsync(st.frameId);
  const scroller = root.findOne((n) => n.overflowDirection === 'VERTICAL');
  assert.ok(scroller, 'expected a frame with overflowDirection === VERTICAL');
  assert.equal(scroller.clipsContent, true);
});

test('lib: placeScreen(a, Semester, 03) redraws variant on page 03b in place', async () => {
  const f = makeFigma({ variables: FULL_VARS });
  const PB = loadLib(f);

  const p03 = f.page('03');
  const p03b = f.createPage();
  p03b.name = '03b Screen Components';
  const p03Idx = f.root.children.indexOf(p03);
  f.root.insertChild(p03Idx + 1, p03b);

  await f.setCurrentPageAsync(p03b);
  const v = f.createComponent();
  v.name = 'Device=Phone, State=Default';
  v.setSharedPluginData('pointer', 'id', 'id: semester · state: Default · device: Phone');
  v.resize(390, 800);
  const stale = f.createText();
  stale.characters = 'Old';
  v.appendChild(stale);
  const set = f.combineAsVariants([v], p03b);
  set.name = 'Screen / Semester';

  // Live instance sitting on 03
  await f.setCurrentPageAsync(p03);
  const inst = v.createInstance();

  const st = await PB.placeScreen({
    screen: 'semester',
    state: 'Default',
    device: 'Phone',
    tree: { t: 'frame', w: 'Scaffold', w_: 390, h: 844, fill: { v: 'Colour/surface' }, c: [txt('Updated')] },
  }, 'Semester', '03');

  assert.equal(st.frameId, v.id);
  assert.equal(f.currentPage, p03b);
  assert.equal(v.name, 'Device=Phone, State=Default');
  assert.equal(v.getSharedPluginData('pointer', 'id'), 'id: semester · state: Default · device: Phone');
  assert.equal(v.width, 390);
  assert.equal(v.height, 844);
  assert.equal(v.clipsContent, true);
  assert.equal(v.findOne((n) => n.type === 'TEXT').characters, 'Updated');
  assert.equal(await inst.getMainComponentAsync(), v);
  assert.equal(p03.children.filter((n) => n.type === 'SECTION').length, 0);
});

test('prototype: builds App Preview Studio on 04b with CHANGE_TO, SET_VARIABLE_MODE, hotspots, no fake nav, and idempotent re-run', async () => {
  const protoScript = readFileSync(new URL('./prototype.js', import.meta.url), 'utf8');
  const f = makeFigma({
    variables: ['Colour/background', 'Colour/surface', 'Colour/ink', 'Colour/accent', 'Colour/text', 'Colour/textMuted', 'Colour/outline'],
  });
  // Wrap collections in test mock to expose Light + Dark modes on Colour without modifying fake_figma.mjs
  f.variables.getLocalVariableCollectionsAsync = async () => [{
    id: 'c1',
    defaultModeId: 'm_light',
    name: 'Colour',
    modes: [
      { modeId: 'm_light', name: 'Light' },
      { modeId: 'm_dark', name: 'Dark' },
    ],
  }];

  // Add page 03b and page 04 in expected order
  const p03 = f.page('03');
  const p03b = f.createPage();
  p03b.name = '03b Screen Components';
  f.root.insertChild(f.root.children.indexOf(p03) + 1, p03b);
  const p04 = f.createPage();
  p04.name = '04 User Flows';
  f.root.insertChild(f.root.children.indexOf(p03b) + 1, p04);

  await f.setCurrentPageAsync(p03b);
  const screenDefs = [
    ['Semester', ['Default', 'Empty']],
    ['Stats', ['Default', 'Degree']],
    ['Calendar', ['Default', 'Offline']],
    ['More', ['Default', 'With back button']],
    ['Controls', ['Owner', 'Admin']],
  ];
  const devSizes = {
    Phone: [390, 844],
    Tablet: [768, 1024],
    Desktop: [1440, 900],
  };

  for (const [title, states] of screenDefs) {
    const comps = [];
    for (const dev of ['Phone', 'Tablet', 'Desktop']) {
      const [w, h] = devSizes[dev];
      for (const state of states) {
        const c = f.createComponent();
        c.name = `Device=${dev}, State=${state}`;
        c.resize(w, h);
        if (title === 'Semester') {
          const scroller = f.createFrame();
          scroller.name = 'ScrollBody';
          scroller.overflowDirection = 'VERTICAL';
          scroller.resize(w, h);
          c.appendChild(scroller);

          const nav = f.createFrame();
          nav.name = 'AppNav';
          nav.x = dev === 'Desktop' ? 0 : 16;
          nav.y = dev === 'Desktop' ? 0 : h - 72;
          nav.resize(dev === 'Desktop' ? 96 : w - 32, dev === 'Desktop' ? h : 56);
          c.appendChild(nav);
          for (let idx = 0; idx < 5; idx++) {
            const item = f.createFrame();
            item.name = dev === 'Desktop' ? `_RailItem ${idx}` : `_IconItem ${idx}`;
            item.resize(dev === 'Desktop' ? 72 : 56, 44);
            item.x = dev === 'Desktop' ? 12 : idx * 60;
            item.y = dev === 'Desktop' ? 80 + idx * 64 : 6;
            nav.appendChild(item);
          }
        } else if (title === 'More') {
          const back = f.createFrame();
          back.name = 'CircleIconButton';
          back.x = 16;
          back.y = 20;
          back.resize(40, 40);
          c.appendChild(back);
        }
        comps.push(c);
      }
    }
    const set = f.combineAsVariants(comps, p03b);
    set.name = `Screen / ${title}`;
  }

  const run = () => new AsyncFn('figma', protoScript)(f);
  const r1 = await run();

  const p04b = f.page('04b');
  assert.ok(p04b, '04b - Interactive Wireframe page created');
  assert.equal(p04b.name, '04b - Interactive Wireframe');
  assert.equal(f.root.children.indexOf(p04b), f.root.children.indexOf(p04) + 1, '04b inserted right after 04');
  assert.equal(r1.variantCount, 30);
  assert.deepEqual(r1.missing, []);
  assert.equal(r1.flowCount, 1);
  assert.equal(p04b.flowStartingPoints[0].name, 'Pointer App Preview');
  assert.equal(p04b.flowStartingPoints[0].nodeId, r1.playerFrameId);

  const player = p04b.children.find((n) => n.id === r1.playerFrameId);
  assert.ok(player);
  assert.equal(player.name, 'Pointer App Preview');
  assert.equal(player.x, 0);
  assert.equal(player.y, 0);
  assert.equal(player.width, 1520);
  assert.equal(player.height, 1220);

  const studioSet = await f.getNodeByIdAsync(r1.studioSetId);
  assert.ok(studioSet);
  assert.equal(studioSet.type, 'COMPONENT_SET');
  assert.equal(studioSet.name, 'App Preview Studio');
  const variantIds = new Set(studioSet.children.map((c) => c.id));
  const variantByName = new Map(studioSet.children.map((c) => [c.name, c]));

  // Verify zero fake nav bars / rails anywhere on 04b
  assert.equal(p04b.findAll((n) => n.name === 'Interactive Nav' || n.name === 'Interactive Rail').length, 0);

  // Verify every CHANGE_TO targets a distinct valid variant inside App Preview Studio (no self-targeting)
  let checkedChangeTo = 0;
  for (const v of studioSet.children) {
    const reactive = v.findAll((n) => n.reactions && n.reactions.length > 0);
    for (const rn of reactive) {
      const act = rn.reactions[0].actions[0];
      if (act.type === 'NODE') {
        assert.equal(rn.reactions[0].trigger.type, 'ON_CLICK');
        assert.equal(act.navigation, 'CHANGE_TO');
        assert.ok(variantIds.has(act.destinationId), `valid destinationId on ${v.name} -> ${rn.name}`);
        assert.notEqual(act.destinationId, v.id, `must not self-target: ${v.name} -> ${rn.name}`);
        checkedChangeTo += 1;
      }
    }
  }
  assert.equal(checkedChangeTo, r1.changeToCount);
  assert.ok(r1.changeToCount > 0);

  // Verify Device switch preserves Screen + State, and State switch preserves Screen + Device
  const statsDegreePhone = variantByName.get('Screen=Stats, Device=Phone, State=Degree');
  assert.ok(statsDegreePhone);
  const tabletPill = statsDegreePhone.findOne((n) => n.name === 'Device · Tablet 768');
  assert.equal(tabletPill.reactions[0].actions[0].destinationId, variantByName.get('Screen=Stats, Device=Tablet, State=Degree').id);
  const defaultStatePill = statsDegreePhone.findOne((n) => n.name === 'State · Default');
  assert.equal(defaultStatePill.reactions[0].actions[0].destinationId, variantByName.get('Screen=Stats, Device=Phone, State=Default').id);

  // Verify Scrollable meta badge appears on Semester
  const semPhone = variantByName.get('Screen=Semester, Device=Phone, State=Default');
  const metaBadge = semPhone.findOne((n) => n.name === 'Meta Badge');
  assert.match(metaBadge.findOne((n) => n.type === 'TEXT').characters, /390x844 · Scrollable/);

  // Verify Theme pills wired with SET_VARIABLE_MODE
  assert.equal(r1.themeError, null);
  assert.ok(r1.themeReactionCount > 0);
  const lightPill = semPhone.findOne((n) => n.name === 'Theme · Light');
  const darkPill = semPhone.findOne((n) => n.name === 'Theme · Dark');
  assert.equal(lightPill.reactions[0].actions[0].type, 'SET_VARIABLE_MODE');
  assert.equal(lightPill.reactions[0].actions[0].variableCollectionId, 'c1');
  assert.equal(lightPill.reactions[0].actions[0].variableModeId, 'm_light');
  assert.equal(darkPill.reactions[0].actions[0].type, 'SET_VARIABLE_MODE');
  assert.equal(darkPill.reactions[0].actions[0].variableModeId, 'm_dark');

  // Verify hotspots wired
  assert.ok(r1.hotspotCount > 0, 'expected at least 1 in-app hotspot wired');

  // Add a manual node that must survive re-run
  await f.setCurrentPageAsync(p04b);
  const manual = f.createFrame();
  manual.name = 'Designer Note';
  manual.x = 500;
  manual.y = 2200;

  const r2 = await run();
  assert.equal(r2.variantCount, 30);
  assert.equal(r2.changeToCount, r1.changeToCount);
  assert.equal(r2.themeReactionCount, r1.themeReactionCount);
  assert.equal(r2.themeError, null);
  assert.equal(r2.hotspotCount, r1.hotspotCount);
  assert.equal(r2.flowCount, 1);
  assert.deepEqual(r2.missing, []);
  assert.equal(p04b.children.length, 3, 'topChildren === 3 (player + variants section + manual node)');
  assert.ok(p04b.children.includes(manual), 'manual user node must be left untouched');
  assert.equal(manual.removed, undefined);
});

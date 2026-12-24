// Idempotent App Preview Studio builder for page "04b - Interactive Wireframe".
// Zero fake nav bars or rails: every variant embeds the unmodified live 03b Screen / * INSTANCE
// at native pixel size inside a subtle device bezel, with a dark studio toolbar to switch
// Screen, Device, State (all real 03b combinations), and Theme (SET_VARIABLE_MODE on Colour).
// Manual user additions on 04b (nodes without sharedPluginData('pointer', 'wireframe')) are preserved.

for (const style of ['Regular', 'Medium', 'SemiBold', 'Bold']) {
  await figma.loadFontAsync({ family: 'Montserrat', style });
}

const collections = await figma.variables.getLocalVariableCollectionsAsync();
const colourCol = collections.find((c) => c.name === 'Colour') || null;
const lightMode = colourCol && Array.isArray(colourCol.modes)
  ? colourCol.modes.find((m) => /light/i.test(m.name)) || null
  : null;
const darkMode = colourCol && Array.isArray(colourCol.modes)
  ? colourCol.modes.find((m) => /dark/i.test(m.name)) || null
  : null;

const p03b = figma.root.children.find((p) => p.name.startsWith('03b'));
if (!p03b) throw new Error('missing page 03b');
await p03b.loadAsync();

let protoPage = figma.root.children.find((p) => p.name.startsWith('04b'));
if (!protoPage) {
  protoPage = figma.createPage();
  protoPage.name = '04b - Interactive Wireframe';
  const p04Idx = figma.root.children.findIndex((p) => p.name.startsWith('04') && !p.name.startsWith('04b'));
  if (p04Idx >= 0 && typeof figma.root.insertChild === 'function') {
    figma.root.insertChild(p04Idx + 1, protoPage);
  }
}
await protoPage.loadAsync();
await figma.setCurrentPageAsync(protoPage);

// Remove only previously generated wireframe nodes; leave manual additions untouched.
for (const child of [...protoPage.children]) {
  if (child.getSharedPluginData('pointer', 'wireframe')) {
    child.remove();
  }
}

const SCREEN_ORDER = ['Semester', 'Stats', 'Calendar', 'More', 'Controls'];
const CANONICAL_STATES = {
  Semester: ['Default', 'Empty', 'Short screen', 'Pull to clear'],
  Stats: ['Default', 'Degree', 'Degree coming soon', 'Degree no discipline', 'Degree unassigned', 'Minor', 'Minor no grades'],
  Calendar: ['Default', 'Unpublished', 'Timetable error', 'Courses added notice', 'Filter empty', 'Offline'],
  More: ['Default', 'Contribute applied', 'Contribute approved', 'With back button', 'No campus'],
  Controls: ['Owner', 'Admin', 'President', 'Course rep', 'View as role', 'Roster loading'],
};
const SHORT_LABELS = {
  'Degree coming soon': 'Coming soon',
  'Degree no discipline': 'No discipline',
  'Degree unassigned': 'Unassigned',
  'Minor no grades': 'No grades',
  'Timetable error': 'Error',
  'Courses added notice': 'Added notice',
  'Contribute applied': 'Applied',
  'Contribute approved': 'Approved',
  'With back button': 'With back',
  'Roster loading': 'Loading',
};
const DEVICES = [
  { key: 'Phone', label: 'Phone 390', radius: 28 },
  { key: 'Tablet', label: 'Tablet 768', radius: 18 },
  { key: 'Desktop', label: 'Desktop 1440', radius: 12 },
];

const STUDIO_W = 1520;
const STUDIO_H = 1220;
const TOOLBAR_H = 112;

function hexPaint(hex, opacity = 1) {
  const h = hex.replace('#', '');
  const color = {
    r: parseInt(h.slice(0, 2), 16) / 255,
    g: parseInt(h.slice(2, 4), 16) / 255,
    b: parseInt(h.slice(4, 6), 16) / 255,
  };
  return [opacity < 1 ? { type: 'SOLID', color, opacity } : { type: 'SOLID', color }];
}

function parseVariantName(name) {
  const out = {};
  for (const part of String(name || '').split(',')) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf('=');
    if (eq > 0) out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return out;
}

function relBox(node, root) {
  if (!node || !root) return null;
  const nb = node.absoluteBoundingBox;
  const rb = root.absoluteBoundingBox;
  if (!nb || !rb) return null;
  const w = Number(nb.width);
  const h = Number(nb.height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
  return { x: nb.x - rb.x, y: nb.y - rb.y, w, h };
}

function computeHotspots(screen, devKey, srcVariant) {
  const out = [];
  if (!srcVariant || typeof srcVariant.findOne !== 'function') return out;
  if (screen === 'Semester') {
    const nav = srcVariant.findOne((n) => typeof n.name === 'string' && (n.name === 'AppNav' || n.name.includes('AppNav')));
    if (!nav) return out;
    const itemMatch = devKey === 'Desktop'
      ? (n) => typeof n.name === 'string' && n.name.includes('_RailItem')
      : (n) => typeof n.name === 'string' && n.name.includes('_IconItem');
    const items = nav.findAll(itemMatch)
      .map((n) => ({ n, b: relBox(n, srcVariant) }))
      .filter((x) => x.b);
    if (!items.length) return out;
    items.sort((a, b) => (devKey === 'Desktop' ? b.b.y - a.b.y : b.b.x - a.b.x));
    const b = items[0].b;
    out.push({
      name: 'Hotspot · More',
      x: Math.max(0, Math.round(b.x)),
      y: Math.max(0, Math.round(b.y)),
      w: Math.max(24, Math.round(b.w)),
      h: Math.max(24, Math.round(b.h)),
      targetScreen: 'More',
      targetState: 'Default',
    });
  } else {
    const isBtn = (n) => typeof n.name === 'string' && (n.name.includes('CircleIconButton') || /\bback\b/i.test(n.name));
    const allBtns = srcVariant.findAll(isBtn)
      .map((n) => ({ n, b: relBox(n, srcVariant) }))
      .filter((x) => x.b && x.b.y < 100);
    if (!allBtns.length) return out;
    const topLeft = allBtns.filter((x) => x.b.x < 100);
    const pool = topLeft.length ? topLeft : allBtns;
    pool.sort((a, b) => a.b.x - b.b.x);
    const b = pool[0].b;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    out.push({
      name: 'Hotspot · Back to Semester',
      x: Math.max(0, Math.round(cx - 22)),
      y: Math.max(0, Math.round(cy - 22)),
      w: 44,
      h: 44,
      targetScreen: 'Semester',
      targetState: 'Default',
    });
  }
  return out;
}

function makeMicroLabel(parent, text) {
  const t = figma.createText();
  parent.appendChild(t);
  t.name = 'Label · ' + text;
  t.fontName = { family: 'Montserrat', style: 'Bold' };
  t.fontSize = 10;
  t.characters = text;
  t.textAutoResize = 'WIDTH_AND_HEIGHT';
  t.fills = hexPaint('#8E929B');
  return t;
}

function makeDivider(parent) {
  const d = figma.createRectangle();
  parent.appendChild(d);
  d.name = 'Divider';
  d.resize(1, 22);
  d.fills = hexPaint('#343740');
  return d;
}

function pill(parent, text, opts = {}) {
  const {
    active = false,
    activeBg = '#1D9A78',
    activeFg = '#FFFFFF',
    inactiveBg = '#2A2C32',
    inactiveFg = '#D4D7DD',
    h = 30,
    px = 12,
    fs = 12,
    weight = 'SemiBold',
    name,
  } = opts;
  const p = figma.createFrame();
  parent.appendChild(p);
  p.name = name || ('Pill · ' + text);
  p.layoutMode = 'HORIZONTAL';
  p.primaryAxisAlignItems = 'CENTER';
  p.counterAxisAlignItems = 'CENTER';
  p.paddingLeft = px;
  p.paddingRight = px;
  p.paddingTop = 0;
  p.paddingBottom = 0;
  p.resize(40, h);
  p.layoutSizingHorizontal = 'HUG';
  p.layoutSizingVertical = 'FIXED';
  p.cornerRadius = 8;
  p.fills = hexPaint(active ? activeBg : inactiveBg);
  p.clipsContent = false;

  const t = figma.createText();
  p.appendChild(t);
  t.name = text;
  t.fontName = { family: 'Montserrat', style: weight };
  t.fontSize = fs;
  t.characters = text;
  t.textAutoResize = 'WIDTH_AND_HEIGHT';
  t.fills = hexPaint(active ? activeFg : inactiveFg);
  return p;
}

// Discover all 03b Screen / * variants preserving canonical order
const missing = [];
const srcMap = new Map(); // key: `${screen}|${devKey}|${state}` -> COMPONENT
const statesByScreen = {};
const availableScreens = [];

for (const screen of SCREEN_ORDER) {
  const set = p03b.findOne((n) => n.type === 'COMPONENT_SET' && n.name === 'Screen / ' + screen);
  if (!set) {
    missing.push(`Screen / ${screen}`);
    statesByScreen[screen] = [];
    continue;
  }
  const byDevState = new Map();
  const discoveredPhoneStates = [];
  const discoveredAnyStates = [];
  for (const child of set.children) {
    if (child.type !== 'COMPONENT') continue;
    const props = parseVariantName(child.name);
    const dev = props.Device;
    const st = props.State;
    if (!dev || !st) continue;
    byDevState.set(`${dev}|${st}`, child);
    srcMap.set(`${screen}|${dev}|${st}`, child);
    if (dev === 'Phone' && !discoveredPhoneStates.includes(st)) discoveredPhoneStates.push(st);
    if (!discoveredAnyStates.includes(st)) discoveredAnyStates.push(st);
  }
  const allFound = new Set([...discoveredPhoneStates, ...discoveredAnyStates]);
  const ordered = [];
  for (const st of CANONICAL_STATES[screen] || []) {
    if (allFound.has(st) && !ordered.includes(st)) ordered.push(st);
  }
  for (const st of discoveredPhoneStates) {
    if (!ordered.includes(st)) ordered.push(st);
  }
  for (const st of discoveredAnyStates) {
    if (!ordered.includes(st)) ordered.push(st);
  }
  statesByScreen[screen] = ordered;
  if (ordered.length) availableScreens.push(screen);
  for (const st of ordered) {
    for (const dev of DEVICES) {
      if (!byDevState.has(`${dev.key}|${st}`)) {
        missing.push(`Screen / ${screen} (${dev.key}, ${st})`);
      }
    }
  }
}

const defaultStateOf = (screen) => {
  const list = statesByScreen[screen] || [];
  if (list.includes('Default')) return 'Default';
  return list[0] || 'Default';
};

const variantKey = (screen, devKey, state) => `${screen}|${devKey}|${state}`;

// Pre-compute hotspots from 03b variants before building studio variants
const hotspotsMap = new Map();
for (const [k, srcVar] of srcMap.entries()) {
  const [screen, devKey] = k.split('|');
  hotspotsMap.set(k, computeHotspots(screen, devKey, srcVar));
}

// Create _Studio Variants SECTION
const variantsSection = figma.createSection();
protoPage.appendChild(variantsSection);
variantsSection.name = '_Studio Variants';
variantsSection.x = 0;
variantsSection.y = 1360;
variantsSection.fills = hexPaint('#DCDCD8');
variantsSection.setSharedPluginData('pointer', 'wireframe', 'variants');

const studioComps = [];
const studioCompsByScreen = {};
const studioCompByKey = new Map();
const pendingChangeTo = [];
const pendingThemes = [];

for (const screen of availableScreens) {
  studioCompsByScreen[screen] = [];
  const states = statesByScreen[screen] || [];
  for (const dev of DEVICES) {
    for (const state of states) {
      const k = variantKey(screen, dev.key, state);
      const srcVariant = srcMap.get(k);
      if (!srcVariant) continue;

      const comp = figma.createComponent();
      variantsSection.appendChild(comp);
      comp.name = `Screen=${screen}, Device=${dev.key}, State=${state}`;
      comp.layoutMode = 'NONE';
      comp.resize(STUDIO_W, STUDIO_H);
      comp.clipsContent = true;
      comp.fills = hexPaint('#E8E6E0');

      const inst = srcVariant.createInstance();
      inst.name = `${screen} Screen`;
      const instW = Math.max(1, srcVariant.width || inst.width || 390);
      const instH = Math.max(1, srcVariant.height || inst.height || 844);
      const isScrollable = Boolean(srcVariant.findOne && srcVariant.findOne((n) => n.overflowDirection === 'VERTICAL'));

      // Studio Toolbar (fixed dark palette, never bound to Colour/* variables)
      const toolbar = figma.createFrame();
      comp.appendChild(toolbar);
      toolbar.name = 'Studio Toolbar';
      toolbar.x = 0;
      toolbar.y = 0;
      toolbar.layoutMode = 'NONE';
      toolbar.resize(STUDIO_W, TOOLBAR_H);
      toolbar.clipsContent = true;
      toolbar.fills = hexPaint('#1C1D21');

      // Row 1: SCREEN + DEVICE + THEME + Meta Badge
      const row1 = figma.createFrame();
      toolbar.appendChild(row1);
      row1.name = 'Toolbar Row 1';
      row1.x = 0;
      row1.y = 14;
      row1.layoutMode = 'HORIZONTAL';
      row1.primaryAxisAlignItems = 'MIN';
      row1.counterAxisAlignItems = 'CENTER';
      row1.paddingLeft = 24;
      row1.paddingRight = 24;
      row1.paddingTop = 0;
      row1.paddingBottom = 0;
      row1.itemSpacing = 12;
      row1.resize(STUDIO_W, 36);
      row1.layoutSizingHorizontal = 'FIXED';
      row1.layoutSizingVertical = 'FIXED';
      row1.fills = [];

      makeMicroLabel(row1, 'SCREEN');
      const screenGroup = figma.createFrame();
      row1.appendChild(screenGroup);
      screenGroup.name = 'Screen Pills';
      screenGroup.layoutMode = 'HORIZONTAL';
      screenGroup.primaryAxisAlignItems = 'MIN';
      screenGroup.counterAxisAlignItems = 'CENTER';
      screenGroup.itemSpacing = 6;
      screenGroup.resize(40, 30);
      screenGroup.layoutSizingHorizontal = 'HUG';
      screenGroup.layoutSizingVertical = 'FIXED';
      screenGroup.fills = [];

      for (const sName of SCREEN_ORDER) {
        if (!statesByScreen[sName] || !statesByScreen[sName].length) continue;
        const btn = pill(screenGroup, sName, {
          active: sName === screen,
          activeBg: '#1D9A78',
          activeFg: '#FFFFFF',
          inactiveBg: '#2A2C32',
          inactiveFg: '#D4D7DD',
          name: `Screen · ${sName}`,
        });
        const targetState = defaultStateOf(sName);
        pendingChangeTo.push({ btn, ownerComp: comp, targetKey: variantKey(sName, dev.key, targetState), fallbackScreen: sName, fallbackDev: dev.key, isHotspot: false });
      }

      makeDivider(row1);
      makeMicroLabel(row1, 'DEVICE');
      const deviceGroup = figma.createFrame();
      row1.appendChild(deviceGroup);
      deviceGroup.name = 'Device Pills';
      deviceGroup.layoutMode = 'HORIZONTAL';
      deviceGroup.primaryAxisAlignItems = 'MIN';
      deviceGroup.counterAxisAlignItems = 'CENTER';
      deviceGroup.itemSpacing = 6;
      deviceGroup.resize(40, 30);
      deviceGroup.layoutSizingHorizontal = 'HUG';
      deviceGroup.layoutSizingVertical = 'FIXED';
      deviceGroup.fills = [];

      for (const d of DEVICES) {
        const btn = pill(deviceGroup, d.label, {
          active: d.key === dev.key,
          activeBg: '#1D9A78',
          activeFg: '#FFFFFF',
          inactiveBg: '#2A2C32',
          inactiveFg: '#D4D7DD',
          name: `Device · ${d.label}`,
        });
        pendingChangeTo.push({ btn, ownerComp: comp, targetKey: variantKey(screen, d.key, state), fallbackScreen: screen, fallbackDev: d.key, isHotspot: false });
      }

      makeDivider(row1);
      makeMicroLabel(row1, 'THEME');
      const themeGroup = figma.createFrame();
      row1.appendChild(themeGroup);
      themeGroup.name = 'Theme Pills';
      themeGroup.layoutMode = 'HORIZONTAL';
      themeGroup.primaryAxisAlignItems = 'MIN';
      themeGroup.counterAxisAlignItems = 'CENTER';
      themeGroup.itemSpacing = 6;
      themeGroup.resize(40, 30);
      themeGroup.layoutSizingHorizontal = 'HUG';
      themeGroup.layoutSizingVertical = 'FIXED';
      themeGroup.fills = [];

      const lightBtn = pill(themeGroup, 'Light', {
        active: false,
        inactiveBg: '#2A2C32',
        inactiveFg: '#E4E6EB',
        name: 'Theme · Light',
      });
      const darkBtn = pill(themeGroup, 'Dark', {
        active: false,
        inactiveBg: '#2A2C32',
        inactiveFg: '#E4E6EB',
        name: 'Theme · Dark',
      });
      if (colourCol && lightMode) pendingThemes.push({ btn: lightBtn, modeId: lightMode.modeId });
      if (colourCol && darkMode) pendingThemes.push({ btn: darkBtn, modeId: darkMode.modeId });

      const spacer = figma.createFrame();
      row1.appendChild(spacer);
      spacer.name = 'Spacer';
      spacer.fills = [];
      spacer.resize(8, 1);
      spacer.layoutSizingHorizontal = 'FILL';
      spacer.layoutSizingVertical = 'FIXED';

      const metaText = `${Math.round(instW)}x${Math.round(instH)}${isScrollable ? ' · Scrollable' : ''}`;
      pill(row1, metaText, {
        active: false,
        inactiveBg: '#25272C',
        inactiveFg: '#9FA4AE',
        h: 26,
        px: 10,
        fs: 11,
        weight: 'Medium',
        name: 'Meta Badge',
      });

      // Row 2: STATE pills for active screen
      const row2 = figma.createFrame();
      toolbar.appendChild(row2);
      row2.name = 'Toolbar Row 2';
      row2.x = 0;
      row2.y = 62;
      row2.layoutMode = 'HORIZONTAL';
      row2.primaryAxisAlignItems = 'MIN';
      row2.counterAxisAlignItems = 'CENTER';
      row2.paddingLeft = 24;
      row2.paddingRight = 24;
      row2.paddingTop = 0;
      row2.paddingBottom = 0;
      row2.itemSpacing = 8;
      row2.resize(STUDIO_W, 36);
      row2.layoutSizingHorizontal = 'FIXED';
      row2.layoutSizingVertical = 'FIXED';
      row2.fills = [];

      makeMicroLabel(row2, 'STATE');
      for (const st of states) {
        const displayLabel = SHORT_LABELS[st] || st;
        const btn = pill(row2, displayLabel, {
          active: st === state,
          activeBg: '#FFFFFF',
          activeFg: '#18191C',
          inactiveBg: '#2A2C32',
          inactiveFg: '#D4D7DD',
          name: `State · ${st}`,
        });
        pendingChangeTo.push({ btn, ownerComp: comp, targetKey: variantKey(screen, dev.key, st), fallbackScreen: screen, fallbackDev: dev.key, isHotspot: false });
      }

      // Bottom hairline divider
      const hairline = figma.createRectangle();
      toolbar.appendChild(hairline);
      hairline.name = 'Toolbar Divider';
      hairline.x = 0;
      hairline.y = TOOLBAR_H - 1;
      hairline.resize(STUDIO_W, 1);
      hairline.fills = hexPaint('#343740');

      // Authentic Device Bezel around unmodified live 03b INSTANCE
      const bezel = figma.createFrame();
      comp.appendChild(bezel);
      bezel.name = 'Device Bezel';
      bezel.layoutMode = 'NONE';
      bezel.resize(instW, instH);
      bezel.x = Math.round((STUDIO_W - instW) / 2);
      bezel.y = TOOLBAR_H + Math.max(24, Math.round((STUDIO_H - TOOLBAR_H - instH) / 2));
      bezel.clipsContent = true;
      bezel.overflowDirection = 'NONE';
      bezel.cornerRadius = dev.radius;
      bezel.fills = [];
      bezel.strokes = hexPaint('#1C1D21', 0.14);
      bezel.strokeWeight = 1;
      bezel.effects = [{
        type: 'DROP_SHADOW',
        color: { r: 0, g: 0, b: 0, a: 0.16 },
        offset: { x: 0, y: 20 },
        radius: 48,
        spread: 0,
        visible: true,
        blendMode: 'NORMAL',
      }];

      bezel.appendChild(inst);
      inst.x = 0;
      inst.y = 0;

      // Transparent in-app hotspots derived from real 03b geometry
      const hotspots = hotspotsMap.get(k) || [];
      for (const hs of hotspots) {
        const hsNode = figma.createFrame();
        bezel.appendChild(hsNode);
        hsNode.name = hs.name;
        hsNode.x = hs.x;
        hsNode.y = hs.y;
        hsNode.resize(hs.w, hs.h);
        hsNode.layoutMode = 'NONE';
        hsNode.fills = [];
        hsNode.strokes = [];
        pendingChangeTo.push({
          btn: hsNode,
          ownerComp: comp,
          targetKey: variantKey(hs.targetScreen, dev.key, hs.targetState),
          fallbackScreen: hs.targetScreen,
          fallbackDev: dev.key,
          isHotspot: true,
        });
      }

      studioComps.push(comp);
      studioCompsByScreen[screen].push(comp);
      studioCompByKey.set(k, comp);
    }
  }
}

if (!studioComps.length) throw new Error('no 03b screen variants found to build App Preview Studio');

const studioSet = figma.combineAsVariants(studioComps, variantsSection);
studioSet.name = 'App Preview Studio';

// Arrange variants cleanly inside App Preview Studio (grouped by screen rows, 6 columns)
const PAD = 48;
const GAP = 40;
const COLS = 6;
let curRow = 0;
let maxCols = 0;
for (const screen of SCREEN_ORDER) {
  const list = studioCompsByScreen[screen] || [];
  if (!list.length) continue;
  list.forEach((c, idx) => {
    const col = idx % COLS;
    const row = curRow + Math.floor(idx / COLS);
    c.x = PAD + col * (STUDIO_W + GAP);
    c.y = PAD + row * (STUDIO_H + GAP);
    if (col + 1 > maxCols) maxCols = col + 1;
  });
  curRow += Math.ceil(list.length / COLS);
}
const setW = PAD * 2 + Math.max(1, maxCols) * STUDIO_W + Math.max(0, maxCols - 1) * GAP;
const setH = PAD * 2 + Math.max(1, curRow) * STUDIO_H + Math.max(0, curRow - 1) * GAP;
studioSet.x = 40;
studioSet.y = 40;
studioSet.resize(setW, setH);
variantsSection.resizeWithoutConstraints(setW + 80, setH + 80);

// Resolve targets & wire CHANGE_TO reactions in Promise.all chunks of 50 (never self-target)
function resolveTargetComp(task) {
  const direct = studioCompByKey.get(task.targetKey);
  if (direct) return direct;
  const fbState = defaultStateOf(task.fallbackScreen);
  return studioCompByKey.get(variantKey(task.fallbackScreen, task.fallbackDev, fbState))
    || studioCompByKey.get(variantKey(task.fallbackScreen, 'Phone', fbState))
    || null;
}

const changeToJobs = [];
for (const task of pendingChangeTo) {
  const targetComp = resolveTargetComp(task);
  if (!targetComp || targetComp.id === task.ownerComp.id) continue;
  changeToJobs.push({ btn: task.btn, targetId: targetComp.id, isHotspot: task.isHotspot });
}

let changeToCount = 0;
let hotspotCount = 0;
for (let i = 0; i < changeToJobs.length; i += 50) {
  const chunk = changeToJobs.slice(i, i + 50);
  await Promise.all(chunk.map(async (job) => {
    await job.btn.setReactionsAsync([{
      trigger: { type: 'ON_CLICK' },
      actions: [{
        type: 'NODE',
        destinationId: job.targetId,
        navigation: 'CHANGE_TO',
        transition: null,
        resetVideoPosition: false,
        resetScrollPosition: true,
      }],
    }]);
  }));
  changeToCount += chunk.length;
  hotspotCount += chunk.filter((j) => j.isHotspot).length;
}

// Wire SET_VARIABLE_MODE theme reactions (probe first call cleanly inside try/catch)
let themeReactionCount = 0;
let themeError = null;
if (colourCol && pendingThemes.length) {
  const makeThemeReaction = (modeId) => [{
    trigger: { type: 'ON_CLICK' },
    actions: [{
      type: 'SET_VARIABLE_MODE',
      variableCollectionId: colourCol.id,
      variableModeId: modeId,
    }],
  }];
  try {
    const first = pendingThemes[0];
    await first.btn.setReactionsAsync(makeThemeReaction(first.modeId));
    themeReactionCount += 1;
    const rest = pendingThemes.slice(1);
    for (let i = 0; i < rest.length; i += 50) {
      const chunk = rest.slice(i, i + 50);
      await Promise.all(chunk.map(async (job) => {
        await job.btn.setReactionsAsync(makeThemeReaction(job.modeId));
      }));
      themeReactionCount += chunk.length;
    }
  } catch (e) {
    themeError = String(e && e.message ? e.message : e);
  }
}

// Create the single Playable Player Frame at (0, 0)
const defaultVariant = studioCompByKey.get(variantKey('Semester', 'Phone', 'Default')) || studioComps[0];
const playerFrame = figma.createFrame();
protoPage.appendChild(playerFrame);
playerFrame.name = 'Pointer App Preview';
playerFrame.x = 0;
playerFrame.y = 0;
playerFrame.layoutMode = 'NONE';
playerFrame.resize(STUDIO_W, STUDIO_H);
playerFrame.clipsContent = true;
playerFrame.fills = hexPaint('#E8E6E0');
playerFrame.setSharedPluginData('pointer', 'wireframe', 'player');

const playerInst = defaultVariant.createInstance();
playerInst.name = 'App Preview Studio';
playerFrame.appendChild(playerInst);
playerInst.x = 0;
playerInst.y = 0;

protoPage.flowStartingPoints = [{ nodeId: playerFrame.id, name: 'Pointer App Preview' }];
protoPage.backgrounds = [{ type: 'SOLID', color: { r: 0.88, g: 0.88, b: 0.86 } }];

return {
  pageId: protoPage.id,
  playerFrameId: playerFrame.id,
  studioSetId: studioSet.id,
  variantCount: studioComps.length,
  changeToCount,
  themeReactionCount,
  themeError,
  hotspotCount,
  flowCount: protoPage.flowStartingPoints.length,
  missing,
};

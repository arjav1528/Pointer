// Lays page 03 out as five 1-click switcher sections (Device / State / Theme) backed by canonical Screen / * COMPONENT_SETs on page 03b.
// Run after the screens are drawn; run_screens.mjs writes it as layout_screens.js with AREAS filled in (run_screens.mjs, design/states.toml). Safe to run again.
// AREAS = [{section, title, purpose, states: [[name, label, note], ...]}]. Frames are found by their hidden 'id' tag, never by place.
const AREAS = __AREAS__;
const DEVICES = ['Phone', 'Tablet', 'Desktop'];
const page = figma.root.children.find((p) => p.name.startsWith('03') && !p.name.startsWith('03b'));
if (!page) throw new Error('missing page 03');
let srcPage = figma.root.children.find((p) => p.name.startsWith('03b'));
if (!srcPage) {
  srcPage = figma.createPage();
  srcPage.name = '03b - Screen Sources (Generated)';
  if (typeof figma.root.insertChild === 'function') {
    figma.root.insertChild(figma.root.children.indexOf(page) + 1, srcPage);
  }
}
await page.loadAsync();
await srcPage.loadAsync();
for (const s of ['Regular', 'Medium', 'SemiBold', 'Bold']) {
  await figma.loadFontAsync({ family: 'Montserrat', style: s });
}
const vars = await figma.variables.getLocalVariablesAsync('COLOR');
const V = (n) => {
  const v = vars.find((x) => x.name === n);
  if (!v) throw new Error('no colour ' + n);
  return v;
};
const fill = (n, target) => {
  const v = V(n);
  const rgb = target ? (v.resolveForConsumer(target).value || { r: 0, g: 0, b: 0 }) : { r: 0, g: 0, b: 0 };
  return [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: rgb.r, g: rgb.g, b: rgb.b } }, 'color', v)];
};
function text(parent, s, size, lh, style, colour, x, y, w) {
  const n = figma.createText();
  parent.appendChild(n);
  n.fontName = { family: 'Montserrat', style };
  n.characters = s;
  n.fontSize = size;
  n.lineHeight = { unit: 'PIXELS', value: lh };
  n.fills = fill(colour, n);
  n.resize(w, lh);
  n.textAutoResize = 'HEIGHT';
  n.name = '· ' + s.slice(0, 30);
  n.x = x;
  n.y = y;
  return n;
}
const parseId = (node) => /state: (\w+) · device: (\w+)/.exec(node.getSharedPluginData('pointer', 'id') || '');

let Y = 0;
let srcY = 0;
let totalVariants = 0;
const order = [];
const srcOrder = [];
const sourceSetIds = [];
const stageIds = [];
const missing = [];
const extra = [];

for (const { section, title, purpose, states } of AREAS) {
  const stateLabel = {};
  for (const [st, label] of states) stateLabel[st] = label;

  // Ensure section on Page 03 exists first so the 03b back-link can target sec.id.
  let sec = page.children.find((n) => n.type === 'SECTION' && n.name === section);
  if (!sec) {
    sec = figma.createSection();
    sec.name = section;
    page.appendChild(sec);
  }

  // Ensure source section on Page 03b exists.
  let srcSec = srcPage.children.find((n) => n.type === 'SECTION' && n.name === section);
  if (!srcSec) {
    srcSec = figma.createSection();
    srcSec.name = section;
    srcPage.appendChild(srcSec);
  }

  // Collect canonical source variants already in srcSec.
  const variants = {};
  let set = srcSec.children.find((n) => n.type === 'COMPONENT_SET' && n.name === 'Screen / ' + title) || null;
  if (set) {
    for (const c of set.children) {
      if (c.type !== 'COMPONENT') continue;
      const m = parseId(c);
      if (m) variants[`${m[2]}/${m[1]}`] = c;
    }
  } else {
    for (const c of srcSec.children) {
      if (c.type !== 'COMPONENT') continue;
      const m = parseId(c);
      if (m) variants[`${m[2]}/${m[1]}`] = c;
    }
  }

  // Inspect Page 03 direct FRAME children: convert owned script frames into canonical components on 03b, leave owner frames untouched.
  const seenNew = new Set();
  const extraNodes = [];
  for (const f of [...sec.children]) {
    if (f.type !== 'FRAME') continue;
    if (f.name.startsWith('· ')) continue;
    const m = parseId(f);
    const k = m && `${m[2]}/${m[1]}`;
    const isOwned = Boolean(m && !seenNew.has(k) && f.getSharedPluginData('pointer', 'at') === `${f.x},${f.y}`);
    if (!isOwned) {
      extra.push(f.name);
      extraNodes.push(f);
      continue;
    }
    seenNew.add(k);
    const savedId = f.getSharedPluginData('pointer', 'id');
    const dev = m[2];
    const st = m[1];
    const label = stateLabel[st] || st;
    if (variants[k]) variants[k].remove();
    const comp = figma.createComponentFromNode(f);
    comp.setSharedPluginData('pointer', 'id', savedId);
    comp.name = `Device=${dev}, State=${label}`;
    variants[k] = comp;
  }

  // Order expected variants by row (Phone, Tablet, Desktop) then states order.
  const compList = [];
  for (const dev of DEVICES) {
    for (const [st, label] of states) {
      const k = `${dev}/${st}`;
      const comp = variants[k];
      if (!comp) {
        missing.push(`${title} / ${label} / ${dev}`);
        continue;
      }
      comp.name = `Device=${dev}, State=${label}`;
      compList.push({ dev, st, label, comp });
    }
  }

  const rawComps = compList.map((item) => item.comp);
  totalVariants += rawComps.length;
  let setContainer = set;
  if (rawComps.length >= 2) {
    if (!set) {
      for (const c of rawComps) if (c.parent !== srcSec) srcSec.appendChild(c);
      set = figma.combineAsVariants(rawComps, srcSec);
    } else {
      for (const c of rawComps) if (c.parent !== set) set.appendChild(c);
    }
    set.name = 'Screen / ' + title;
    set.description = `${title} screen -- ${purpose} Canonical generated source (${rawComps.length} variants across Phone, Tablet, Desktop). Do not edit by hand; copy an instance to Page 05.`;
    setContainer = set;
    sourceSetIds.push(set.id);

    const PAD = 48;
    const GAP = 48;
    let ry = PAD;
    let maxRight = PAD;
    for (const dev of DEVICES) {
      const row = compList.filter((item) => item.dev === dev);
      if (!row.length) continue;
      let rx = PAD;
      let rowH = 0;
      for (const { comp } of row) {
        comp.x = rx;
        comp.y = ry;
        rx += comp.width + GAP;
        rowH = Math.max(rowH, comp.height);
      }
      maxRight = Math.max(maxRight, rx - GAP);
      ry += rowH + GAP;
    }
    set.resizeWithoutConstraints(maxRight + PAD, Math.max(ry - GAP + PAD, PAD * 2));
  } else if (rawComps.length === 1) {
    const only = rawComps[0];
    if (only.parent !== srcSec) srcSec.appendChild(only);
    only.name = 'Screen / ' + title;
    only.description = `${title} screen -- ${purpose} Canonical generated source (1 variant). Do not edit by hand; copy an instance to Page 05.`;
    setContainer = only;
    sourceSetIds.push(only.id);
  }

  // Build/update srcSec header on Page 03b.
  for (const c of [...srcSec.children]) {
    if (c.type === 'TEXT' && c.name.startsWith('· ')) c.remove();
  }
  const srcHeadW = Math.max(setContainer ? setContainer.width : 1200, 800);
  text(srcSec, `Screen / ${title}`, 48, 56, 'Bold', 'Colour/text', 48, 40, srcHeadW);
  text(srcSec, purpose, 18, 26, 'Medium', 'Colour/textMuted', 48, 100, srcHeadW);
  const backLink = text(srcSec, '<- Back to 03 Existing Screens', 14, 22, 'SemiBold', 'Colour/text', 48, 136, srcHeadW);
  backLink.textDecoration = 'UNDERLINE';
  backLink.hyperlink = { type: 'NODE', value: sec.id };
  if (setContainer) {
    setContainer.x = 48;
    setContainer.y = 180;
  }
  const srcW = Math.max(1200, ...srcSec.children.map((c) => c.x + c.width + 48));
  const srcH = Math.max(260, ...srcSec.children.map((c) => c.y + c.height + 48));
  srcSec.resizeWithoutConstraints(srcW, srcH);
  srcSec.fills = fill('Colour/surface', srcSec);
  srcSec.x = 0;
  srcSec.y = srcY;
  srcY += srcSec.height + 200;
  srcOrder.push(srcSec);

  // Build/update the 1-click switcher section on Page 03.
  for (const c of [...sec.children]) {
    if ((c.type === 'TEXT' || c.type === 'FRAME') && c.name.startsWith('· ')) c.remove();
  }
  const SEC_W = 1600;
  const SEC_H = 1360;
  const M = 80;
  let secW = SEC_W;
  let secH = SEC_H;
  for (const ef of extraNodes) {
    secW = Math.max(secW, ef.x + ef.width + M);
    secH = Math.max(secH, ef.y + ef.height + M);
  }
  sec.resizeWithoutConstraints(secW, secH);
  sec.fills = fill('Colour/surface', sec);

  text(sec, title, 48, 56, 'Bold', 'Colour/text', M, 44, 1440);
  text(sec, purpose, 18, 26, 'Medium', 'Colour/textMuted', M, 104, 1440);
  text(
    sec,
    'Click the screen once -> Right sidebar: Device & State dropdowns, and Appearance -> Variable mode -> Colour -> Dark. Copy (Cmd+C) to Page 05 to edit.',
    14,
    22,
    'Medium',
    'Colour/textMuted',
    M,
    138,
    1440,
  );
  let linkLabel = `Inspect all ${rawComps.length} source variants on 03b ->`;
  if (title === 'Semester') {
    linkLabel += '  (Short screen changes Phone height to 560 px; Tablet/Desktop use shorter sample content.)';
  }
  const link = text(sec, linkLabel, 14, 22, 'SemiBold', 'Colour/text', M, 168, 1440);
  link.textDecoration = 'UNDERLINE';
  if (setContainer) link.hyperlink = { type: 'NODE', value: setContainer.id };

  // Reuse or create the single direct-child stage instance inside sec.
  const defaultEntry =
    compList.find((item) => item.dev === 'Phone' && item.st === states[0]?.[0]) ||
    compList.find((item) => item.dev === 'Phone') ||
    compList[0];
  let inst = null;
  for (const c of [...sec.children]) {
    if (c.type !== 'INSTANCE' || c.getSharedPluginData('pointer', 'stage') !== section) continue;
    let main = null;
    try {
      main = typeof c.getMainComponentAsync === 'function' ? await c.getMainComponentAsync() : c.mainComponent;
    } catch (_) {
      main = c.mainComponent || null;
    }
    const valid = Boolean(main && !main.removed && (main === setContainer || (set && main.parent === set)));
    if (valid && !inst) {
      inst = c;
    } else if (!valid) {
      c.remove();
    }
  }
  if (!inst && defaultEntry) {
    inst = defaultEntry.comp.createInstance();
    sec.appendChild(inst);
  }
  if (inst) {
    inst.setSharedPluginData('pointer', 'stage', section);
    inst.name = title;
    inst.x = M;
    inst.y = 240;
    stageIds.push(inst.id);
    const needW = Math.max(secW, inst.x + inst.width + M);
    const needH = Math.max(secH, inst.y + inst.height + M);
    if (needW !== sec.width || needH !== sec.height) sec.resizeWithoutConstraints(needW, needH);
  }

  sec.x = 0;
  sec.y = Y;
  Y += sec.height + 120;
  order.push(sec);
}

for (const s of order.slice().reverse()) page.appendChild(s);
for (const s of srcOrder.slice().reverse()) srcPage.appendChild(s);
const bg = [{ type: 'SOLID', color: { r: 0.88, g: 0.88, b: 0.86 } }];
page.backgrounds = bg;
srcPage.backgrounds = bg;
return {
  mutatedNodeIds: order.map((s) => s.id),
  sourceSetIds,
  stageIds,
  missing,
  extra,
  variantCount: totalVariants,
  height: Y,
};

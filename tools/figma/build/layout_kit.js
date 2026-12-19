// Lays page 02 out: three titled groups, zero-overlap 2-column card catalog, hoisted set descriptions.
// Run after the kit is drawn; run_kit.mjs writes it as layout_kit.js with NOTES filled in (design/widget_notes.json). Safe to run again.
const NOTES = __NOTES__;
const page = figma.root.children.find((p) => p.name.startsWith('02'));
await figma.setCurrentPageAsync(page);
for (const s of ['Bold', 'Medium']) await figma.loadFontAsync({ family: 'Montserrat', style: s });
const colorVars = await figma.variables.getLocalVariablesAsync('COLOR');
const floatVars = await figma.variables.getLocalVariablesAsync('FLOAT');
const V = (n) => { const v = colorVars.find((x) => x.name === n); if (!v) throw new Error('no colour ' + n); return v; };
const Vopt = (n) => colorVars.find((x) => x.name === n) || null;
const paintOf = (v) => {
  const resolved = v.resolveForConsumer ? v.resolveForConsumer(page)?.value : null;
  const base = { type: 'SOLID', color: resolved ? { r: resolved.r, g: resolved.g, b: resolved.b } : { r: 0, g: 0, b: 0 } };
  return [figma.variables.setBoundVariableForPaint(base, 'color', v)];
};
const fill = (n) => paintOf(V(n));
const outlineVar = Vopt('Colour/outline');
const outlineStroke = () => outlineVar ? paintOf(outlineVar) : [{ type: 'SOLID', color: { r: 0.86, g: 0.86, b: 0.84 } }];
const radiiCard = floatVars.find((x) => x.name === 'Radii/card') || null;
const isOwner = (n) => n.type === 'COMPONENT' || n.type === 'COMPONENT_SET';

const PAD = 48, GAP = 24, CARD_W = 1080, WIDE_W = 2184, CARD_PAD = 24, HEAD = 340, GAP_SEC = 80;
const INNER_CARD = CARD_W - 2 * CARD_PAD;
const INNER_WIDE = WIDE_W - 2 * CARD_PAD;
const WIDE_SEC = WIDE_W + 2 * PAD;
const NARROW_SEC = CARD_W + 2 * PAD;
const TOTAL_W = 4 * WIDE_SEC + 3 * GAP_SEC; // 9360

function text(parent, s, size, lh, style, colour, x, y, w, name) {
  const n = figma.createText(); parent.appendChild(n);
  n.fontName = { family: 'Montserrat', style }; n.characters = s; n.fontSize = size; n.lineHeight = { unit: 'PIXELS', value: lh };
  n.fills = fill(colour);
  n.resize(w, lh);
  n.textAutoResize = 'HEIGHT';
  n.name = name || ('· ' + s.slice(0, 30));
  if (x != null) n.x = x;
  if (y != null) n.y = y;
  return n;
}

// Versions of one widget: one column while that stays short, else side by side.
function grid(set, maxW) {
  const pad = 24, gap = 24, vs = set.children;
  if (!vs.length) return;
  const oneCol = vs.every((v) => v.width > 300) && vs.reduce((s, v) => s + v.height + gap, 0) <= 560;
  let x = pad, y = pad, rowH = 0, right = 0; const at = [];
  for (const v of vs) {
    if (x > pad && (oneCol || x + v.width + pad > maxW)) { x = pad; y += rowH + gap; rowH = 0; }
    at.push([v, x, y]); x += v.width + gap; rowH = Math.max(rowH, v.height); right = Math.max(right, x - gap);
  }
  set.resizeWithoutConstraints(right + pad, y + rowH + pad);
  for (const [v, vx, vy] of at) { v.x = vx; v.y = vy; }
}

// Unwrap any Card · frames left by a previous run without touching children of COMPONENT / COMPONENT_SET / INSTANCE.
function unwrapSection(sec) {
  const collect = (node, owners, examples) => {
    for (const c of [...node.children]) {
      if (c.name.startsWith('Example: ')) { examples.push(c); continue; }
      if (c.type === 'COMPONENT' || c.type === 'COMPONENT_SET') { owners.push(c); continue; }
      if (c.type === 'INSTANCE') continue;
      if (c.children && c.children.length) collect(c, owners, examples);
    }
  };
  for (const c of [...sec.children]) {
    if (c.type === 'FRAME' && c.name.startsWith('Card · ')) {
      const owners = [], examples = [];
      collect(c, owners, examples);
      for (const n of owners) sec.appendChild(n);
      for (const n of examples) sec.appendChild(n);
      c.remove();
    } else if (c.type === 'TEXT' && c.name.startsWith('· ')) {
      c.remove();
    }
  }
}

// Build a clean set-level description from the note plus any non-sig lines from the first variant.
function setDescription(set, note) {
  const first = set.children.find((v) => v.type === 'COMPONENT');
  const common = first && first.description
    ? first.description.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('sig:'))
    : [];
  const parts = [];
  if (note) parts.push(note);
  for (const line of common) if (!parts.includes(line)) parts.push(line);
  return parts.join('\n');
}

// Continuous interval skyline packer over [0, totalW].
function placeOnSkyline(placed, secW, secH, minY, totalW, gap) {
  const xs = new Set([0]);
  for (const r of placed) {
    const rx = r.x + r.w + gap;
    if (rx + secW <= totalW) xs.add(rx);
  }
  let bestX = 0, bestY = Infinity;
  for (const x of [...xs].sort((a, b) => a - b)) {
    if (x + secW > totalW) continue;
    let y = minY;
    for (const r of placed) {
      if (x < r.x + r.w + gap && x + secW + gap > r.x) y = Math.max(y, r.y + r.h + gap);
    }
    if (y < bestY - 1 || (Math.abs(y - bestY) <= 1 && x < bestX)) { bestY = y; bestX = x; }
  }
  placed.push({ x: bestX, y: bestY, w: secW, h: secH });
  return { x: bestX, y: bestY };
}

const ONE = /^(Marks|Stats|Calendar|Reviews|Resources|More|Offshoot)/, ADMIN = /^Admin/;
const GROUPS = [
  ['shared', 'Shared widgets', 'Used on many screens, so look here first. Drag a widget into your screen. An "Example" beside it is only there to look at.', (n) => !ONE.test(n) && !ADMIN.test(n)],
  ['feature', 'Made for one screen', 'Parts that belong to a single screen, such as Stats or Reviews.', (n) => ONE.test(n)],
  ['admin', 'Admin widgets', 'Parts of the Controls pages. Students never see these.', (n) => ADMIN.test(n)],
];

for (const c of [...page.children]) if (c.type === 'FRAME' && c.name.startsWith('· ')) c.remove();
const keys = Object.keys(NOTES), rank = (test) => { const i = keys.findIndex(test); return i < 0 ? keys.length : i; };
const secs = page.children.filter((n) => n.type === 'SECTION').sort((a, b) => rank((k) => k.startsWith(a.name + '/')) - rank((k) => k.startsWith(b.name + '/')));
const order = [], noNote = []; let Y = 0, widgets = 0;

for (const [key, title, line, pick] of GROUPS) {
  const head = figma.createFrame(); head.name = '· ' + title; page.appendChild(head); head.resize(TOTAL_W, HEAD); head.x = 0; head.y = Y;
  head.fills = fill('Colour/surface'); head.cornerRadius = 24;
  head.setSharedPluginData('pointer', 'group', key);
  text(head, title, 140, 168, 'Bold', 'Colour/text', 80, 56, TOTAL_W - 160);
  text(head, line, 44, 56, 'Medium', 'Colour/textMuted', 80, 236, TOTAL_W - 160);
  order.push(head);

  const minY = Y + HEAD + GAP_SEC;
  const placed = [];
  for (const sec of secs.filter((s) => pick(s.name))) {
    unwrapSection(sec);
    const place = (o) => rank((k) => k === sec.name + '/' + o.name.split('/').pop());
    const blocks = sec.children.filter(isOwner).sort((a, b) => place(a) - place(b)).map((o) => {
      const cls = o.name.split('/').pop(), note = NOTES[sec.name + '/' + cls], ex = sec.children.find((c) => c.name === 'Example: ' + cls);
      if (!note) noNote.push(sec.name + '/' + cls);
      if (o.type === 'COMPONENT_SET') {
        const desc = setDescription(o, note);
        if (o.description !== desc) o.description = desc;
        grid(o, sec.name === 'Templates' ? INNER_WIDE : INNER_CARD);
      }
      const combinedW = ex ? o.width + GAP + ex.width : o.width;
      const isWide = sec.name === 'Templates' || o.width > INNER_CARD || (!!ex && o.width > 600 && combinedW > INNER_CARD);
      if (isWide && o.type === 'COMPONENT_SET' && sec.name !== 'Templates') grid(o, INNER_WIDE);
      const cardW = isWide ? WIDE_W : CARD_W;
      const innerW = cardW - 2 * CARD_PAD;
      const beside = !!(ex && o.width + GAP + ex.width <= innerW);
      const cw = !ex ? o.width : beside ? o.width + GAP + ex.width : Math.max(o.width, ex.width);
      const estH = CARD_PAD * 2 + 30 + (note ? 8 + 22 : 0) + 16 + (ex ? (beside ? Math.max(o.height, ex.height + 24) : o.height + 16 + ex.height + 24) : o.height);
      return { o, cls, note, ex, isWide, cardW, innerW, beside, cw, estH };
    });
    widgets += blocks.length;

    const singleCol = blocks.every((b) => !b.isWide) && (blocks.length <= 1 || blocks.reduce((s, b) => s + b.estH + GAP, 0) <= 1400);
    const cols = singleCol ? 1 : 2;
    const secW = cols === 1 ? NARROW_SEC : WIDE_SEC;
    sec.resizeWithoutConstraints(secW, 20000);
    // A template is an empty page: give it surface ground; sections draw the paint's own colour, not the variable's, so pass both.
    const ground = V(sec.name === 'Templates' ? 'Colour/surface' : 'Colour/background');
    const resolvedGround = ground.resolveForConsumer ? ground.resolveForConsumer(sec)?.value : null;
    sec.fills = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: resolvedGround ? { r: resolvedGround.r, g: resolvedGround.g, b: resolvedGround.b } : { r: 0.95, g: 0.95, b: 0.95 } }, 'color', ground)];

    const secTitle = sec.name.replace(/^Admin: /, '');
    const top = text(sec, secTitle[0].toUpperCase() + secTitle.slice(1), 56, 68, 'Bold', 'Colour/text', PAD, 40, secW - 2 * PAD);
    const startY = 40 + top.height + 40;
    const colY = Array(cols).fill(startY);

    for (const b of blocks) {
      const card = figma.createFrame();
      sec.appendChild(card);
      card.name = 'Card · ' + b.cls;
      card.layoutMode = 'VERTICAL';
      card.paddingTop = card.paddingBottom = card.paddingLeft = card.paddingRight = CARD_PAD;
      card.itemSpacing = 16;
      card.fills = fill('Colour/surface');
      card.strokes = outlineStroke();
      card.strokeWeight = 1;
      card.cornerRadius = 16;
      if (radiiCard) {
        for (const rk of ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius']) {
          card.setBoundVariable(rk, radiiCard);
        }
      }
      card.resize(b.cardW, 100);
      card.layoutSizingHorizontal = 'FIXED';
      card.layoutSizingVertical = 'HUG';

      const hdr = figma.createFrame();
      card.appendChild(hdr);
      hdr.name = 'Header';
      hdr.layoutMode = 'VERTICAL';
      hdr.itemSpacing = 8;
      hdr.fills = [];
      hdr.resize(b.innerW, 40);
      hdr.layoutSizingHorizontal = 'FIXED';
      hdr.layoutSizingVertical = 'HUG';

      const titleNode = text(hdr, b.cls, 24, 30, 'Bold', 'Colour/text', 0, 0, b.innerW, b.cls);
      titleNode.layoutSizingHorizontal = 'FILL';
      if (b.note) {
        const noteNode = text(hdr, b.note, 16, 22, 'Medium', 'Colour/textMuted', 0, 0, b.innerW, 'Description');
        noteNode.layoutSizingHorizontal = 'FILL';
      }

      const preview = figma.createFrame();
      card.appendChild(preview);
      preview.name = 'Preview';
      preview.fills = [];
      preview.layoutMode = b.ex && b.beside ? 'HORIZONTAL' : 'VERTICAL';
      preview.itemSpacing = b.ex && b.beside ? GAP : 16;
      preview.counterAxisAlignItems = 'MIN';
      preview.resize(b.innerW, Math.max(1, b.o.height));
      preview.layoutSizingHorizontal = 'FIXED';
      preview.layoutSizingVertical = 'HUG';

      preview.appendChild(b.o);
      if (b.ex) {
        const exWrap = figma.createFrame();
        preview.appendChild(exWrap);
        exWrap.name = 'Example wrap';
        exWrap.layoutMode = 'VERTICAL';
        exWrap.itemSpacing = 8;
        exWrap.fills = [];
        const exW = Math.max(100, b.ex.width);
        exWrap.resize(exW, b.ex.height + 24);
        exWrap.layoutSizingHorizontal = 'HUG';
        exWrap.layoutSizingVertical = 'HUG';
        text(exWrap, 'Example', 13, 16, 'Bold', 'Colour/textMuted', 0, 0, exW, 'Example label');
        exWrap.appendChild(b.ex);
      }

      const col = b.isWide ? 0 : cols > 1 && colY[1] < colY[0] ? 1 : 0;
      const x = PAD + col * (CARD_W + GAP);
      const y = b.isWide ? Math.max(...colY) : colY[col];
      card.x = x; card.y = y;
      const ch = card.height;
      if (b.isWide) colY.fill(y + ch + GAP);
      else colY[col] = y + ch + GAP;
    }

    const secH = blocks.length ? Math.max(...colY) - GAP + PAD : startY + PAD;
    sec.resizeWithoutConstraints(secW, secH);
    const pos = placeOnSkyline(placed, secW, secH, minY, TOTAL_W, GAP_SEC);
    sec.x = pos.x; sec.y = pos.y;
    order.push(sec);
  }
  Y = Math.max(...placed.map((r) => r.y + r.h), Y + HEAD) + 200;
}

for (const n of order.slice().reverse()) page.appendChild(n); // the layer list reads top to bottom like the page
page.backgrounds = [{ type: 'SOLID', color: { r: 0.88, g: 0.88, b: 0.86 } }]; // light, so Figma writes frame names dark

const overlaps = [];
const checkOverlaps = (scope, list) => {
  for (const [i, a] of list.entries()) {
    for (const b of list.slice(i + 1)) {
      if (a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1) {
        overlaps.push([scope, a.name, b.name]);
      }
    }
  }
};
checkOverlaps('PAGE', order);
for (const sec of order) if (sec.type === 'SECTION') checkOverlaps(sec.name, sec.children);

let emptySetDesc = 0;
for (const s of page.findAll((n) => n.type === 'COMPONENT_SET')) {
  if (!s.description || !s.description.trim()) emptySetDesc++;
}

return { mutatedNodeIds: order.map((n) => n.id), sections: order.length - GROUPS.length, widgets, noNote, overlaps, emptySetDesc, width: TOTAL_W, height: Y };

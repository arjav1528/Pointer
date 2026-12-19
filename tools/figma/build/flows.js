// Builds four static user-flow diagrams on Page 04 - User Flows using live linked instances from Page 03b Screen / * COMPONENT_SETs.
// Self-contained and idempotent: only removes sections tagged sharedPluginData('pointer', 'flow'), never manual user nodes.
const flowPage = figma.root.children.find((p) => p.name.startsWith('04'));
if (!flowPage) throw new Error('missing page 04');
const srcPage = figma.root.children.find((p) => p.name.startsWith('03b'));
if (!srcPage) throw new Error('missing page 03b');

await flowPage.loadAsync();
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
  n.name = s.slice(0, 40);
  n.x = x;
  n.y = y;
  return n;
}

// Remove only previously generated flow sections.
for (const n of [...flowPage.children]) {
  if (n.type === 'SECTION' && Boolean(n.getSharedPluginData('pointer', 'flow'))) {
    n.remove();
  }
}

// Look up Screen / * COMPONENT_SETs on Page 03b.
const sets = {};
for (const node of srcPage.findAll((n) => n.type === 'COMPONENT_SET' && n.name.startsWith('Screen / '))) {
  sets[node.name.slice('Screen / '.length)] = node;
}

const JOURNEYS = [
  {
    key: 'semester',
    screen: 'Semester',
    title: 'Flow 1 · Semester -- Track & update courses',
    device: 'Phone',
    steps: [
      ['Default', '1. Current grades & SGPA/CGPA'],
      ['Short screen', '2. Compact 560 px viewport check'],
      ['Pull to clear', '3. Clear-all gesture state'],
      ['Empty', '4. Empty term ready to add courses'],
    ],
  },
  {
    key: 'stats',
    screen: 'Stats',
    title: 'Flow 2 · Stats -- Check progress & targets',
    device: 'Phone',
    steps: [
      ['Default', '1. Progress & target overview'],
      ['Degree', '2. Degree requirements breakdown'],
      ['Minor', '3. Minor progress breakdown'],
    ],
  },
  {
    key: 'calendar',
    screen: 'Calendar',
    title: 'Flow 3 · Calendar -- Browse & filter schedule',
    device: 'Phone',
    steps: [
      ['Default', '1. Month view & upcoming exams'],
      ['Filter empty', '2. Empty filter result state'],
      ['Offline', '3. Offline cached schedule notice'],
    ],
  },
  {
    key: 'controls',
    screen: 'Controls',
    title: 'Flow 4 · Controls -- Administer campus & roster',
    device: 'Desktop',
    steps: [
      ['Owner', '1. Owner full People & Tools'],
      ['Roster loading', '2. Pending roster load state'],
      ['Admin', '3. Admin scoped view'],
      ['View as role', '4. Role preview lens'],
    ],
  },
];

const PAD = 56;
const STEP_GAP = 72;
const CAP_H = 40;
const TOP_Y = PAD + 116;
const BADGE_W = 44;
const BADGE_H = 32;

const flowIds = [];
const missing = [];
let instanceCount = 0;
let Y = 0;

for (const journey of JOURNEYS) {
  const sec = figma.createSection();
  sec.name = journey.title;
  flowPage.appendChild(sec);
  sec.setSharedPluginData('pointer', 'flow', journey.key);
  sec.fills = fill('Colour/surface', sec);

  const set = sets[journey.screen];
  let curX = PAD;
  let maxRight = PAD + 800;
  let maxBottom = TOP_Y + 120;
  let prev = null;

  for (const [stateLabel, caption] of journey.steps) {
    const variantName = `Device=${journey.device}, State=${stateLabel}`;
    const variant = set ? set.children.find((c) => c.type === 'COMPONENT' && c.name === variantName) : null;
    if (!variant) {
      missing.push(`${journey.screen} / ${stateLabel} / ${journey.device}`);
      continue;
    }

    const inst = variant.createInstance();
    sec.appendChild(inst);
    inst.name = `${journey.screen} / ${stateLabel}`;
    inst.x = curX;
    inst.y = TOP_Y + CAP_H;
    instanceCount += 1;

    text(sec, caption, 16, 22, 'Bold', 'Colour/text', curX, TOP_Y, inst.width);

    if (prev) {
      const badge = figma.createFrame();
      sec.appendChild(badge);
      badge.name = 'Arrow ->';
      badge.resize(BADGE_W, BADGE_H);
      badge.layoutMode = 'HORIZONTAL';
      badge.primaryAxisAlignItems = 'CENTER';
      badge.counterAxisAlignItems = 'CENTER';
      badge.fills = fill('Colour/background', badge);
      badge.cornerRadius = 16;
      badge.x = prev.right + (STEP_GAP - BADGE_W) / 2;
      badge.y = TOP_Y + CAP_H + Math.min(prev.height, inst.height) / 2 - BADGE_H / 2;

      const arrow = figma.createText();
      badge.appendChild(arrow);
      arrow.name = '->';
      arrow.fontName = { family: 'Montserrat', style: 'Bold' };
      arrow.characters = '->';
      arrow.fontSize = 16;
      arrow.lineHeight = { unit: 'PIXELS', value: 20 };
      arrow.fills = fill('Colour/text', arrow);
      arrow.resize(24, 20);
      arrow.textAlignHorizontal = 'CENTER';
      arrow.textAutoResize = 'NONE';
    }

    prev = { right: inst.x + inst.width, height: inst.height };
    maxRight = Math.max(maxRight, prev.right);
    maxBottom = Math.max(maxBottom, inst.y + inst.height);
    curX = prev.right + STEP_GAP;
  }

  const headW = maxRight - PAD;
  text(sec, journey.title, 40, 48, 'Bold', 'Colour/text', PAD, PAD, headW);
  text(
    sec,
    'Linked instances from 03b (static sequence diagram, not a live runtime simulation).',
    15,
    22,
    'Medium',
    'Colour/textMuted',
    PAD,
    PAD + 56,
    headW,
  );

  sec.resizeWithoutConstraints(maxRight + PAD, maxBottom + PAD);
  sec.x = 0;
  sec.y = Y;
  Y += sec.height + 120;
  flowIds.push(sec.id);
}

flowPage.backgrounds = [{ type: 'SOLID', color: { r: 0.88, g: 0.88, b: 0.86 } }];
return {
  flowIds,
  flowCount: flowIds.length,
  instanceCount,
  missing,
  height: Y,
};

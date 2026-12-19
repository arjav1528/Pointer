// Short launchpad Guide frame on page 00. Paste sections_prelude.js first. Run last so links resolve across pages 01-05.
// Idempotent: the "Guide" frame is rebuilt in place (same x, y).
const P0 = figma.root.children.find((p) => p.id === '0:1') || figma.root.children.find((p) => p.name.startsWith('00'));
if (!P0) throw new Error('missing page 00');

const findPage = (pred) => figma.root.children.find(pred);

// 03 screen switchers (top-to-bottom by y)
const p03 = findPage((p) => p.name.startsWith('03') && !p.name.startsWith('03b'));
let screenLinks = [];
if (p03) {
  await p03.loadAsync();
  screenLinks = p03.children
    .filter((n) => n.type === 'SECTION')
    .sort((a, b) => a.y - b.y)
    .map((n) => [n.name, n.id]);
}

// 02 catalog: 3 group header frames (prefer sharedPluginData('pointer', 'group'), fallback to frame name)
const p02 = findPage((p) => p.name.startsWith('02'));
const catalogLinks = [];
if (p02) {
  await p02.loadAsync();
  const groupDefs = [
    ['shared', 'Shared widgets', '· Shared widgets'],
    ['feature', 'Feature widgets', '· Made for one screen'],
    ['admin', 'Admin widgets', '· Admin widgets'],
  ];
  for (const [key, label, fallbackName] of groupDefs) {
    const target =
      p02.children.find((n) => n.getSharedPluginData('pointer', 'group') === key) ||
      p02.children.find((n) => n.name === fallbackName);
    if (target) catalogLinks.push([label, target.id]);
  }
}

// Explore links: Foundations, User flows, Generated sources, Feature development
const exploreLinks = [...catalogLinks];
const p01 = findPage((p) => p.name.startsWith('01'));
if (p01) {
  await p01.loadAsync();
  const first01 = p01.children.slice().sort((a, b) => a.y - b.y).find((n) => n.type === 'FRAME') || p01.children[0];
  if (first01) exploreLinks.push(['Foundations', first01.id]);
}
const p04 = findPage((p) => p.name.startsWith('04') && !p.name.startsWith('04b'));
if (p04) {
  await p04.loadAsync();
  const first04 = p04.children.filter((n) => n.type === 'SECTION').sort((a, b) => a.y - b.y)[0] || p04.children[0];
  if (first04) exploreLinks.push(['User flows', first04.id]);
}
const p04b = findPage((p) => p.name.startsWith('04b'));
if (p04b) {
  await p04b.loadAsync();
  const startId = (p04b.flowStartingPoints && p04b.flowStartingPoints[0] && p04b.flowStartingPoints[0].nodeId) || null;
  const first04b =
    (startId && p04b.children.find((n) => n.id === startId)) ||
    p04b.children.find((n) => n.getSharedPluginData('pointer', 'wireframe') === 'phone:semester') ||
    p04b.children[0];
  if (first04b) exploreLinks.push(['Interactive wireframe (Play)', first04b.id]);
}
const p03b = findPage((p) => p.name.startsWith('03b'));
if (p03b) {
  await p03b.loadAsync();
  const first03b = p03b.children.filter((n) => n.type === 'SECTION').sort((a, b) => a.y - b.y)[0] || p03b.children[0];
  if (first03b) exploreLinks.push(['Generated sources', first03b.id]);
}
const p05 = findPage((p) => p.name.startsWith('05'));
if (p05) {
  await p05.loadAsync();
  const target05 = p05.findOne((n) => n.id === '117:17580') || p05.children[0];
  if (target05) exploreLinks.push(['Feature development', target05.id]);
}

await figma.setCurrentPageAsync(P0);
const old = P0.children.find((c) => c.name === 'Guide');
const g = box(P0, 'Guide', { gap: 28, pad: 64, fill: 'Colour/surface' });
g.resize(960, 100);
g.layoutSizingHorizontal = 'FIXED';
g.layoutSizingVertical = 'HUG';
radius(g, 'Radii/card');
strokeV(g, 'Colour/outline');
if (old) {
  g.x = old.x;
  g.y = old.y;
  old.remove();
} else {
  g.x = 0;
  g.y = 0;
}

const W = { fill: true };
const head = (t) => txt(g, t, 'title', 'Colour/text', { ...W, name: 'Heading ' + t });
const line = (t, c = 'Colour/text') => txt(g, t, 'body', c, { ...W, name: t.slice(0, 40) });
let linkCount = 0;
async function jump(name, list) {
  const row = wrap(g, name, 12);
  for (const [label, id] of list) {
    const chip = box(row, 'Link ' + label, { dir: 'HORIZONTAL', pad: 12, fill: 'Colour/background' });
    radius(chip, 'Radii/chip');
    const t = await txt(chip, label, 'body', 'Colour/text', { name: label });
    t.hyperlink = { type: 'NODE', value: id };
    t.textDecoration = 'UNDERLINE';
    linkCount += 1;
  }
}

await txt(g, 'Pointer Design System', 'display', 'Colour/text', { ...W, name: 'Title' });
await line('The Pointer app in Figma: browse five screen switchers, find widgets, and design new features safely.', 'Colour/textMuted');

await head('How to work');
for (const t of [
  '1. Pick a screen below. Click it once to switch Device (Phone / Tablet / Desktop), State, or Theme (Appearance -> Variable mode -> Colour -> Dark).',
  '2. Copy the screen (Cmd+C) and paste it onto 05 - Feature Development (Cmd+V).',
  '3. Edit your copy: drag widgets from the Assets tab and double-click text. For structural edits, detach only the copied outer screen wrapper -- never detach nested library widgets.',
]) await line(t);

await head('Browse screens');
await jump('Screens', screenLinks);

await head('Find a widget & explore');
await jump('Explore', exploreLinks);

await head('Rules');
for (const t of [
  'Do not edit pages 03 or 03b directly. They are regenerated from the app; work in your copy on page 05.',
  'Use Colour/* variables and Type/* styles so light and dark mode switch automatically.',
  'Keep library widgets linked; do not detach nested components.',
  'App code only changes when pulled through a PR. Nothing you draw here breaks production.',
]) await line(t);

P0.backgrounds = [{ type: 'SOLID', color: { r: 0.88, g: 0.88, b: 0.86 } }];
return { id: g.id, x: g.x, y: g.y, w: g.width, h: g.height, links: linkCount };

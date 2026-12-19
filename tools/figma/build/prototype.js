// Idempotent interactive wireframe builder for page "04b - Interactive Wireframe".
// Builds clickable Phone (390x844) and Desktop (1440x900) flows backed by live instances of 03b Screen / * variants.
// Manual user additions on 04b (nodes without sharedPluginData('pointer', 'wireframe')) are left untouched.

for (const style of ['Regular', 'Medium', 'SemiBold', 'Bold']) {
  await figma.loadFontAsync({ family: 'Montserrat', style });
}

const allVars = await figma.variables.getLocalVariablesAsync();
const findVar = (name) => allVars.find((v) => v.name === name && (!v.resolvedType || v.resolvedType === 'COLOR')) || null;

function hexRGB(h) {
  h = h.replace('#', '');
  return {
    r: parseInt(h.slice(0, 2), 16) / 255,
    g: parseInt(h.slice(2, 4), 16) / 255,
    b: parseInt(h.slice(4, 6), 16) / 255,
  };
}

function fillPaint(name, target, fallbackHex = '#808080', opacity = 1) {
  const v = findVar(name);
  if (v) {
    let color = hexRGB(fallbackHex);
    try {
      const res = target && v.resolveForConsumer ? v.resolveForConsumer(target) : null;
      if (res && res.value && typeof res.value.r === 'number') {
        color = { r: res.value.r, g: res.value.g, b: res.value.b };
      }
    } catch (e) {}
    const base = opacity < 1 ? { type: 'SOLID', color, opacity } : { type: 'SOLID', color };
    return [figma.variables.setBoundVariableForPaint(base, 'color', v)];
  }
  const color = hexRGB(fallbackHex);
  return [opacity < 1 ? { type: 'SOLID', color, opacity } : { type: 'SOLID', color }];
}

function fillPaintAny(names, target, fallbackHex = '#808080', opacity = 1) {
  for (const name of names) {
    if (findVar(name)) return fillPaint(name, target, fallbackHex, opacity);
  }
  const color = hexRGB(fallbackHex);
  return [opacity < 1 ? { type: 'SOLID', color, opacity } : { type: 'SOLID', color }];
}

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

function findVariant(title, device, stateLabel) {
  const set = p03b.findOne((n) => n.type === 'COMPONENT_SET' && n.name === 'Screen / ' + title);
  if (!set) return null;
  const want = `Device=${device}, State=${stateLabel}`;
  const exact = set.children.find((n) => n.type === 'COMPONENT' && n.name === want);
  if (exact) return exact;
  return set.children.find((n) => {
    if (n.type !== 'COMPONENT') return false;
    const parts = n.name.split(',').map((s) => s.trim());
    return parts.includes(`Device=${device}`) && parts.includes(`State=${stateLabel}`);
  }) || null;
}

const DESTINATIONS = [
  { key: 'semester', title: 'Semester', state: 'Default', short: 'Actual' },
  { key: 'stats', title: 'Stats', state: 'Default', short: 'Stats' },
  { key: 'calendar', title: 'Calendar', state: 'Default', short: 'Calendar' },
  { key: 'more', title: 'More', state: 'Default', short: 'More' },
  { key: 'controls', title: 'Controls', state: 'Owner', short: 'Controls' },
];

const missing = [];
const phoneFrames = [];
const phoneButtons = [];
const desktopFrames = [];
const desktopButtons = [];

// Flow 1: Phone App (390x844)
for (let i = 0; i < DESTINATIONS.length; i++) {
  const dest = DESTINATIONS[i];
  const fr = figma.createFrame();
  protoPage.appendChild(fr);
  fr.name = 'Phone · ' + dest.title;
  fr.x = i * (390 + 80);
  fr.y = 0;
  fr.resize(390, 844);
  fr.layoutMode = 'NONE';
  fr.clipsContent = true;
  fr.fills = fillPaint('Colour/background', fr, '#F6F5F2');
  fr.setSharedPluginData('pointer', 'wireframe', 'phone:' + dest.key);

  const variant = findVariant(dest.title, 'Phone', dest.state);
  if (variant) {
    const inst = variant.createInstance();
    inst.name = dest.title + ' Screen';
    fr.appendChild(inst);
    inst.x = 0;
    inst.y = 0;
  } else {
    missing.push(`Phone: Screen / ${dest.title} (${dest.state})`);
  }

  // Pinned interactive bottom navigation bar
  const nav = figma.createFrame();
  fr.appendChild(nav);
  nav.name = 'Interactive Nav';
  nav.x = 16;
  nav.y = 764;
  nav.layoutMode = 'HORIZONTAL';
  nav.primaryAxisAlignItems = 'CENTER';
  nav.counterAxisAlignItems = 'CENTER';
  nav.paddingTop = nav.paddingBottom = nav.paddingLeft = nav.paddingRight = 6;
  nav.itemSpacing = 4;
  nav.resize(358, 64);
  nav.layoutSizingHorizontal = 'FIXED';
  nav.layoutSizingVertical = 'FIXED';
  nav.cornerRadius = 32;
  nav.clipsContent = true;
  nav.fills = fillPaint('Colour/ink', nav, '#1A1A1A');
  nav.effects = [{
    type: 'DROP_SHADOW',
    color: { r: 0, g: 0, b: 0, a: 0.22 },
    offset: { x: 0, y: 8 },
    radius: 20,
    spread: 0,
    visible: true,
    blendMode: 'NORMAL',
  }];

  for (let j = 0; j < DESTINATIONS.length; j++) {
    const targetDest = DESTINATIONS[j];
    const isActive = j === i;
    const btn = figma.createFrame();
    nav.appendChild(btn);
    btn.name = 'Tab · ' + targetDest.short;
    btn.layoutMode = 'HORIZONTAL';
    btn.primaryAxisAlignItems = 'CENTER';
    btn.counterAxisAlignItems = 'CENTER';
    btn.resize(66, 52);
    btn.layoutSizingHorizontal = 'FIXED';
    btn.layoutSizingVertical = 'FIXED';
    btn.cornerRadius = 26;
    btn.fills = isActive ? fillPaint('Colour/accent', btn, '#7CE2C3') : [];

    const label = figma.createText();
    btn.appendChild(label);
    label.name = targetDest.short;
    label.fontName = { family: 'Montserrat', style: 'Bold' };
    label.fontSize = 10;
    label.characters = targetDest.short;
    label.textAlignHorizontal = 'CENTER';
    label.textAutoResize = 'WIDTH_AND_HEIGHT';
    label.fills = isActive
      ? fillPaintAny(['Colour/onAccent'], label, '#FFFFFF')
      : [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 }, opacity: 0.85 }];

    if (!isActive) phoneButtons.push({ btn, targetIdx: j });
  }

  phoneFrames.push(fr);
}

// Flow 2: Desktop App (1440x900)
for (let i = 0; i < DESTINATIONS.length; i++) {
  const dest = DESTINATIONS[i];
  const fr = figma.createFrame();
  protoPage.appendChild(fr);
  fr.name = 'Desktop · ' + dest.title;
  fr.x = i * (1440 + 100);
  fr.y = 1040;
  fr.resize(1440, 900);
  fr.layoutMode = 'NONE';
  fr.clipsContent = true;
  fr.fills = fillPaint('Colour/background', fr, '#F6F5F2');
  fr.setSharedPluginData('pointer', 'wireframe', 'desktop:' + dest.key);

  const variant = findVariant(dest.title, 'Desktop', dest.state);
  if (variant) {
    const inst = variant.createInstance();
    inst.name = dest.title + ' Screen';
    if (dest.key === 'semester') {
      fr.appendChild(inst);
      inst.x = 0;
      inst.y = 0;
    } else {
      const content = figma.createFrame();
      fr.appendChild(content);
      content.name = 'Content · ' + dest.title;
      content.x = 112;
      content.y = 0;
      content.layoutMode = 'NONE';
      content.resize(1328, 900);
      content.clipsContent = true;
      content.fills = [];
      content.appendChild(inst);
      inst.x = Math.max(0, (1328 - inst.width) / 2);
      inst.y = 0;
    }
  } else {
    missing.push(`Desktop: Screen / ${dest.title} (${dest.state})`);
  }

  // Pinned interactive left navigation rail
  const rail = figma.createFrame();
  fr.appendChild(rail);
  rail.name = 'Interactive Rail';
  rail.x = 0;
  rail.y = 0;
  rail.layoutMode = 'VERTICAL';
  rail.primaryAxisAlignItems = 'MIN';
  rail.counterAxisAlignItems = 'CENTER';
  rail.paddingTop = rail.paddingBottom = rail.paddingLeft = rail.paddingRight = 12;
  rail.itemSpacing = 8;
  rail.resize(112, 900);
  rail.layoutSizingHorizontal = 'FIXED';
  rail.layoutSizingVertical = 'FIXED';
  rail.clipsContent = true;
  rail.fills = fillPaint('Colour/surface', rail, '#FFFFFF');
  rail.strokes = fillPaint('Colour/outline', rail, '#E5E5E0');
  rail.strokeWeight = 1;
  try {
    rail.strokeTopWeight = 0;
    rail.strokeBottomWeight = 0;
    rail.strokeLeftWeight = 0;
    rail.strokeRightWeight = 1;
  } catch (e) {}

  const brand = figma.createText();
  rail.appendChild(brand);
  brand.name = 'Brand';
  brand.fontName = { family: 'Montserrat', style: 'Bold' };
  brand.fontSize = 11;
  brand.characters = 'POINTER';
  brand.textAlignHorizontal = 'CENTER';
  brand.resize(88, 28);
  brand.textAutoResize = 'HEIGHT';
  brand.layoutSizingHorizontal = 'FIXED';
  brand.fills = fillPaint('Colour/textMuted', brand, '#666666');

  for (let j = 0; j < DESTINATIONS.length; j++) {
    const targetDest = DESTINATIONS[j];
    const isActive = j === i;
    const btn = figma.createFrame();
    rail.appendChild(btn);
    btn.name = 'Tab · ' + targetDest.short;
    btn.layoutMode = 'HORIZONTAL';
    btn.primaryAxisAlignItems = 'CENTER';
    btn.counterAxisAlignItems = 'CENTER';
    btn.resize(88, 48);
    btn.layoutSizingHorizontal = 'FIXED';
    btn.layoutSizingVertical = 'FIXED';
    btn.cornerRadius = 12;
    btn.fills = isActive ? fillPaintAny(['Colour/accent', 'Colour/accentSoft'], btn, '#7CE2C3') : [];

    const label = figma.createText();
    btn.appendChild(label);
    label.name = targetDest.short;
    label.fontName = { family: 'Montserrat', style: 'SemiBold' };
    label.fontSize = 12;
    label.characters = targetDest.short;
    label.textAlignHorizontal = 'CENTER';
    label.textAutoResize = 'WIDTH_AND_HEIGHT';
    label.fills = isActive
      ? fillPaintAny(['Colour/onAccent'], label, '#FFFFFF')
      : fillPaint('Colour/text', label, '#1A1A1A');

    if (!isActive) desktopButtons.push({ btn, targetIdx: j });
  }

  desktopFrames.push(fr);
}

// Wire ON_CLICK -> NAVIGATE reactions after all frames exist
let reactionCount = 0;
for (const { btn, targetIdx } of phoneButtons) {
  const targetFrame = phoneFrames[targetIdx];
  if (!targetFrame) continue;
  await btn.setReactionsAsync([{
    trigger: { type: 'ON_CLICK' },
    actions: [{
      type: 'NODE',
      destinationId: targetFrame.id,
      navigation: 'NAVIGATE',
      transition: null,
      preserveScrollPosition: false,
    }],
  }]);
  reactionCount += 1;
}
for (const { btn, targetIdx } of desktopButtons) {
  const targetFrame = desktopFrames[targetIdx];
  if (!targetFrame) continue;
  await btn.setReactionsAsync([{
    trigger: { type: 'ON_CLICK' },
    actions: [{
      type: 'NODE',
      destinationId: targetFrame.id,
      navigation: 'NAVIGATE',
      transition: null,
      preserveScrollPosition: false,
    }],
  }]);
  reactionCount += 1;
}

if (phoneFrames.length && desktopFrames.length) {
  protoPage.flowStartingPoints = [
    { nodeId: phoneFrames[0].id, name: 'Phone App (390)' },
    { nodeId: desktopFrames[0].id, name: 'Desktop App (1440)' },
  ];
} else {
  protoPage.flowStartingPoints = [];
}

protoPage.backgrounds = [{ type: 'SOLID', color: { r: 0.88, g: 0.88, b: 0.86 } }];

return {
  pageId: protoPage.id,
  phoneFrameIds: phoneFrames.map((f) => f.id),
  desktopFrameIds: desktopFrames.map((f) => f.id),
  reactionCount,
  flowCount: protoPage.flowStartingPoints.length,
  missing,
};

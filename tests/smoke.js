/*
 * Smoke test: opens the real app in a browser and checks that the main things
 * work. It is for developers only. The app never loads this file.
 *
 * Run it from the project folder:
 *
 *   node tests/smoke.js
 *
 * It starts its own small web server, so nothing else needs to be running.
 * It needs Playwright. If `require('playwright')` fails, set PLAYWRIGHT_MODULE
 * to the path of the playwright package (the cloud environment has one).
 * It prints one line per check and exits with an error if any check fails.
 */

'use strict';

const fs = require('fs');
const http = require('http');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };

function loadPlaywright() {
  try {
    return require('playwright');
  } catch (_) {
    return require(process.env.PLAYWRIGHT_MODULE || '/opt/node-tools/node_modules/playwright');
  }
}

/** Serves the project folder over http, because the app cannot load its templates from file://. */
function startServer() {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(ROOT, urlPath === '/' ? 'index.html' : urlPath);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server)));
}

async function main() {
  const { chromium } = loadPlaywright();
  const server = await startServer();
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch();

  const results = [];
  const errors = [];
  let page;

  /** Opens a fresh page (empty browser storage) and starts collecting errors. */
  async function openApp(viewport = { width: 1500, height: 1100 }) {
    const context = await browser.newContext({ viewport });
    page = await context.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(() => { window.print = () => {}; });
    await page.goto(url);
    await page.waitForSelector('#plan [data-room]');
    return page;
  }

  /** Runs one check. A thrown error or a false result is a failure. */
  async function check(name, run) {
    const before = errors.length;
    try {
      const ok = await run();
      const newErrors = errors.slice(before);
      if (ok === false || newErrors.length) throw new Error(newErrors.length ? `console errors: ${newErrors.join(' | ')}` : 'returned false');
      results.push({ name, ok: true });
    } catch (error) {
      results.push({ name, ok: false, why: String(error.message).split('\n')[0] });
    }
  }

  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('sip-house-planner-v1')));
  const confirmIfAsked = async () => {
    if (await page.locator('#confirmYes').isVisible()) await page.click('#confirmYes');
  };
  // The sidebar shows one step at a time, so open a step before using its controls.
  const goStep = async number => page.click(`[data-step-tab="${number}"]`);
  const setField = async (id, value) => {
    await page.fill(`#${id}`, String(value));
    await page.press(`#${id}`, 'Tab');
  };

  // --- Start-up and templates ------------------------------------------------

  await openApp();
  await check('default layout loads with rooms drawn', async () => (await page.locator('#plan [data-room]').count()) > 5);
  await check('saved layout is the current version', async () => (await saved()).schemaVersion === 6);

  const templates = await page.$$eval('#templateSelect option', options => options.map(o => o.value).filter(Boolean));
  for (const value of templates) {
    await check(`template "${value}" loads`, async () => {
      await page.selectOption('#templateSelect', value);
      await confirmIfAsked();
      await page.waitForTimeout(250);
      const credited = await page.isVisible('#templateCredit');
      const disclaimed = credited && (await page.textContent('#templateCredit strong')).startsWith('Not affiliated with');
      return (await page.locator('#plan [data-room]').count()) > 0 && credited === (value !== 'default') && credited === disclaimed;
    });
    await check(`template "${value}" has no blocked, crossing, or misplaced doors and no overlaps`, async () => {
      const notes = await page.$$eval('#issues li, #itemIssues li', all => all.map(li => li.textContent));
      const problems = notes.filter(text => /overlaps? \w|swings of|in the swing|blocks|too close|extends|no wall|open plan/.test(text) && !/^No /.test(text));
      if (problems.length) throw new Error(problems.join(' | '));
    });
  }
  await page.selectOption('#templateSelect', templates[0]);
  await confirmIfAsked();
  await page.waitForTimeout(250);

  // --- Editing and undo -------------------------------------------------------

  await check('Add Room then Undo restores the room count', async () => {
    await goStep(2);
    const before = (await saved()).rooms.length;
    await page.click('#addRoom');
    const added = (await saved()).rooms.length === before + 1;
    await page.click('#undo');
    return added && (await saved()).rooms.length === before;
  });

  await check('a second floor can be added and opened', async () => {
    await page.click('#upperToggle');
    await confirmIfAsked();
    await page.click('#upperTab');
    const onUpper = (await saved()).floor === 'upper';
    await page.click('#mainTab');
    return onUpper;
  });

  // --- Heights and stairs -----------------------------------------------------

  await check('wall height edits stick and change the floor to floor help', async () => {
    await goStep(1);
    await setField('wallHeight', 108);
    return (await saved()).wallHeights.main === 9 && /Floor to floor/.test(await page.textContent('#heightHelp'));
  });

  await check('every stair type draws without errors', async () => {
    await goStep(2);
    await page.selectOption('#roomSelect', 'stairs-main');
    for (const type of ['straight', 'turnLeft', 'turnRight', 'u', 'spiral']) {
      await page.selectOption('#stairType', type);
      if (!(await page.locator('[data-room="stairs-main"] .stair-art').count())) return false;
    }
    return /risers/.test(await page.textContent('#stairInfo'));
  });

  // --- Outdoor spaces, markers, lot -------------------------------------------

  await check('an outdoor space sits outside the footprint and the plan grows', async () => {
    await goStep(2);
    const before = await page.getAttribute('#plan', 'viewBox');
    await page.click('#addRoom');
    await page.selectOption('#roomPreset', 'porch');
    const state = await saved();
    const porch = state.rooms.find(r => r.kind === 'outdoor');
    const outside = porch.x >= state.width || porch.y >= state.depth || porch.x + porch.w <= 0 || porch.y + porch.h <= 0;
    return outside && (await page.getAttribute('#plan', 'viewBox')) !== before && !/beyond the/.test(await page.textContent('#issues'));
  });

  await check('item menu is grouped and the utility markers draw', async () => {
    await goStep(4);
    const headings = await page.$$eval('#itemPreset optgroup', groups => groups.map(g => g.label));
    const sorted = JSON.stringify(headings) === JSON.stringify([...headings].sort());
    await page.click('#addItem');
    await page.selectOption('#itemPreset', 'markerHvac');
    return sorted && headings.includes('UTILITY MARKERS') && (await page.locator('.marker-hvac').count()) > 0;
  });

  await check('the lot draws and warns when the house is inside the setback', async () => {
    await goStep(1);
    await page.check('#lotEnabled');
    const drawn = (await page.locator('.lot-line').count()) === 1 && (await page.locator('.setback-line').count()) === 1;
    await setField('lotLeft', 2);
    return drawn && /left lot line/.test(await page.textContent('#issues'));
  });

  await check('Rotate Building turns the house inside a fixed lot and keeps it centered', async () => {
    await page.click('#centerLot');
    const before = await saved();
    await page.click('#rotateBuildingRight');
    const after = await saved();
    const centerBefore = [before.lot.left + before.width / 2, before.lot.top + before.depth / 2];
    const centerAfter = [after.lot.left + after.width / 2, after.lot.top + after.depth / 2];
    const sameCenter = centerBefore.every((value, i) => Math.abs(value - centerAfter[i]) <= 0.13);
    const turned = after.width === before.depth && after.depth === before.width;
    const lotKept = after.lot.width === before.lot.width && after.lot.depth === before.lot.depth;
    await page.click('#rotateBuildingLeft');
    const back = await saved();
    return turned && lotKept && sameCenter && back.width === before.width && back.depth === before.depth;
  });

  await check('the toolbar rotate turns the house and the lot together', async () => {
    const before = await saved();
    await page.click('#rotateRight');
    const after = await saved();
    const swapped = after.width === before.depth && after.lot.width === before.lot.depth && after.lot.depth === before.lot.width;
    await page.click('#rotateLeft');
    return swapped;
  });

  // --- Units, saving, printing ------------------------------------------------

  await check('switching to metric and back keeps the layout', async () => {
    await goStep(1);
    const before = (await saved()).width;
    await page.click('#unitsMetric');
    const shown = await page.inputValue('#houseWidth');
    await page.click('#unitsImperial');
    return Number(shown) !== before && (await saved()).width === before;
  });

  await check('an older saved layout (version 3) still loads', async () => {
    await page.evaluate(() => {
      const old = JSON.parse(localStorage.getItem('sip-house-planner-v1'));
      old.schemaVersion = 3;
      for (const key of ['wallHeights', 'floorThickness', 'lot']) delete old[key];
      localStorage.setItem('sip-house-planner-v1', JSON.stringify(old));
    });
    await page.reload();
    await page.waitForSelector('#plan [data-room]');
    const state = await saved();
    return state.schemaVersion === 6 && state.wallHeights.main === 8 && state.lot.enabled === false;
  });

  await check('Print / PDF builds one page per floor', async () => {
    await page.click('#printPlan');
    await page.waitForTimeout(200);
    return (await page.locator('.print-page').count()) >= 2;
  });
  await check('Print / PDF lists a window under the room behind it, even when the room sits off the wall', async () => {
    await page.selectOption('#templateSelect', templates[0]);
    await confirmIfAsked();
    await page.waitForTimeout(250);
    await page.click('#printPlan');
    const rows = await page.$$eval('.print-table:last-of-type tbody tr', all => all.map(row => [...row.cells].map(cell => cell.textContent)));
    return rows.filter(cells => cells[2] === 'Kitchen').length === 2;
  });
  await check('Center on Room goes by the room behind the window, even when that room sits off the wall', async () => {
    await page.selectOption('#templateSelect', templates.find(value => value.includes('cottage')));
    await confirmIfAsked();
    await page.waitForTimeout(250);
    await goStep(3);
    const names = {};
    for (const id of ['win-s1', 'win-e1']) {
      await page.selectOption('#windowSelect', id);
      names[id] = await page.textContent('#centerWindow');
    }
    // A window by the bathroom moves to the middle of the bathroom, not the closet.
    await page.click('#centerWindow');
    const { rooms, windows } = await saved();
    const bath = rooms.find(r => r.id === 'bath');
    const win = windows.find(w => w.id === 'win-e1');
    return names['win-s1'] === 'Center on Living' && names['win-e1'] === 'Center on Bath'
      && win.offset + win.width / 2 === bath.y + bath.h / 2;
  });
  await check('Print / PDF lists every doorway and window, with matching marks on the plans', async () => {
    await page.click('#printPlan');
    const layout = await saved();
    const texts = selector => page.$$eval(selector, cells => cells.map(cell => cell.textContent).sort());
    const listed = await texts('.print-table tbody td:first-child');
    const drawn = await texts('.print-plan .print-mark-text');
    return listed.length === layout.doors.length + layout.windows.length
      && new Set(listed).size === listed.length
      && JSON.stringify(listed) === JSON.stringify(drawn)
      && (await page.locator('#plan .print-mark').count()) === 0;
  });

  // --- The desktop notice ------------------------------------------------------

  await openApp({ width: 600, height: 900 });
  await check('the desktop notice shows on a narrow window and can be dismissed', async () => {
    const shown = await page.locator('#mobileNotice').isVisible();
    await page.click('#mobileNoticeDismiss');
    return shown && !(await page.locator('#mobileNotice').isVisible());
  });
  await openApp();
  await check('the desktop notice stays hidden on a wide window', async () => !(await page.locator('#mobileNotice').isVisible()));

  // The four area tiles must hold five digits (99,999 sq ft) at common screen widths.
  for (const width of [1500, 1700, 1906]) {
    await openApp({ width, height: 1000 });
    await check(`area tiles fit "99,999 sq ft" at ${width}px wide`, async () => {
      await page.evaluate(() => {
        for (const id of ['footprintArea', 'shellArea', 'clearArea', 'aboveGradeArea']) document.getElementById(id).innerHTML = '99,999<span class="area-unit"> sq ft</span>';
      });
      const clipped = await page.$$eval('.metric-row strong', tiles => tiles.filter(el => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > el.parentElement.getBoundingClientRect().right - 4));
      const pageScrolls = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      const titleCut = await page.$$eval('.dimensions-panel .panel-title h2, .lot-panel .panel-title h2', titles => titles.filter(h => h.getBoundingClientRect().right > h.closest('.panel').getBoundingClientRect().right - 4));
      return clipped.length === 0 && !pageScrolls && titleCut.length === 0;
    });
  }

  // An outdoor space only adds an ENTRANCE where its door sits on the house wall it touches.
  await openApp();
  const entranceBars = async (doors, rooms) => {
    const state = await saved();
    state.rooms.push(...rooms);
    state.doors.push(...doors);
    await page.evaluate(s => localStorage.setItem('sip-house-planner-v1', JSON.stringify(s)), state);
    await page.reload();
    await page.waitForSelector('#plan [data-room]');
    return page.locator('#plan .entrance-bar').count();
  };
  const baseState = await saved();
  const bath = { id: 'test-bath', name: 'Test Bath', floor: 'main', x: baseState.width, y: 2, w: 5, h: 8, kind: 'outdoor' };
  const bathDoor = (side, offset) => ({ id: 'test-door', roomId: 'test-bath', side, offset, width: 3, hinge: 'start', swing: 'in', head: 6.666 });
  const plainCount = await entranceBars([], []);
  await check('an outdoor door facing the house adds an entrance on the wall it touches', async () => {
    await openApp();
    return (await entranceBars([bathDoor('west', 2)], [bath])) === plainCount + 1;
  });
  await check('an outdoor door on a side away from the house adds no entrance', async () => {
    await openApp();
    return (await entranceBars([bathDoor('east', 2)], [bath])) === plainCount;
  });
  await check('an outdoor door beside the house wall, not on it, adds no entrance', async () => {
    await openApp();
    const lower = { ...bath, y: baseState.depth + 1 };
    return (await entranceBars([bathDoor('west', 2)], [lower])) === plainCount;
  });

  await check('a bath outside the house (not an outdoor space) only gets an entrance where it touches', async () => {
    const wet = { ...bath, id: 'test-bath', kind: 'wet' };
    await openApp();
    const touching = await entranceBars([bathDoor('west', 2)], [wet]);
    await openApp();
    const apart = await entranceBars([bathDoor('west', 2)], [{ ...wet, x: baseState.width + 3 }]);
    return touching === plainCount + 1 && apart === plainCount;
  });
  await check('an enclosed outdoor space draws its own walls and an open one draws none', async () => {
    const wallLines = async () => page.locator('#plan line.partition-wall').count();
    await openApp();
    const open = await entranceBars([], [bath]);
    const openWalls = await wallLines();
    await openApp();
    await entranceBars([], [{ ...bath, wallMode: 'enclosed' }]);
    const closedWalls = await wallLines();
    return open === plainCount && closedWalls === openWalls + 3;
  });
  await check('a door can be as wide as a garage door', async () => {
    await openApp();
    await entranceBars([{ ...bathDoor('west', 1), width: 16 }], [{ ...bath, h: 20, wallMode: 'enclosed' }]);
    await goStep(2);
    await page.selectOption('#roomSelect', 'test-bath');
    await goStep(3);
    await page.selectOption('#doorSelect', 'test-door');
    await setField('doorWidth', 16);
    return (await saved()).doors.find(d => d.id === 'test-door').width === 16;
  });

  // The sidebar steps: one step's panels at a time, Layout Checks always, and Back / Next walk the steps.
  const visibleStepPanels = () => page.$$eval('[data-step]', panels => panels.filter(p => !p.hidden).map(p => p.dataset.step));
  for (const width of [1500, 1700, 1906, 1200, 390]) {
    await openApp({ width, height: 1000 });
    await check(`steps show the right panels and Layout Checks stays visible at ${width}px wide`, async () => {
      const expected = { 1: ['1', '1', '1'], 2: ['2'], 3: ['3', '3'], 4: ['4'] };
      for (const step of [1, 2, 3, 4]) {
        await goStep(step);
        if (JSON.stringify(await visibleStepPanels()) !== JSON.stringify(expected[step])) return false;
        if (!(await page.locator('.findings').isVisible())) return false;
      }
      const pageScrolls = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      return !pageScrolls;
    });
  }

  // A click can land on a shape drawn on top (an item over its room), so select with the keyboard.
  const pick = async selector => {
    await page.locator(`#plan ${selector}`).first().focus();
    await page.keyboard.press('Enter');
  };
  await openApp();
  await check('the planner opens on step 1 and Back / Next move between steps', async () => {
    const current = () => page.$eval('[aria-current="step"]', el => el.dataset.stepTab);
    const startsAtOne = (await current()) === '1' && (await page.locator('#stepBack').isHidden());
    await page.click('#stepNext');
    await page.click('#stepNext');
    await page.click('#stepNext');
    const atFour = (await current()) === '4' && (await page.locator('#stepNext').isHidden());
    await page.click('#stepBack');
    return startsAtOne && atFour && (await current()) === '3';
  });
  await check('clicking a door, window, or item on the plan opens its step', async () => {
    const current = () => page.$eval('[aria-current="step"]', el => el.dataset.stepTab);
    await goStep(1);
    await pick('[data-door]');
    const door = await current();
    await pick('[data-item]');
    const item = await current();
    await pick('[data-window]');
    return door === '3' && item === '4' && (await current()) === '3';
  });
  await check('loading a template starts again at step 1', async () => {
    await goStep(3);
    await page.selectOption('#templateSelect', templates[0]);
    await confirmIfAsked();
    await page.waitForTimeout(250);
    return (await page.$eval('[aria-current="step"]', el => el.dataset.stepTab)) === '1';
  });
  await check('clicking a room moves you from step 1 to step 2, and stays on steps 3 and 4', async () => {
    const current = () => page.$eval('[aria-current="step"]', el => el.dataset.stepTab);
    await goStep(1);
    await pick('[data-room]');
    const fromOne = await current();
    await goStep(4);
    await pick('[data-room]');
    return fromOne === '2' && (await current()) === '4';
  });

  await openApp({ width: 1920, height: 1080 });
  await check('the three floor tabs stay on one line at 1920 x 1080', async () => {
    const tops = await page.$$eval('.intro .floor-tabs button[role="tab"]', tabs => tabs.map(t => Math.round(t.getBoundingClientRect().top)));
    return tops.length === 3 && tops.every(top => top === tops[0]);
  });

  // --- Moving and resizing rooms on the plan ----------------------------------

  await openApp();
  const box = selector => page.locator(`#plan ${selector}`).boundingBox();
  const middle = async selector => {
    const b = await box(selector);
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const dragBy = async (from, dx, dy) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + dx, from.y + dy, { steps: 5 });
    await page.mouse.up();
  };
  /** A spot on a room that no door, window, item, or grip covers. */
  const openSpot = id => page.evaluate(roomId => {
    const group = document.querySelector(`#plan [data-room="${roomId}"]`);
    const b = group.getBoundingClientRect();
    for (let y = b.top + 12; y < b.bottom - 12; y += 5) {
      for (let x = b.left + 12; x < b.right - 12; x += 5) {
        if (document.elementFromPoint(x, y)?.closest('g') === group) return { x, y };
      }
    }
    return null;
  }, id);
  const roomNamed = (layout, name) => layout.rooms.find(r => r.name === name && r.floor === 'main');
  const itemsOf = (layout, room) => layout.items.filter(i => i.roomId === room.id);

  await check('no room shows resize grips until one is clicked, and then only that one', async () => {
    const before = await page.locator('#plan .resize-grip').count();
    const room = roomNamed(await saved(), 'Bedroom 1');
    await page.mouse.click(...Object.values(await openSpot(room.id)));
    return before === 0 && (await page.locator('#plan .resize-grip').count()) === 4;
  });
  await check('dragging each edge resizes the room and keeps the opposite edge, doors, and furniture in place', async () => {
    // West grows, because its doorway sits at that corner and would be pushed along. The others shrink.
    for (const [side, dx, dy] of [['west', -40, 0], ['north', 0, 40], ['east', -40, 0], ['south', 0, -40]]) {
      const before = await saved();
      const a = roomNamed(before, 'Bedroom 1');
      await dragBy(await middle(`.resize-grip.resize-${side}`), dx, dy);
      const after = await saved();
      const b = roomNamed(after, 'Bedroom 1');
      const horizontal = dx !== 0;
      const resized = horizontal ? b.w !== a.w && b.h === a.h : b.h !== a.h && b.w === a.w;
      const fixed = {
        west: a.x + a.w === b.x + b.w, north: a.y + a.h === b.y + b.h, east: a.x === b.x, south: a.y === b.y,
      }[side];
      const spots = layout => JSON.stringify(layout.items.map(i => [i.x, i.y]));
      const doorSpot = (layout, room) => layout.doors.filter(d => d.roomId === room.id)
        .map(d => (['north', 'south'].includes(d.side) ? room.x : room.y) + d.offset);
      const doorsHeld = JSON.stringify(doorSpot(before, a)) === JSON.stringify(doorSpot(after, b));
      if (!resized || !fixed || !doorsHeld || spots(before) !== spots(after)) throw new Error(`${side} edge: ${JSON.stringify({ resized, fixed, doorsHeld })}`);
      await page.click('#undo');
      if (JSON.stringify((await saved()).rooms) !== JSON.stringify(before.rooms)) throw new Error(`${side} edge: one undo did not restore it`);
    }
  });
  await check('a room cannot be dragged smaller than 2 feet', async () => {
    await dragBy(await middle('.resize-grip.resize-west'), 900, 0);
    const width = roomNamed(await saved(), 'Bedroom 1').w;
    await page.click('#undo');
    return width === 2;
  });
  await check('stretching an outdoor space follows the pointer and does not run away', async () => {
    const before = await saved();
    await page.click('#addRoom');
    await page.selectOption('#roomPreset', 'deck');
    const deck = (await saved()).rooms.at(-1);
    const pixelsPerFoot = await page.$eval('#plan', svg => svg.getScreenCTM().a);
    await dragBy(await middle('.resize-grip.resize-east'), 5 * pixelsPerFoot, 0);
    const grew = (await saved()).rooms.at(-1).w - deck.w;
    while ((await saved()).rooms.length > before.rooms.length) await page.click('#undo');
    return Math.abs(grew - 5) <= 0.25;
  });
  await check('removing a room warns about its furniture, removes it, and one undo restores it', async () => {
    const before = await saved();
    const room = roomNamed(before, 'Bedroom 1');
    const own = itemsOf(before, room).length;
    await page.selectOption('#roomSelect', room.id);
    await page.click('#deleteRoom');
    const warned = (await page.textContent('#confirmDetail')).includes(`${own} items`);
    await page.click('#confirmCancel');
    const cancelKept = JSON.stringify((await saved()).items) === JSON.stringify(before.items);
    await page.click('#deleteRoom');
    await page.click('#confirmYes');
    const after = await saved();
    const removed = !roomNamed(after, 'Bedroom 1') && after.items.length === before.items.length - own;
    await page.click('#undo');
    const restored = await saved();
    return own > 3 && warned && cancelKept && removed
      && JSON.stringify([restored.rooms, restored.doors, restored.items]) === JSON.stringify([before.rooms, before.doors, before.items]);
  });
  await check('furniture moves with its room, even after the room was dropped on another room', async () => {
    const start = await saved();
    const room = roomNamed(start, 'Bedroom 1');
    const offsets = layout => {
      const r = roomNamed(layout, 'Bedroom 1');
      return JSON.stringify(itemsOf(layout, r).map(i => [i.id, i.x - r.x, i.y - r.y]));
    };
    const others = layout => JSON.stringify(layout.items.filter(i => !itemsOf(start, room).some(own => own.id === i.id)));
    await dragBy(await openSpot(room.id), -60, 150);
    const dropped = await saved();
    const movedOnce = roomNamed(dropped, 'Bedroom 1').y !== room.y;
    await page.focus(`#plan [data-room="${room.id}"]`);
    await page.keyboard.press('Shift+ArrowUp');
    await page.keyboard.press('Shift+ArrowUp');
    const end = await saved();
    return itemsOf(start, room).length > 3 && movedOnce
      && roomNamed(end, 'Bedroom 1').y === roomNamed(dropped, 'Bedroom 1').y - 2
      && offsets(start) === offsets(dropped) && offsets(start) === offsets(end)
      && others(start) === others(end);
  });

  // --- The Delete key ---------------------------------------------------------

  await openApp();
  const counts = async () => {
    const s = await saved();
    return { rooms: s.rooms.length, doors: s.doors.length, windows: s.windows.length, items: s.items.length };
  };
  const sameCounts = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  await check('Delete does nothing before anything is clicked', async () => {
    const before = await counts();
    await page.keyboard.press('Delete');
    return sameCounts(before, await counts()) && !(await page.isVisible('#confirmOverlay'));
  });
  await check('Delete removes only the item clicked last, once, and undo restores it', async () => {
    const before = await counts();
    await page.locator('#plan [data-item]').first().click();
    await page.keyboard.press('Delete');
    await page.keyboard.press('Delete');
    const after = await counts();
    const asked = await page.isVisible('#confirmOverlay');
    await page.click('#undo');
    return !asked && sameCounts(after, { ...before, items: before.items - 1 }) && sameCounts(before, await counts());
  });
  await check('Delete and Backspace remove a clicked window and a focused doorway', async () => {
    const before = await counts();
    await page.locator('#plan [data-window]').first().click();
    await page.keyboard.press('Backspace');
    const noWindow = await counts();
    await page.locator('#plan [data-door]').first().focus();
    await page.keyboard.press('Delete');
    const noDoor = await counts();
    await page.click('#undo');
    await page.click('#undo');
    return noWindow.windows === before.windows - 1 && noDoor.doors === before.doors - 1 && sameCounts(before, await counts());
  });
  await check('Delete on a clicked room asks first, then never removes a second room', async () => {
    const before = await counts();
    const room = roomNamed(await saved(), 'Bedroom 1');
    await page.locator('#plan [data-item]').first().click();
    await page.mouse.click(...Object.values(await openSpot(room.id)));
    await page.keyboard.press('Delete');
    const asked = (await page.textContent('#confirmTitle')) === 'Remove Bedroom 1?' && sameCounts(before, await counts());
    await page.click('#confirmYes');
    const removed = (await counts()).rooms === before.rooms - 1;
    await page.keyboard.press('Delete');
    const stopped = !(await page.isVisible('#confirmOverlay'));
    await page.click('#undo');
    return asked && removed && stopped && sameCounts(before, await counts());
  });
  await check('Delete is ignored in a field, for hidden items, and for another floor', async () => {
    const before = await counts();
    const item = page.locator('#plan [data-item]').first();
    await item.click();
    await page.focus('#itemName');
    await page.keyboard.press('Delete');
    await page.click('#basementTab');
    await page.keyboard.press('Delete');
    await page.click('#mainTab');
    await item.click();
    await page.uncheck('#showItems');
    await page.keyboard.press('Delete');
    await page.check('#showItems');
    return sameCounts(before, await counts());
  });
  await check('a typed value goes to the item being edited when another shape is clicked', async () => {
    const [first, second] = (await saved()).items.filter(i => i.floor === 'main');
    await page.locator(`#plan [data-item="${first.id}"]`).click();
    await page.fill('#itemName', 'Renamed');
    await page.locator(`#plan [data-item="${second.id}"]`).click();
    const names = new Map((await saved()).items.map(i => [i.id, i.name]));
    await page.keyboard.press('Delete');
    const removedSecond = !(await saved()).items.some(i => i.id === second.id);
    return names.get(first.id) === 'Renamed' && names.get(second.id) === second.name && removedSecond;
  });

  // --- 3D view ----------------------------------------------------------------

  await openApp();
  const modelPicture = async () => (await page.locator('#houseView').screenshot()).toString('base64');
  await check('the 3D view draws the house and changes with the wall height', async () => {
    await page.click('#view3d');
    const planHidden = !(await page.isVisible('#plan'));
    const before = await modelPicture();
    await goStep(1);
    await setField('wallHeight', 168);
    const taller = await modelPicture();
    await page.click('#undo');
    return planHidden && before.length > 5000 && taller !== before && (await modelPicture()) === before;
  });
  await check('the 3D view turns, zooms, and resets', async () => {
    const start = await modelPicture();
    await dragBy(await page.locator('#houseView').boundingBox().then(b => ({ x: b.x + 200, y: b.y + 200 })), 80, 30);
    const turned = await modelPicture();
    await page.click('#zoomIn');
    const zoomed = await modelPicture();
    await page.dblclick('#houseView');
    return turned !== start && zoomed !== turned && (await modelPicture()) === start;
  });
  await check('every stair type is drawn differently in 3D', async () => {
    await page.click('#basementTab');
    await goStep(2);
    await page.selectOption('#roomSelect', 'stairs-basement');
    const pictures = new Set();
    for (const type of ['straight', 'turnLeft', 'turnRight', 'u', 'spiral']) {
      await page.selectOption('#stairType', type);
      pictures.add(await modelPicture());
    }
    while (!(await page.isDisabled('#undo'))) await page.click('#undo');
    await page.click('#mainTab');
    return pictures.size === 5;
  });
  await check('Delete does nothing in 3D, and printing from 3D still prints the plans', async () => {
    await page.click('#view2d');
    await page.locator('#plan [data-item]').first().click();
    await page.click('#view3d');
    const before = await counts();
    await page.keyboard.press('Delete');
    await page.click('#printPlan');
    const hiddenPlans = await page.locator('.print-plan svg[hidden]').count();
    await page.click('#view2d');
    return sameCounts(before, await counts()) && hiddenPlans === 0 && (await page.isVisible('#plan'));
  });
  await check('without WebGL the plan stays and a note explains why', async () => {
    await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
    await page.reload();
    await page.click('#view3d');
    return (await page.isVisible('#plan')) && (await page.textContent('#view3dHint')).includes('WebGL');
  });

  await browser.close();
  server.close();

  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok ? '' : `\n      ${r.why}`}`);
  const failed = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - failed} of ${results.length} checks passed.`);
  process.exit(failed ? 1 : 0);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});

/*
 * SIP House Planner: 3D view
 * Draws a list of boxes with WebGL and lets the person turn and zoom them.
 * It knows nothing about houses. app.js turns the plan into boxes.
 *
 * A box is { x, y, z, w, h, d, color, alpha } in feet. x and y match the floor
 * plan, z is the height of its bottom, and d is how tall it is. color is
 * [red, green, blue] from 0 to 1, and alpha below 1 makes it see-through.
 * A box can also have points, a list of [x, y] corners inside it, to be that
 * shape from above instead of a rectangle (the steps of a spiral stair).
 */
(() => {
  'use strict';

  const FIELD_OF_VIEW = 35 * Math.PI / 180;
  const MIN_TILT = 0.05;
  const MAX_TILT = Math.PI / 2 - 0.01;
  const DEFAULT_TILT = 0.75;
  const MIN_ZOOM = 0.5;
  const MAX_ZOOM = 8;
  const FLOATS_PER_CORNER = 10; // position 3, normal 3, color 4

  const VERTEX_SHADER = `
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec4 color;
    uniform mat4 camera;
    varying vec4 shade;
    void main() {
      // Each face direction gets its own brightness, so corners are easy to see.
      float light = 0.8 + 0.2 * dot(normal, normalize(vec3(0.45, 0.8, 0.6)));
      shade = vec4(color.rgb * light * color.a, color.a);
      gl_Position = camera * vec4(position, 1.0);
    }`;
  const FRAGMENT_SHADER = `
    precision mediump float;
    varying vec4 shade;
    void main() { gl_FragColor = shade; }`;

  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const subtract = (a, b) => a.map((value, i) => value - b[i]);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const normalize = a => a.map(value => value / Math.hypot(...a));

  /** Adds the 6 faces of a box to a list of numbers for WebGL. WebGL's y is up, so plan y becomes z. */
  function addBox(numbers, box) {
    const low = [box.x, box.z, box.y];
    const high = [box.x + box.w, box.z + box.d, box.y + box.h];
    const color = [...box.color, box.alpha ?? 1];
    for (let axis = 0; axis < 3; axis++) {
      const u = (axis + 1) % 3;
      const v = (axis + 2) % 3;
      for (const [edge, direction] of [[low, -1], [high, 1]]) {
        const normal = [0, 0, 0];
        normal[axis] = direction;
        const corner = (atU, atV) => {
          const point = [];
          point[axis] = edge[axis];
          point[u] = atU[u];
          point[v] = atV[v];
          return point;
        };
        const [a, b, c, d] = [corner(low, low), corner(high, low), corner(high, high), corner(low, high)];
        for (const point of [a, b, c, a, c, d]) numbers.push(...point, ...normal, ...color);
      }
    }
  }

  /** Adds a shape that is `points` from above and straight up and down on its sides. */
  function addPrism(numbers, shape) {
    const color = [...shape.color, shape.alpha ?? 1];
    const bottom = shape.z;
    const top = shape.z + shape.d;
    const { points } = shape;
    const middle = [0, 1].map(i => points.reduce((sum, point) => sum + point[i], 0) / points.length);
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length];
      for (const [height, direction] of [[bottom, -1], [top, 1]]) {
        for (const [x, y] of [middle, a, b]) numbers.push(x, height, y, 0, direction, 0, ...color);
      }
      let [normalX, normalY] = [b[1] - a[1], a[0] - b[0]];
      const length = Math.hypot(normalX, normalY) || 1;
      // Point the side's direction away from the middle, whichever way the corners run.
      const outward = Math.sign(normalX * (a[0] - middle[0]) + normalY * (a[1] - middle[1])) || 1;
      normalX *= outward / length;
      normalY *= outward / length;
      const corners = [[a, bottom], [b, bottom], [b, top], [a, bottom], [b, top], [a, top]];
      for (const [[x, y], height] of corners) numbers.push(x, height, y, normalX, 0, normalY, ...color);
    });
  }

  const addShape = (numbers, shape) => (shape.points ? addPrism(numbers, shape) : addBox(numbers, shape));

  /** The middle of all the boxes, and the distance from there to the farthest corner. */
  function measure(boxes) {
    const low = [Infinity, Infinity, Infinity];
    const high = [-Infinity, -Infinity, -Infinity];
    for (const box of boxes) {
      [box.x, box.z, box.y].forEach((value, i) => { low[i] = Math.min(low[i], value); });
      [box.x + box.w, box.z + box.d, box.y + box.h].forEach((value, i) => { high[i] = Math.max(high[i], value); });
    }
    return {
      center: low.map((value, i) => (value + high[i]) / 2),
      radius: Math.max(1, Math.hypot(...subtract(high, low)) / 2),
    };
  }

  /** The matrix that takes a point in the model to its place on the screen. */
  function cameraMatrix(eye, target, aspect, near, far) {
    const back = normalize(subtract(eye, target));
    const right = normalize(cross([0, 1, 0], back));
    const up = cross(back, right);
    const scale = 1 / Math.tan(FIELD_OF_VIEW / 2);
    const depth = (far + near) / (near - far);
    const depthShift = 2 * far * near / (near - far);
    const rows = [
      [...right, -dot(right, eye)].map(value => value * scale / aspect),
      [...up, -dot(up, eye)].map(value => value * scale),
      [...back, -dot(back, eye)].map(value => value * depth),
      [...back, -dot(back, eye)].map(value => -value),
    ];
    rows[2][3] += depthShift;
    const columns = [0, 1, 2, 3].flatMap(column => rows.map(row => row[column]));
    return { matrix: new Float32Array(columns), right, up };
  }

  /** Returns the controls for a canvas, or null when the browser has no WebGL. */
  function createBoxView(canvas) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
    if (!gl) return null;

    let program = null;
    let boxes = [];
    let solidCount = 0;
    let cornerCount = 0;
    let model = { center: [0, 0, 0], radius: 1 };
    const view = { turn: 0, tilt: DEFAULT_TILT, zoom: 1, pan: [0, 0, 0] };
    let screen = null;

    function setUp() {
      program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX_SHADER], [gl.FRAGMENT_SHADER, FRAGMENT_SHADER]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      const bytes = Float32Array.BYTES_PER_ELEMENT;
      for (const [name, size, offset] of [['position', 3, 0], ['normal', 3, 3], ['color', 4, 6]]) {
        const place = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(place);
        gl.vertexAttribPointer(place, size, gl.FLOAT, false, FLOATS_PER_CORNER * bytes, offset * bytes);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    function draw() {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height || gl.isContextLost()) return;
      const density = Math.min(window.devicePixelRatio || 1, 2);
      const pixelsWide = Math.round(width * density);
      const pixelsHigh = Math.round(height * density);
      if (canvas.width !== pixelsWide) canvas.width = pixelsWide;
      if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // Far enough back that the whole model fits, whichever way the canvas is shaped.
      const aspect = width / height;
      const narrowest = Math.atan(Math.tan(FIELD_OF_VIEW / 2) * Math.min(1, aspect));
      const distance = model.radius / Math.sin(narrowest) / view.zoom;
      const target = model.center.map((value, i) => value + view.pan[i]);
      const direction = [
        Math.sin(view.turn) * Math.cos(view.tilt),
        Math.sin(view.tilt),
        Math.cos(view.turn) * Math.cos(view.tilt),
      ];
      const eye = target.map((value, i) => value + direction[i] * distance);
      const reach = model.radius + Math.hypot(...view.pan);
      const near = Math.max(0.5, distance - reach);
      const camera = cameraMatrix(eye, target, aspect, near, distance + reach);
      screen = { ...camera, feetPerPixel: 2 * distance * Math.tan(FIELD_OF_VIEW / 2) / height };
      gl.uniformMatrix4fv(gl.getUniformLocation(program, 'camera'), false, camera.matrix);

      gl.drawArrays(gl.TRIANGLES, 0, solidCount);
      // See-through boxes go last and don't hide each other.
      gl.depthMask(false);
      gl.drawArrays(gl.TRIANGLES, solidCount, cornerCount - solidCount);
      gl.depthMask(true);
    }

    function show(newBoxes) {
      boxes = newBoxes;
      model = measure(boxes);
      const numbers = [];
      const isSolid = box => (box.alpha ?? 1) === 1;
      for (const box of boxes.filter(isSolid)) addShape(numbers, box);
      solidCount = numbers.length / FLOATS_PER_CORNER;
      for (const box of boxes.filter(b => !isSolid(b))) addShape(numbers, box);
      cornerCount = numbers.length / FLOATS_PER_CORNER;
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(numbers), gl.DYNAMIC_DRAW);
      draw();
    }

    /** Goes back to the starting view. turn is the direction to look from: 0 is the bottom of the plan. */
    function reset(turn) {
      Object.assign(view, { turn, tilt: DEFAULT_TILT, zoom: 1, pan: [0, 0, 0] });
      draw();
    }

    function turnBy(turn, tilt) {
      view.turn += turn;
      view.tilt = clamp(view.tilt + tilt, MIN_TILT, MAX_TILT);
      draw();
    }

    function zoomBy(factor) {
      view.zoom = clamp(view.zoom * factor, MIN_ZOOM, MAX_ZOOM);
      draw();
    }

    function panBy(dx, dy) {
      if (!screen) return;
      view.pan = view.pan.map((value, i) => clamp(
        value + (screen.up[i] * dy - screen.right[i] * dx) * screen.feetPerPixel,
        -model.radius,
        model.radius,
      ));
      draw();
    }

    // One pointer turns the model (or moves it with Shift or the right button).
    // Two fingers zoom and move it.
    const pointers = new Map();
    const spread = ([a, b]) => Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
    canvas.addEventListener('pointerdown', e => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      const last = pointers.get(e.pointerId);
      if (!last) return;
      const dx = e.clientX - last.x;
      const dy = e.clientY - last.y;
      const spreadBefore = pointers.size === 2 ? spread([...pointers.values()]) : 0;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        panBy(dx / 2, dy / 2);
        zoomBy(spread([...pointers.values()]) / spreadBefore);
      } else if (e.shiftKey || e.buttons === 2) {
        panBy(dx, dy);
      } else {
        turnBy(-dx * 0.008, dy * 0.008);
      }
    });
    const release = e => pointers.delete(e.pointerId);
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      zoomBy(Math.exp(-clamp(e.deltaY, -100, 100) * 0.002));
    }, { passive: false });
    canvas.addEventListener('keydown', e => {
      const actions = {
        ArrowLeft: () => turnBy(-0.1, 0),
        ArrowRight: () => turnBy(0.1, 0),
        ArrowUp: () => turnBy(0, 0.1),
        ArrowDown: () => turnBy(0, -0.1),
        '+': () => zoomBy(1.2),
        '=': () => zoomBy(1.2),
        '-': () => zoomBy(1 / 1.2),
      };
      if (!actions[e.key] || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      actions[e.key]();
    });

    // Phones can drop the drawing when the page is in the background.
    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      setUp();
      show(boxes);
    });

    new ResizeObserver(draw).observe(canvas);
    setUp();
    return { show, reset, zoomBy };
  }

  window.createBoxView = createBoxView;
})();

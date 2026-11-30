(() => {
  'use strict';

  // Coordinates are fractions of the selected artwork, not of the viewport.
  // driftX/driftY describe the full smoke trail; size is its final radius as
  // a fraction of the image's shorter side. Keep anchors tied to the artwork.
  const bulbs = points => points.map(([x, y]) => ({ x, y, radius: .007 }));
  const SCENES = {
    landscape: {
      smoke: [
        { x: .1615, y: .4453, driftX: -.065, driftY: -.195, size: .065, count: 16, duration: 5.2 },
        { x: .9013, y: .0670, driftX: -.032, driftY: -.10, size: .032, opacity: .35, count: 10, duration: 6.4 }
      ],
      lights: bulbs([
        // Trailer roof and lower edge.
        [.68122, .69426], [.68846, .68895], [.69737, .68278], [.70640, .67651],
        [.71471, .67056], [.72518, .66281], [.73361, .65654], [.74659, .64718],
        [.75843, .63783], [.77129, .62784], [.78307, .61881], [.79079, .61296], [.80006, .60584],
        [.68062, .77365], [.68852, .77279], [.69749, .77290], [.70658, .77226],
        [.71603, .77131], [.72644, .77003], [.73911, .76982], [.75203, .76929],
        [.76525, .76865], [.77781, .76791], [.79133, .76706],
        // Cab roof and front bumper.
        [.85945, .64697], [.87028, .64718], [.88577, .64718], [.89617, .64665],
        [.90550, .64825], [.91597, .65080], [.92667, .65122],
        [.89378, .86015], [.90963, .85972], [.92859, .85802], [.94665, .85643],
        [.97488, .85345], [.98762, .85165]
      ])
    },
    compact: {
      smoke: [
        { x: .16229, y: .53407, driftX: -.082, driftY: -.21, size: .06, count: 16, duration: 5.2 },
        { x: .89088, y: .09484, driftX: -.025, driftY: -.105, size: .032, opacity: .35, count: 10, duration: 6.4 }
      ],
      lights: bulbs([
        [.65055, .71271], [.65815, .70875], [.66727, .70424], [.67604, .70018],
        [.68467, .69503], [.69482, .68941], [.70470, .68462], [.71699, .67781],
        [.72928, .67081], [.74254, .66390], [.75477, .65746], [.77162, .64843],
        [.65069, .77238], [.65815, .77210], [.66754, .77238], [.67700, .77210],
        [.68757, .77164], [.69855, .77109], [.71091, .77109], [.72410, .77072],
        [.73736, .77090], [.75062, .77053], [.76464, .77044],
        [.83322, .68186], [.84448, .68158], [.85919, .68140], [.87017, .68103],
        [.87963, .68250], [.89095, .68324], [.90166, .68379],
        [.86754, .84079], [.88370, .84033], [.90269, .83941], [.91996, .83812],
        [.94952, .83610], [.96271, .83444]
      ])
    },
    portrait: {
      smoke: [
        { x: .23486, y: .64234, driftX: -.17, driftY: -.16, size: .052, count: 16, duration: 5.2 },
        { x: .89479, y: .10586, driftX: -.10, driftY: -.10, size: .032, opacity: .35, count: 10, duration: 6.4 }
      ],
      lights: bulbs([
        [.53730, .70981], [.54963, .70706], [.56270, .70395], [.57726, .70108],
        [.59182, .69791], [.60670, .69444], [.62306, .69085], [.64315, .68648],
        [.66185, .68206], [.68119, .67793], [.70202, .67315], [.71583, .67045],
        [.53061, .75138], [.54145, .75120], [.55579, .75090], [.57024, .75048],
        [.58608, .75000], [.60308, .75000], [.62168, .74940], [.64187, .74880],
        [.66270, .74856], [.68183, .74791], [.70255, .74749],
        [.80234, .69043], [.81838, .69001], [.84081, .69043], [.85515, .68977],
        [.87014, .69139], [.88672, .69222], [.90393, .69211],
        [.84591, .78792], [.86876, .78750], [.89522, .78672], [.92115, .78606],
        [.96089, .78457], [.97906, .78361]
      ])
    }
  };

  const board = document.getElementById('board');
  const image = document.getElementById('scene-image');
  const canvas = document.getElementById('scene-effects');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(max-aspect-ratio: 1/1)');
  const smokeSprite = document.createElement('canvas');
  smokeSprite.width = smokeSprite.height = 128;
  const smokeContext = smokeSprite.getContext('2d');
  const glowSprites = new Map();
  const plume = smokeContext.createRadialGradient(64, 64, 1, 64, 64, 64);
  plume.addColorStop(0, 'rgba(242,246,246,.52)');
  plume.addColorStop(.3, 'rgba(208,219,223,.36)');
  plume.addColorStop(.64, 'rgba(174,193,201,.16)');
  plume.addColorStop(1, 'rgba(174,193,201,0)');
  smokeContext.fillStyle = plume;
  smokeContext.fillRect(0, 0, 128, 128);

  let geometry = null;
  let scene = null;
  let frame = 0;
  let lastFrame = 0;
  let time = 0;

  function glowSprite(color) {
    if (glowSprites.has(color)) return glowSprites.get(color);
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 64;
    const context = sprite.getContext('2d');
    const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, '#fffbed');
    glow.addColorStop(.09, color);
    glow.addColorStop(.2, `${color}b0`);
    glow.addColorStop(.55, `${color}35`);
    glow.addColorStop(1, `${color}00`);
    context.fillStyle = glow;
    context.fillRect(0, 0, 64, 64);
    glowSprites.set(color, sprite);
    return sprite;
  }

  function clear() {
    if (!geometry) return;
    ctx.clearRect(0, 0, geometry.width, geometry.height);
  }

  function draw() {
    if (!geometry || !scene) return;
    clear();
    const { imageWidth, imageHeight, offsetX, offsetY, unit } = geometry;
    scene.smoke.forEach((emitter, emitterIndex) => {
      const count = emitter.count ?? 16;
      const duration = emitter.duration ?? 5.2;
      for (let i = 0; i < count; i++) {
        const progress = (time / duration + i / count) % 1;
        const wobble = Math.sin(i * 2.37 + progress * 5 + emitterIndex);
        const x = offsetX + (emitter.x + emitter.driftX * progress) * imageWidth
          + wobble * progress * unit * .012;
        const y = offsetY + (emitter.y + emitter.driftY * progress) * imageHeight
          + Math.sin(i * 1.73) * progress * unit * .008;
        const radius = unit * (.004 + progress * (emitter.size ?? .037));
        ctx.globalAlpha = Math.sin(Math.PI * progress) * (emitter.opacity ?? .6);
        ctx.drawImage(smokeSprite, x - radius, y - radius, radius * 2, radius * 2);
      }
    });
    scene.lights.forEach((light, i) => {
      const x = offsetX + light.x * imageWidth;
      const y = offsetY + light.y * imageHeight;
      const radius = unit * (light.radius ?? .009);
      // Slow independent pulses leave the painted lamps continuously visible.
      const pulse = .5 + .5 * Math.sin(time * (1.7 + (i % 5) * .17) + i * 1.73);
      ctx.globalAlpha = (light.opacity ?? .88) * (.18 + .82 * pulse * pulse);
      ctx.drawImage(glowSprite(light.color ?? '#ffdda0'), x - radius, y - radius, radius * 2, radius * 2);
    });
    ctx.globalAlpha = 1;
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = 0;
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    if (lastFrame && now - lastFrame < 1000 / 30) return;
    const delta = lastFrame ? Math.min((now - lastFrame) / 1000, .1) : 0;
    lastFrame = now;
    time += delta;
    draw();
  }

  function resume() {
    stop();
    if (!geometry || !scene || document.hidden || reducedMotion.matches) {
      clear();
      return;
    }
    if (!scene.smoke.length && !scene.lights.length) return;
    draw();
    frame = requestAnimationFrame(animate);
  }

  function resize() {
    stop();
    if (!image.complete || !image.naturalWidth || !image.naturalHeight) {
      clear();
      return;
    }
    const { width, height } = board.getBoundingClientRect();
    if (!width || !height) return;
    // Soft particles do not need a full 4K backing store on large displays.
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5, 1920 / width, 1080 / height);
    canvas.width = Math.max(1, Math.round(width * pixelRatio));
    canvas.height = Math.max(1, Math.round(height * pixelRatio));
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
    const imageWidth = image.naturalWidth * scale;
    const imageHeight = image.naturalHeight * scale;
    const position = getComputedStyle(image).objectPosition.split(' ').map(value => parseFloat(value) / 100);
    geometry = {
      width, height, imageWidth, imageHeight,
      offsetX: (width - imageWidth) * (position[0] ?? .5),
      offsetY: (height - imageHeight) * (position[1] ?? .5),
      unit: Math.min(imageWidth, imageHeight)
    };
    const variant = image.currentSrc.includes('-portrait.') ? 'portrait'
      : image.currentSrc.includes('-compact.') ? 'compact' : 'landscape';
    scene = SCENES[variant];
    resume();
  }

  image.addEventListener('load', resize);
  image.addEventListener('error', () => { stop(); clear(); });
  reducedMotion.addEventListener('change', resume);
  portrait.addEventListener('change', resize);
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', resize);
  new ResizeObserver(resize).observe(board);
  resize();
})();

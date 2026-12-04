'use strict';

(() => {
  const canvas = document.querySelector('#login-halftone');
  const theme = document.querySelector('meta[name="theme-color"]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const touchOnly = matchMedia('(hover: none) and (pointer: coarse)');
  const signInColor = theme.content;
  let renderer;
  let frame = 0;
  let lastFrame = 0;

  function createRenderer() {
    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'low-power',
    });
    if (!gl) return null;

    const vertex = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vertex, 'attribute vec2 position; void main() { gl_Position = vec4(position, 0.0, 1.0); }');
    gl.compileShader(vertex);

    const fragment = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fragment, `
      precision mediump float;
      uniform vec2 resolution;
      uniform vec2 viewport;
      uniform vec2 phase;

      void main() {
        vec2 pixel = gl_FragCoord.xy * viewport / resolution;
        float spacing = mix(9.0, 12.0, smoothstep(420.0, 1200.0, viewport.x));
        vec2 grid = pixel / spacing;
        float row = floor(grid.y);
        float stagger = mod(row, 2.0) * 0.5;
        grid.x -= stagger;

        vec2 spot = fract(grid) - 0.5;
        vec2 center = (floor(grid) + vec2(0.5 + stagger, 0.5)) * spacing / viewport;
        float x = center.x;
        float y = center.y;

        // Slowly moving envelopes change the radius and colour of each stationary dot.
        float first = 0.62 + 0.19 * sin(x * 4.6 + phase.x) + 0.07 * sin(x * 8.0 - phase.y);
        float second = 0.29 + 0.13 * sin(x * 4.8 - phase.y);
        float band = 1.0 - smoothstep(0.03, 0.32, abs(y - first));
        float fringe = 1.0 - smoothstep(0.0, 0.23, abs(y - second));
        float texture = 0.62 + 0.38 * sin(x * 6.0 + y * 8.0 + phase.y);
        float intensity = clamp(band * texture + fringe * 0.38, 0.0, 1.0);
        float lowerFade = smoothstep(0.025, 0.24, y);
        float centerShade = 0.65 + 0.35 * smoothstep(0.09, 0.48, abs(x - 0.5));

        float radius = mix(0.07, 0.29, intensity);
        float dot = 1.0 - smoothstep(radius - 0.035, radius + 0.045, length(spot));
        vec3 black = vec3(0.035, 0.027, 0.047);
        vec3 violet = mix(vec3(0.22, 0.08, 0.36), vec3(0.73, 0.38, 0.99), intensity);
        float illumination = (0.22 + 0.65 * intensity) * lowerFade * centerShade;
        gl_FragColor = vec4(black + dot * illumination * violet, 1.0);
      }
    `);
    gl.compileShader(fragment);

    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }

    gl.useProgram(program);
    const vertices = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const resolution = gl.getUniformLocation(program, 'resolution');
    const viewport = gl.getUniformLocation(program, 'viewport');
    const phase = gl.getUniformLocation(program, 'phase');

    return (time) => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const pixelBudget = touchOnly.matches ? 400000 : 1600000;
      const density = Math.min(devicePixelRatio || 1, touchOnly.matches ? 1 : 1.5,
        Math.sqrt(pixelBudget / (width * height)));
      const pixelsWide = Math.max(1, Math.round(width * density));
      const pixelsTall = Math.max(1, Math.round(height * density));
      if (canvas.width !== pixelsWide || canvas.height !== pixelsTall) {
        canvas.width = pixelsWide;
        canvas.height = pixelsTall;
        gl.viewport(0, 0, pixelsWide, pixelsTall);
      }
      gl.uniform2f(resolution, pixelsWide, pixelsTall);
      gl.uniform2f(viewport, width, height);
      gl.uniform2f(phase, (time * 0.00032) % (2 * Math.PI), (time * 0.00023) % (2 * Math.PI));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  function draw(now) {
    if (now - lastFrame >= 30) {
      renderer(now);
      lastFrame = now;
    }
    frame = requestAnimationFrame(draw);
  }

  function sync() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    const isSigningIn = document.body.classList.contains('signed-out');
    theme.content = isSigningIn ? signInColor : '#21164b';
    if (!isSigningIn || document.hidden) return;
    if (renderer === undefined) renderer = createRenderer();
    canvas.toggleAttribute('data-webgl', Boolean(renderer));
    if (!renderer) return;
    const animate = !reducedMotion.matches && !touchOnly.matches;
    renderer(animate ? performance.now() : 0);
    if (animate) frame = requestAnimationFrame(draw);
  }

  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('resize', sync);
  reducedMotion.addEventListener('change', sync);
  touchOnly.addEventListener('change', sync);
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    renderer = null;
    sync();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    renderer = undefined;
    sync();
  });
  sync();
})();

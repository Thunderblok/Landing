// A small WebGL overlay animates the conceptual task → approval → record route.
// The SVG remains visible underneath and is the fallback if graphics are unavailable.
export function initSubstrateHero(frame, onContextLost, onIdle) {
  const canvas = frame.querySelector('canvas');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('WebGL unavailable');
  const vertex = `
    attribute vec2 aSeed;
    uniform float uTime, uPulse, uMode, uDpr;
    uniform vec2 uPointer;
    varying float vAlpha;
    varying vec3 vColor;
    void main() {
      if (uMode < 0.5) {
        float x = fract(aSeed.x + uTime * 0.10) * 1.02 - 0.92;
        float squeeze = 1.0 - 0.68 * exp(-18.0 * (x - 0.1) * (x - 0.1));
        // Pointer influence bends strands locally without moving the approval gate.
        float dx = x - uPointer.x;
        float y = aSeed.y * squeeze + uPointer.y * 0.035 * exp(-10.0 * dx * dx);
        gl_Position = vec4(x, y, 0.0, 1.0);
        gl_PointSize = (1.8 + aSeed.x * 1.8) * uDpr;
        vAlpha = 0.18 + 0.22 * (1.0 - abs(y));
        vColor = vec3(0.44, 0.87, 0.83);
      } else if (uMode < 1.5) {
        float p = clamp(uPulse, 0.0, 1.0);
        // The signal crosses the human approval gate before reaching the lineage.
        float inward = smoothstep(0.0, 0.55, p);
        float outward = smoothstep(0.55, 1.0, p);
        float x = mix(uPointer.x, 0.1, inward) + 0.56 * outward;
        float y = mix(uPointer.y, 0.0, inward) + 0.25 * outward;
        gl_Position = vec4(x, y, 0.0, 1.0);
        gl_PointSize = 12.0 * uDpr;
        vAlpha = step(0.0, uPulse) * step(uPulse, 1.0);
        vColor = p < 0.55 ? vec3(0.94, 0.78, 0.51) : vec3(0.44, 0.87, 0.83);
      } else if (uMode < 2.5) {
        gl_Position = vec4(0.66, 0.25, 0.0, 1.0);
        gl_PointSize = (12.0 + 28.0 * (1.0 - abs(uPulse - 1.0))) * uDpr;
        vAlpha = smoothstep(0.7, 1.0, uPulse) * (1.0 - smoothstep(1.0, 1.55, uPulse)) * 0.7;
        vColor = vec3(0.44, 0.87, 0.83);
      } else {
        // Refused send glows at its stop marker, without joining the approved record.
        gl_Position = vec4(0.59, -0.38, 0.0, 1.0);
        gl_PointSize = (7.0 + 14.0 * (1.0 - abs(uPulse - 1.0))) * uDpr;
        vAlpha = smoothstep(0.65, 1.0, uPulse) * (1.0 - smoothstep(1.0, 1.7, uPulse)) * 0.75;
        vColor = vec3(0.85, 0.50, 0.44);
      }
    }`;
  const fragment = `
    precision mediump float;
    varying float vAlpha;
    varying vec3 vColor;
    void main() {
      float d = length(gl_PointCoord - vec2(0.5));
      float edge = 1.0 - smoothstep(0.2, 0.5, d);
      gl_FragColor = vec4(vColor, edge * vAlpha);
    }`;
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const program = gl.createProgram();
  const shaders = [compile(gl.VERTEX_SHADER, vertex), compile(gl.FRAGMENT_SHADER, fragment)];
  shaders.forEach(shader => gl.attachShader(program, shader));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const lowPower = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const count = lowPower ? 80 : 230;
  const seeds = new Float32Array((count + 3) * 2);
  for (let i = 0; i < count; i++) {
    seeds[i * 2] = (i * 0.61803398875) % 1;
    seeds[i * 2 + 1] = Math.sin(i * 94.317) * 0.65;
  }
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
  const seedLocation = gl.getAttribLocation(program, 'aSeed');
  gl.enableVertexAttribArray(seedLocation);
  gl.vertexAttribPointer(seedLocation, 2, gl.FLOAT, false, 0, 0);
  const uniforms = Object.fromEntries(['uTime', 'uPulse', 'uMode', 'uDpr', 'uPointer'].map(name => [name, gl.getUniformLocation(program, name)]));
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  let playing = false;
  let raf = 0;
  let started = 0;
  let pulseDuration = 0;
  let playDuration = 0;
  let origin = [-0.88, 0];
  let influence = origin;

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, lowPower ? 1.25 : 1.5);
    const width = Math.max(1, Math.floor(frame.clientWidth * dpr));
    const height = Math.max(1, Math.floor(frame.clientHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.uniform1f(uniforms.uDpr, dpr);
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(frame);
  resize();

  function pointInCanvas(point) {
    const bounds = canvas.getBoundingClientRect();
    return [
      (point.clientX - bounds.left) / bounds.width * 2 - 1,
      1 - (point.clientY - bounds.top) / bounds.height * 2
    ];
  }

  function stop(finished = false) {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(raf);
    raf = 0;
    frame.classList.remove('webgl-ready');
    onIdle?.(finished);
  }

  const events = new AbortController();
  frame.addEventListener('pointermove', event => {
    // Cursor motion shapes the current field without extending its lifetime.
    if (playing && event.pointerType === 'mouse') influence = pointInCanvas(event);
  }, { passive: true, signal: events.signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  }, { signal: events.signal });
  const visibility = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) stop();
  });
  visibility.observe(frame);
  canvas.addEventListener('webglcontextlost', () => {
    events.abort();
    visibility.disconnect();
    resizeObserver.disconnect();
    stop();
    onContextLost();
  }, { signal: events.signal });

  function draw(now) {
    const elapsed = now - started;
    if (elapsed >= playDuration) {
      stop(true);
      return;
    }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uniforms.uTime, elapsed / 1000);
    gl.uniform1f(uniforms.uPulse, elapsed / pulseDuration);
    gl.uniform2f(uniforms.uPointer, influence[0], influence[1]);
    gl.uniform1f(uniforms.uMode, 0);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.uniform2f(uniforms.uPointer, origin[0], origin[1]);
    gl.uniform1f(uniforms.uMode, 1);
    gl.drawArrays(gl.POINTS, count, 1);
    gl.uniform1f(uniforms.uMode, 2);
    gl.drawArrays(gl.POINTS, count + 1, 1);
    gl.uniform1f(uniforms.uMode, 3);
    gl.drawArrays(gl.POINTS, count + 2, 1);
    frame.classList.add('webgl-ready');
    raf = requestAnimationFrame(draw);
  }

  return {
    play(point) {
      cancelAnimationFrame(raf);
      origin = point ? pointInCanvas(point) : [-0.88, 0];
      influence = origin;
      // Keep the entrance bounded, with time for the record to light up after the gate.
      pulseDuration = 1450;
      // The route settles on the matching poster before the canvas fades away.
      playDuration = 2400;
      playing = true;
      started = performance.now();
      raf = requestAnimationFrame(draw);
    },
    isPlaying() { return playing; },
    stop
  };
}

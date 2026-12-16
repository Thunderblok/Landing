
const canvas = document.getElementById('scene');
const body = document.body;
const track = document.querySelector('.track');
const chapters = [...track.querySelectorAll('.panel')];
const chapterLinks = [...document.querySelectorAll('.chapter-rail a')];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const startButton = document.querySelector('.scene-start');
const pauseButton = document.querySelector('.scene-pause');
const exitButton = document.querySelector('.scene-stop');
const status = document.querySelector('.scene-status');
let manualPaused = false;
let pageHidden = false;
let failed = false;
let startedFromButton = false;
let runId = 0;
let resumeFrame = () => {};
let disposeScene = () => {};

function updateChapter() {
  const midpoint = innerHeight * .48;
  let active = chapters[0].id;
  chapters.forEach(chapter => {
    if (chapter.getBoundingClientRect().top <= midpoint) active = chapter.id;
  });
  chapterLinks.forEach(link => {
    if (link.hash === '#' + active) link.setAttribute('aria-current', 'step');
    else link.removeAttribute('aria-current');
  });
}

function stopScene({restoreFocus = false} = {}) {
  runId++;
  // Preserve the destination as the scene layout contracts above it.
  const anchor = chapters.find(chapter => chapter.getBoundingClientRect().bottom > 80) ||
    document.querySelector('.end');
  const anchorTop = anchor.getBoundingClientRect().top;
  const wasActive = body.classList.contains('scene-active');
  disposeScene();
  disposeScene = resumeFrame = () => {};
  body.classList.remove('scene-active');
  body.classList.add('scene-static');
  if (wasActive) window.scrollBy(0, anchor.getBoundingClientRect().top - anchorTop);
  manualPaused = false;
  pauseButton.textContent = 'Pause scene';
  startButton.disabled = false;
  startButton.hidden = motion.matches || failed;
  updateChapter();
  if (restoreFocus && !startButton.hidden) startButton.focus({preventScroll: true});
}

function showFallback(error) {
  failed = true;
  stopScene();
  status.textContent = 'Interactive scene unavailable. Explore the illustrated steps below.';
  console.warn('The conceptual scene could not render.', error);
}

addEventListener('scroll', updateChapter, {passive: true});
addEventListener('resize', updateChapter, {passive: true});
updateChapter();
startButton.hidden = motion.matches;
startButton.addEventListener('click', () => {
  startedFromButton = true;
  startButton.disabled = true;
  startScene();
});
pauseButton.addEventListener('click', () => {
  manualPaused = !manualPaused;
  pauseButton.textContent = manualPaused ? 'Resume scene' : 'Pause scene';
  if (!manualPaused) resumeFrame();
});
exitButton.addEventListener('click', () => stopScene({restoreFocus: true}));
addEventListener('pagehide', () => { pageHidden = true; stopScene(); });
addEventListener('pageshow', () => { pageHidden = false; });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !manualPaused) resumeFrame();
});
motion.addEventListener('change', () => stopScene());
// The fixed canvas is useful only while the chapter track is on screen.
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting && (startButton.disabled || body.classList.contains('scene-active'))) stopScene();
}).observe(track);

async function startScene() {
if (motion.matches || pageHidden) return;
const currentRun = ++runId;
let THREE;
try { THREE = await import('three'); } catch (error) { if (currentRun === runId) showFallback(error); return; }
if (motion.matches || currentRun !== runId) return;

try{
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true, powerPreference:'low-power' });
const phone = matchMedia('(max-width: 800px)');
let lowDpr = false;
renderer.setPixelRatio(Math.min(devicePixelRatio||1, innerWidth < 800 ? 1.25 : 1.5));
renderer.setClearColor(0x050a14, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x050a14, 0.04);
const camera = new THREE.PerspectiveCamera(46, innerWidth/innerHeight, 0.1, 120);
camera.position.set(0, 0, innerWidth < 800 ? 10 : 8);

const world = new THREE.Group(); scene.add(world);
const block = new THREE.Group(); world.add(block);
block.scale.setScalar(innerWidth < 800 ? .68 : 1);

const R = 1.62, DEPTH = 1.5;

// ---------- hex-prism shell: dark glass with gold Fresnel rim ----------
const prism = new THREE.CylinderGeometry(R, R, DEPTH, 6, 1);
prism.rotateX(Math.PI/2);      // hex face toward camera
prism.rotateZ(Math.PI/6);      // flat-top
const shellMat = new THREE.ShaderMaterial({
  transparent:true, depthWrite:false, side:THREE.DoubleSide,
  uniforms:{ uShell:{value:0.12} },
  vertexShader:`
    varying vec3 vN; varying vec3 vV;
    void main(){
      vec4 wp = modelMatrix * vec4(position,1.0);
      vN = normalize(mat3(modelMatrix) * normal);
      vV = normalize(cameraPosition - wp.xyz);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader:`
    varying vec3 vN; varying vec3 vV; uniform float uShell;
    void main(){
      float f = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 2.6);
      vec3 base = vec3(0.015,0.03,0.06);
      vec3 gold = vec3(0.82,0.64,0.32);
      vec3 col = mix(base, gold, f);
      float a = mix(0.015, 0.42, pow(f,1.5)) * uShell;
      gl_FragColor = vec4(col, a);
    }`
});
const shell = new THREE.Mesh(prism, shellMat); block.add(shell);

// gold wireframe + a soft glow copy (fake bloom)
const edgeGeo = new THREE.EdgesGeometry(prism);
const edge = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color:0xd4b876, transparent:true, opacity:0.42 }));
block.add(edge);
const edgeGlow = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color:0xc9a961, transparent:true, opacity:0.12, blending:THREE.AdditiveBlending, depthWrite:false }));
edgeGlow.scale.set(1.03,1.03,1.03); block.add(edgeGlow);

// soft gold halo behind the block (atmosphere)
const halo = new THREE.Sprite(new THREE.SpriteMaterial({ color:0xc9a961, transparent:true, opacity:0.0, blending:THREE.AdditiveBlending, depthWrite:false }));
halo.scale.set(9,9,1); halo.position.z = -1.2; world.add(halo);

// ---------- interior lattice of Thunderbits ----------
const pts = [];
const step = innerWidth < 800 ? 0.25 : 0.125, rad = R*0.82;
for(let x=-rad; x<=rad; x+=step)
  for(let y=-rad; y<=rad; y+=step){
    if(x*x + y*y > rad*rad) continue;
    for(let z=-DEPTH*0.44; z<=DEPTH*0.44; z+=step){
      pts.push(
        x + (Math.random()-0.5)*0.05,
        y + (Math.random()-0.5)*0.05,
        z + (Math.random()-0.5)*0.05
      );
    }
  }
const N = pts.length/3;
const pos = new Float32Array(pts);
const jit = new Float32Array(N);
for(let i=0;i<N;i++) jit[i]=Math.random();
const lat = new THREE.BufferGeometry();
lat.setAttribute('position', new THREE.BufferAttribute(pos,3));
lat.setAttribute('aJit', new THREE.BufferAttribute(jit,1));
const latMat = new THREE.ShaderMaterial({
  transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
  uniforms:{
    uTime:{value:0}, uBurst:{value:0}, uOpacity:{value:0},
    uScale:{value:innerHeight*renderer.getPixelRatio()},
    uSeedA:{value:new THREE.Vector3(-rad*0.6,-rad*0.5, 0.0)},
    uSeedB:{value:new THREE.Vector3( rad*0.6, rad*0.4, 0.0)},
    uWaveA:{value:0}, uWaveB:{value:0}
  },
  vertexShader:`
    attribute float aJit; uniform float uTime,uBurst,uScale,uWaveA,uWaveB;
    uniform vec3 uSeedA,uSeedB; varying float vAct;
    void main(){
      float dA = distance(position, uSeedA);
      float dB = distance(position, uSeedB);
      float ringA = exp(-9.0*pow(dA - uWaveA, 2.0));
      float ringB = exp(-9.0*pow(dB - uWaveB, 2.0));
      float shimmer = 0.12*(0.5+0.5*sin(uTime*2.2 + aJit*40.0));
      float act = clamp(max(ringA, ringB) + shimmer, 0.0, 1.0) * uBurst;
      vAct = act;
      vec4 mv = modelViewMatrix * vec4(position,1.0);
      float sz = (2.0 + 9.5*act) * (uScale*0.0016 / max(0.1,-mv.z));
      gl_PointSize = sz;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader:`
    precision mediump float; varying float vAct; uniform float uOpacity;
    void main(){
      vec2 c = gl_PointCoord-0.5; float d=length(c); if(d>0.5) discard;
      float glow = smoothstep(0.5,0.14,d);
      float core = smoothstep(0.26,0.0,d);
      vec3 idle = vec3(0.24,0.36,0.58);
      vec3 gold = vec3(0.88,0.68,0.34);
      vec3 hot  = vec3(1.0,0.95,0.80);
      vec3 col = mix(idle, gold, vAct);
      col = mix(col, hot, core*vAct);
      float a = (glow*0.3 + core*1.0) * uOpacity * (0.5 + 0.5*vAct);
      gl_FragColor = vec4(col, a);
    }`
});
const lattice = new THREE.Points(lat, latMat); block.add(lattice);

// ---------- the seal ring ----------
const sealGeo = new THREE.RingGeometry(R*0.9, R*1.0, 6, 1);
const sealMat = new THREE.MeshBasicMaterial({ color:0xe6c98b, transparent:true, opacity:0, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, depthWrite:false });
const seal = new THREE.Mesh(sealGeo, sealMat); seal.rotation.z = Math.PI/6; block.add(seal);

// ---------- ambient motes outside the block ----------
const M = innerWidth < 800 ? 120 : 260; const mp = new Float32Array(M*3);
for(let i=0;i<M;i++){ mp[i*3]=(Math.random()-0.5)*22; mp[i*3+1]=(Math.random()-0.5)*14; mp[i*3+2]=-Math.random()*20-2; }
const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp,3));
const motes = new THREE.Points(mg, new THREE.PointsMaterial({ color:0x5b8cc7, size:0.03, transparent:true, opacity:0.5, blending:THREE.AdditiveBlending, depthWrite:false }));
world.add(motes);

function resize(){ motes.visible = !lowDpr || !phone.matches; camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); renderer.setPixelRatio(lowDpr && phone.matches ? 1 : Math.min(devicePixelRatio||1,innerWidth<760?1.25:1.5)); renderer.setSize(innerWidth,innerHeight); block.scale.setScalar(innerWidth<760 ? .68 : 1); latMat.uniforms.uScale.value=innerHeight*renderer.getPixelRatio(); }
resize(); addEventListener('resize', resize);

// ---------- scroll + mouse ----------
const clamp=(a,b,t)=>{ t=(t-a)/(b-a); return Math.max(0,Math.min(1,t)); };
const smooth=(a,b,t)=>{ t=clamp(a,b,t); return t*t*(3-2*t); };
const easeIO=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;

let targetP=0, renderP=0, mx=0, my=0, tmx=0, tmy=0;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
function onScroll(){
  // Two paired chapters hold four distinct scroll beats. Their picture positions
  // keep the WebGL transitions keyed to the same steps as the illustrated story.
  const steps = [chapters[0], ...track.querySelectorAll('.beat')];
  const stops = steps.map((step, index) => step.getBoundingClientRect().top + scrollY -
    innerHeight * (.3 - (index % 2 === 0 ? .12 : 0)));
  if (scrollY <= stops[0]) { targetP = 0; return; }
  for (let index = 1; index < stops.length; index++) {
    if (scrollY <= stops[index]) { targetP = (index - 1 + clamp(stops[index - 1], stops[index], scrollY)) / (stops.length - 1); return; }
  }
  targetP = 1;
}
addEventListener('scroll', onScroll, {passive:true}); addEventListener('resize', onScroll, {passive:true}); onScroll();
const onPointerMove = e => { if (!finePointer.matches) return; tmx=e.clientX/innerWidth-.5; tmy=e.clientY/innerHeight-.5; };
const onPointerLeave = () => { tmx=0; tmy=0; };
const onPointerDown = () => { if (!finePointer.matches) latMat.uniforms.uBurst.value = 1.4; };
addEventListener('pointermove', onPointerMove); addEventListener('pointerleave', onPointerLeave); canvas.addEventListener('pointerdown', onPointerDown);

const clock=new THREE.Clock();
let firstFrame=true;
let lastFrame = 0, lastTick = performance.now(), previousRaf = 0, sampledFrames = 0;
let fastWindows = 0, frameCursor = 0;
const intervals = new Float64Array(60);
function adaptFrameRate(now) {
  const elapsed = now - previousRaf;
  previousRaf = now;
  // Long gaps caused by an inactive tab or manual pause aren't rendering samples.
  if (!phone.matches || elapsed > 250) return;
  intervals[frameCursor++ % intervals.length] = elapsed;
  if (++sampledFrames < intervals.length) return;
  sampledFrames = 0;
  const ordered = intervals.slice().sort();
  const median = (ordered[29] + ordered[30]) / 2;
  if (!lowDpr && median > 24) {
    lowDpr = true;
    fastWindows = 0;
    resize();
  } else if (lowDpr) {
    fastWindows = median < 18 ? fastWindows + 1 : 0;
    if (fastWindows >= 3) {
      lowDpr = false;
      fastWindows = 0;
      resize();
    }
  }
}
let scheduled=false;
const cleanup = () => {
  scene.traverse(object => { object.geometry?.dispose(); const materials = Array.isArray(object.material) ? object.material : [object.material]; materials.forEach(material => material?.dispose()); });
  renderer.dispose(); removeEventListener('resize', resize); removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll);
  removeEventListener('pointermove', onPointerMove); removeEventListener('pointerleave', onPointerLeave); canvas.removeEventListener('pointerdown', onPointerDown);
  canvas.removeEventListener('webglcontextlost', onContextLost);
};
disposeScene = cleanup;
const onContextLost = event => {
  event.preventDefault();
  showFallback(new Error('WebGL context lost'));
};
resumeFrame = () => { if (!scheduled && currentRun === runId && !manualPaused && !document.hidden && !pageHidden) { scheduled=true; requestAnimationFrame(loop); } };
canvas.addEventListener('webglcontextlost', onContextLost, {once: true});
function loop(now){
  try{
  scheduled=false;
  if (currentRun !== runId || motion.matches) return;
  if (manualPaused || pageHidden || document.hidden) return;
  adaptFrameRate(now);
  if (now-lastFrame < (innerWidth<760?33:16)) { resumeFrame(); return; }
  const dt = Math.min(50, now-lastTick); lastTick = now;
  lastFrame = now;
  renderP += (targetP-renderP) * (motion.matches ? 1 : 1-Math.exp(-dt*.008));
  const p=renderP;
  const t=clock.getElapsedTime();
  mx += (tmx-mx)*0.05; my += (tmy-my)*0.05;

  const descend = smooth(0.08,0.58,p);
  const pull    = smooth(0.72,0.96,p);
  // stop just inside the shell so the whole firing lattice stays in frame
  camera.position.z = (innerWidth<760?10:8) - easeIO(descend)*(innerWidth<760?5.8:4.6) + pull*4.8;
  camera.position.x = mx*0.7*(1.0-descend*0.6);
  camera.position.y = -my*0.5*(1.0-descend*0.6);
  camera.lookAt(0,0,0);

  block.rotation.y = t*0.11 + p*0.5 + mx*0.25;
  block.rotation.x = 0.1 + Math.sin(t*0.22)*0.03 - my*0.2;
  world.rotation.z = Math.sin(t*0.05)*0.02;
  motes.rotation.y = t*0.01;

  // shell dissolves early, so the firing beat is clean lattice (not gold fog)
  const dissolve = smooth(0.26,0.44,p);
  shellMat.uniforms.uShell.value = 0.12*(1.0 - dissolve) + pull*0.08;
  edge.material.opacity = 0.42*(1.0 - smooth(0.24,0.38,p)) + pull*0.42;
  edgeGlow.material.opacity = 0.12*(1.0 - smooth(0.24,0.38,p)) + pull*0.12;
  halo.material.opacity = 0.14*(1.0 - descend*0.92) + pull*0.12;   // atmosphere at hero, gone inside

  // lattice: faint machines visible THROUGH the glass at rest, full burst once inside, dims on reform
  latMat.uniforms.uTime.value = t;
  latMat.uniforms.uOpacity.value = (0.18 + 0.82*smooth(0.22,0.44,p)) * (1.0 - pull*0.72);
  // the seal: crisp gold hex ring rushes inward and snaps shut, with a lattice flash
  const sealP = smooth(0.65,0.74,p) * (1.0 - smooth(0.80,0.9,p));
  latMat.uniforms.uBurst.value = ((0.14 + 0.86*smooth(0.24,0.46,p)) + sealP*0.5) * (1.0 - pull*0.62);
  const maxW = rad*2.2;
  latMat.uniforms.uWaveA.value = (t*0.72) % maxW;
  latMat.uniforms.uWaveB.value = (t*0.72 + maxW*0.5) % maxW;

  sealMat.opacity = sealP;
  seal.scale.setScalar(0.95 - sealP*0.55 + (0.5+0.5*Math.sin(t*4.0))*0.03);

  renderer.render(scene, camera);
  if (firstFrame) {
    firstFrame = false;
    const anchor = chapters[0].getBoundingClientRect().top;
    body.classList.replace('scene-static', 'scene-active');
    window.scrollBy(0, chapters[0].getBoundingClientRect().top - anchor);
    resize();
    onScroll();
    updateChapter();
    status.textContent = '';
    if (startedFromButton) pauseButton.focus({preventScroll: true});
  }
  resumeFrame();
  }catch(error){ showFallback(error); }
}
resumeFrame();
}catch(error){ showFallback(error); }
}

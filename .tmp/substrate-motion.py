from pathlib import Path
p=Path('substrate.html')
s=p.read_text()
a=s.index('const canvas = document')
b=s.index('async function startScene()',a)
s=s[:a]+'''const canvas = document.getElementById('scene');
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

'''+s[b:]
s=s.replace("try { THREE = await import('three'); } catch (error) { showFallback(error); return; }", "try { THREE = await import('three'); } catch (error) { if (currentRun === runId) showFallback(error); return; }")
s=s.replace("let lowDpr = false;", "const phone = matchMedia('(max-width: 800px)');\nlet lowDpr = false;")
s=s.replace('function resize(){ camera.aspect','function resize(){ motes.visible = !lowDpr || !phone.matches; camera.aspect').replace('lowDpr ? 1 : Math.min', 'lowDpr && phone.matches ? 1 : Math.min')
s=s.replace("  // Use the centers of the five authored chapters so camera beats follow copy.\n  const stops = chapters.map(chapter => chapter.offsetTop + chapter.offsetHeight*.5 - innerHeight*.5);", """  // Two paired chapters hold four distinct scroll beats. Their picture positions
  // keep the WebGL transitions keyed to the same steps as the illustrated story.
  const steps = [chapters[0], ...track.querySelectorAll('.beat')];
  const stops = steps.map((step, index) => step.getBoundingClientRect().top + scrollY -
    innerHeight * (.3 - (index % 2 === 0 ? .12 : 0)));""")
s=s.replace('let lastFrame=0, lastTick=performance.now(), frameCount=0; const frameTimes=[];', '''let lastFrame = 0, lastTick = performance.now(), previousRaf = 0, sampledFrames = 0;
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
}''')
s=s.replace("  runId++; document.body.classList.remove('scene-active');\n", "")
s=s.replace("  manualPaused = false; pauseButton.setAttribute('aria-pressed','false'); pauseButton.setAttribute('aria-label','Pause scene'); pauseButton.textContent = 'Ⅱ';\n  startButton.hidden = false; startButton.disabled = false; resumeFrame = () => {}; stopCurrent = () => {};", "  canvas.removeEventListener('webglcontextlost', onContextLost);")
s=s.replace('stopCurrent = cleanup;', '''disposeScene = cleanup;
const onContextLost = event => {
  event.preventDefault();
  showFallback(new Error('WebGL context lost'));
};''')
s=s.replace("canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); cleanup(); showFallback(new Error('WebGL context lost')); }, {once:true});", "canvas.addEventListener('webglcontextlost', onContextLost, {once: true});")
s=s.replace('function loop(){','function loop(now){').replace('  const now = performance.now();\n  if (now-lastFrame', '  adaptFrameRate(now);\n  if (now-lastFrame')
x=s.index('  const renderStart=performance.now()')
y=s.index('  resumeFrame();', x)
s=s[:x]+'''  renderer.render(scene, camera);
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
'''+s[y:]
s=s.replace('  }catch(error){ cleanup(); showFallback(error); }','  }catch(error){ showFallback(error); }').replace("motion.addEventListener('change', () => { stopCurrent(); document.body.classList.toggle('scene-static', motion.matches); startButton.hidden = motion.matches; });\n","")
p.write_text(s)

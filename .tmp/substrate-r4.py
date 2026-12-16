from pathlib import Path
p = Path('substrate.html')
s = p.read_text()
head = s.index('<style>')
end = s.index('<script type="importmap">', head)
s = s[:head] + s[end:]
head = s.index('<style>')
end = s.index('</head>', head)
s = s[:head] + '''<link rel="stylesheet" href="/assets/css/secondary-v3.css">
<link rel="stylesheet" href="/assets/css/substrate-scene.css">
''' + s[end:]
s = s.replace('ThunderBlock, illustrated', 'A sample journey').replace('content="#050a14"', 'content="#080e17"').replace('/assets/og-image.png', '/assets/substrate-preview.png')
s = s.replace('<body>', '<body class="scene-static">')
start = s.index('<div id="stage">')
end = s.index('<nav class="oko-nav"', start)
s = s[:start] + '''<canvas id="scene" aria-hidden="true"></canvas>

''' + s[end:]
s = s.replace('>Proof<', '>Security &amp; records<').replace('>Proof <', '>Security &amp; records <')
s = '\n'.join(line for line in s.split('\n') if 'thunderline.net/sign-in' not in line and '<li><a href="/pricing/">' not in line)
insert = s.index('    </ul>', s.index('<ul class="oko-nav-links">'))
s = s[:insert] + '      <li><a href="/docs/">Docs</a></li>\n' + s[insert:]
start = s.index('<div class="prog">')
end = s.index('<footer', start)
rail = '''  <a href="#chapter-1" aria-current="step">Overview</a>
  <a href="#chapter-2">Authorize &amp; act</a>
  <a href="#chapter-3">Record &amp; review</a>'''
s = s[:start] + '''<div class="scene-controls">
  <nav class="chapter-rail" aria-label="Interactive scene chapters">
''' + rail + '''
  </nav>
  <button class="scene-pause" type="button">Pause scene</button>
  <button class="scene-stop" type="button">Exit scene</button>
</div>
<main id="main-content">
<div class="track">
  <section class="panel overview" id="chapter-1" aria-labelledby="overview-title">
    <div class="cap">
      <p class="eye">Conceptual scene · no live data</p>
      <h1 id="overview-title">A sample <em>journey.</em></h1>
      <p>See how a ThunderBlock task moves from permission to review.</p>
      <a class="journey-link" href="/observatory/">See the step-by-step example →</a>
    </div>
    <figure class="journey-poster">
      <img src="/assets/hero-fallback.svg" width="1000" height="800" alt="">
      <figcaption>Agent flow, authority gate, and record lineage</figcaption>
    </figure>
    <div class="journey-controls">
      <nav class="chapter-rail" aria-label="Illustrated scene chapters">
''' + rail + '''
      </nav>
      <button class="scene-start" type="button" hidden>Animate scene</button>
      <p class="scene-status" role="status"></p>
    </div>
  </section>
  <section class="panel" id="chapter-2" aria-labelledby="authorize-title">
    <h2 id="authorize-title">Authorize and act.</h2>
    <div class="beats">
      <figure class="beat">
        <figcaption id="set-authority"><h3>Set authority.</h3><p>A person sets roles, permissions, and review points.</p></figcaption>
        <img src="/assets/substrate-authority.svg" width="520" height="340" loading="lazy" alt="A gold boundary encloses the permitted workspace. An approval point sits on its edge.">
      </figure>
      <figure class="beat">
        <figcaption id="act-within-scope"><h3>Act within scope.</h3><p>An agent performs only the approved task.</p></figcaption>
        <img src="/assets/substrate-action.svg" width="520" height="340" loading="lazy" alt="The teal agent path reaches the task inside the workspace. A second branch stops at the boundary.">
      </figure>
    </div>
  </section>
  <section class="panel" id="chapter-3" aria-labelledby="review-title">
    <h2 id="review-title">Record and review.</h2>
    <div class="beats">
      <figure class="beat" id="chapter-4">
        <figcaption><h3>Leave a record.</h3><p>The example shows what a reviewable record could contain.</p></figcaption>
        <img src="/assets/substrate-record.svg" width="520" height="340" loading="lazy" alt="Sample identifiers A-01, T-02, and R-03 connect authority, task, and receipt.">
      </figure>
      <figure class="beat" id="chapter-5">
        <figcaption><h3>Review the result.</h3><p>A person checks the result before the next task.</p></figcaption>
        <img src="/assets/substrate-review.svg" width="520" height="340" loading="lazy" alt="The human review surface highlights sample receipt R-03 and the next decision.">
      </figure>
    </div>
  </section>
</div>
<section class="end" id="scene-end">
  <h2>Take the next step.</h2>
  <p>Explore the records or discuss a beta ThunderBlock workspace.</p>
  <div class="btnrow">
    <a class="btn solid" href="mailto:mo@okoholding.com?subject=ThunderBlock%20workspace%20request">Request a workspace →</a>
    <a class="btn ghost" href="/security/#receipt-spine">Review action records →</a>
  </div>
  <p><a href="/platform/">Explore Thunderline →</a></p>
</section>
</main>

''' + s[end:]
# Keep figure captions valid as first child and preserve the previous final anchors.
s = s.replace('Product &amp; Platform', 'Products').replace('Engineering &amp; Trust', 'Trust').replace('Documentation (10 Snippets)', 'Documentation').replace('Security and records', 'Security &amp; records').replace('System Status', 'Status').replace('About OKO', 'Company').replace('Investor Materials', 'Investors').replace('>mo@okoholding.com</a>', '>Contact</a>').replace('Observatory Walkthrough', 'Observatory').replace('Thunderline Substrate', 'Platform').replace('ThunderBlock (beta)', 'Product')
s = '\n'.join(line for line in s.split('\n') if not any(f'<li><a href="{url}"' in line for url in ['/substrate.html','/changelog/','https://github.com','/team/','/jobs/']))
s = s.replace('        <p class="oko-footer-summary">Thunderline is designed to record authorized agent actions for review.</p>\n','').replace('Conceptual architectural illustration. No runtime connection or live production telemetry.', 'Conceptual illustration · no live data.')
p.write_text(s)

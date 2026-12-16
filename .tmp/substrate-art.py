from pathlib import Path

def scene(name, start, end, art, legend):
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 340">
  <defs>
    <radialGradient id="field" cx="56%" cy="52%" r="70%">
      <stop stop-color="#183941"/><stop offset="1" stop-color="#080e17"/>
    </radialGradient>
    <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M0 20V0H20" fill="none" stroke="#70ded4" stroke-opacity=".13"/>
    </pattern>
    <filter id="glow" x="-80%" y="-80%" width="260%" height="260%">
      <feGaussianBlur stdDeviation="6"/>
    </filter>
    <linearGradient id="beam"><stop stop-color="#70ded4" stop-opacity="0"/><stop offset="1" stop-color="#70ded4"/></linearGradient>
  </defs>
  <rect width="520" height="340" fill="url(#field)"/>
  <rect width="520" height="340" fill="url(#grid)"/>
  <path d="M89 41H70v19m361-19h19v19M89 299H70v-19m361 19h19v-19" fill="none" stroke="#78959a" stroke-opacity=".6"/>
  <g font-family="monospace" font-size="13" letter-spacing="1.1">
    <text x="86" y="65" fill="#efc783">{start}</text>
    <text x="434" y="65" text-anchor="end" fill="#b9c5ca">{end}</text>
  </g>
{art}
  <text x="260" y="282" text-anchor="middle" font-family="monospace" font-size="15" letter-spacing="1" fill="#f4f0e6">{legend}</text>
</svg>
'''
    Path(f'assets/substrate-{name}.svg').write_text(svg)

boundary = '''    <polygon points="183,104 337,104 385,176 337,248 183,248 135,176" fill="#efc783" fill-opacity=".045" stroke="#efc783" stroke-width="2"/>
    <polygon points="192,116 328,116 370,176 328,236 192,236 150,176" fill="none" stroke="#efc783" stroke-opacity=".42"/>
'''
scene('authority', 'AUTHORITY', '01', f'''  <g fill="none">
    <ellipse cx="260" cy="176" rx="146" ry="86" stroke="#efc783" stroke-opacity=".22"/>
    <path d="M90 176h76m188 0h76m-170-81v156" stroke="#efc783" stroke-opacity=".32" stroke-dasharray="4 6"/>
  </g>
{boundary}
  <path d="M260 113v47m0 33v22" stroke="#efc783" stroke-width="2"/>
  <circle cx="260" cy="176" r="29" fill="#efc783" opacity=".36" filter="url(#glow)"/>
  <circle cx="260" cy="176" r="18" fill="#0d1823" stroke="#efc783" stroke-width="2"/>
  <path d="m252 176 6 6 10-13" fill="none" stroke="#efc783" stroke-width="2"/>
  <g fill="#70ded4"><circle cx="260" cy="104" r="5"/><circle cx="201" cy="210" r="4"/><circle cx="319" cy="210" r="4"/></g>
  <path d="m201 210 41-24m77 24-41-24" stroke="#70ded4" stroke-opacity=".5"/>''', 'WORKSPACE BOUNDARY')
scene('action', 'ACTION', '02', f'''{boundary}
  <g fill="none" stroke-width="3">
    <path d="M95 176h82l25-22h53l26 28h44" stroke="#70ded4" opacity=".5" filter="url(#glow)"/>
    <path d="M95 176h82l25-22h53l26 28h44" stroke="#70ded4"/>
    <path d="M255 154l47-25h48" stroke="#e8a29a" stroke-opacity=".55" stroke-dasharray="5 6"/>
    <path d="m343 122 14 14m0-14-14 14" stroke="#e8a29a"/>
  </g>
  <g fill="#70ded4"><circle cx="110" cy="176" r="3"/><circle cx="146" cy="176" r="5"/><circle cx="202" cy="154" r="4"/><circle cx="281" cy="182" r="5"/></g>
  <circle cx="325" cy="182" r="16" fill="#70ded4" opacity=".3" filter="url(#glow)"/>
  <circle cx="325" cy="182" r="12" fill="#0c1d24" stroke="#70ded4" stroke-width="2"/>
  <path d="m321 182 3 3 5-6" fill="none" stroke="#70ded4" stroke-width="2"/>''', 'APPROVED PATH')
scene('record', 'LINEAGE', '03', '''  <g fill="none">
    <path d="M118 176h31l81-39 116 39m-197 0 81 42 116-42h78" stroke="#70ded4" stroke-opacity=".45" stroke-width="2"/>
    <path d="m149 176 81-39 116 39" stroke="#efc783" stroke-width="4" opacity=".7" filter="url(#glow)"/>
    <path d="m149 176 81-39 116 39" stroke="#efc783" stroke-width="2"/>
    <ellipse cx="346" cy="176" rx="50" ry="45" stroke="#efc783" stroke-opacity=".32"/>
  </g>
  <g fill="#0c1d24" stroke="#70ded4" stroke-width="2"><circle cx="149" cy="176" r="10"/><circle cx="230" cy="137" r="10"/><circle cx="230" cy="218" r="5"/></g>
  <circle cx="346" cy="176" r="20" fill="#0d1823" stroke="#efc783" stroke-width="2"/>
  <path d="M340 167h8l4 4v14h-12z m3 8h6m-6 4h6" fill="none" stroke="#efc783" stroke-width="1.5"/>
  <g font-family="monospace" font-size="15" text-anchor="middle" fill="#f4f0e6">
    <text x="149" y="152">A-01</text><text x="230" y="113">T-02</text><text x="346" y="232">R-03</text>
  </g>''', 'SAMPLE RECEIPT')
scene('review', 'HUMAN REVIEW', '04', '''  <path d="M88 176h58m230 0h58" fill="none" stroke="url(#beam)" stroke-width="2"/>
  <rect x="150" y="100" width="220" height="145" rx="7" fill="#efc783" opacity=".22" filter="url(#glow)"/>
  <rect x="150" y="100" width="220" height="145" rx="7" fill="#0d1823" stroke="#efc783" stroke-width="2"/>
  <path d="M150 132h220m-198 24h74m-74 18h62m-62 18h60m-60 18h78" fill="none" stroke="#78959a" stroke-opacity=".55"/>
  <text x="171" y="122" fill="#efc783" font-family="monospace" font-size="13">RECEIPT R-03</text>
  <rect x="263" y="148" width="87" height="74" rx="4" fill="#70ded4" fill-opacity=".07" stroke="#70ded4"/>
  <g fill="none" stroke="#70ded4" stroke-width="2">
    <circle cx="306.5" cy="174" r="9"/>
    <path d="M290 202v-4a16.5 12 0 0 1 33 0v4"/>
  </g>
  <path d="m372 212 21 26 3-11 12-2z" fill="#efc783"/>''', 'EVIDENCE AT REVIEW')

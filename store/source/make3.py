import sys,math
D=sys.argv[1]
src=open(D+'/make.py').read(); ns={}; sys.argv=['x',D]; exec(src,ns)
FACE,CSS,page=ns['FACE'],ns['CSS'],ns['page']

# 7 retro sunburst poster, Orbit in sunglasses
rays=''.join(f'<path d="M0,0 L{1200*math.cos(math.radians(a)):.0f},{1200*math.sin(math.radians(a)):.0f} L{1200*math.cos(math.radians(a+7.5)):.0f},{1200*math.sin(math.radians(a+7.5)):.0f}Z"/>' for a in range(0,360,15))
art7=f'''<svg class="art" width="1024" height="500" viewBox="0 0 1024 500"><defs><g id="face">{FACE}</g></defs>
<rect width="1024" height="500" fill="#f6b23e"/>
<g transform="translate(250,300)" fill="#f9c766">{rays}</g>
<circle cx="250" cy="300" r="190" fill="#f28c28"/><circle cx="250" cy="300" r="150" fill="#ef6f2e"/>
<path d="M0,410 C120,380 200,420 300,400 S470,370 520,400 L520,500 L0,500Z" fill="#1d6b6b"/>
<path d="M0,450 C140,425 260,460 380,440 S480,430 520,445 L520,500 L0,500Z" fill="#124848"/>
<rect x="470" width="554" height="500" fill="#123a4a"/>
<path d="M470,0 L470,500" stroke="#f6b23e" stroke-width="8"/>
<g transform="translate(250,268) scale(1.15)"><use href="#face"/>
 <g transform="translate(0,-14)"><rect x="-50" y="-12" width="40" height="26" rx="10" fill="#111"/><rect x="10" y="-12" width="40" height="26" rx="10" fill="#111"/>
 <path d="M-10,-4 L10,-4" stroke="#111" stroke-width="5"/><path d="M-42,-6 l14,0" stroke="#5ad1ff" stroke-width="3" stroke-linecap="round"/><path d="M18,-6 l14,0" stroke="#5ad1ff" stroke-width="3" stroke-linecap="round"/></g></g>
</svg>'''
page('style7',art7,CSS%(510,86,'#fff4e0','#f6b23e','#ffe7c2','rgba(255,255,255,.08)','rgba(246,178,62,.7)','#fff4e0','#fff')+'.chip.o{background:#ef6f2e;border-color:#ef6f2e}')

# 8 dashboard bobblehead
art8=f'''<svg class="art" width="1024" height="500" viewBox="0 0 1024 500"><defs><g id="face">{FACE}</g>
<linearGradient id="w8" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d3e7a"/><stop offset=".7" stop-color="#d98a6a"/><stop offset="1" stop-color="#f3c18a"/></linearGradient></defs>
<rect width="1024" height="500" fill="#0c0f18"/>
<path d="M-20,20 C300,-10 720,-10 1044,20 L1044,330 L-20,330Z" fill="url(#w8)"/>
<path d="M-20,250 L100,200 L210,240 L330,190 L450,250 L560,270 L1044,285 L1044,330 L-20,330Z" fill="#2a2e4f"/>
<path d="M340,330 L470,255 L490,255 L640,330Z" fill="#3d3f4c"/><path d="M480,260 L481,275 M482,288 L484,305 M486,316 L488,330" stroke="#ffd23f" stroke-width="3"/>
<path d="M-20,300 C300,280 720,280 1044,300 L1044,500 L-20,500Z" fill="#14171f"/>
<path d="M-20,300 C300,280 720,280 1044,300" stroke="#2a2f3c" stroke-width="6" fill="none"/>
<g transform="translate(330,310) rotate(-2)">
 <rect x="-110" y="-10" width="220" height="140" rx="16" fill="#05070c" stroke="#2a2f3c" stroke-width="4"/>
 <rect x="-100" y="0" width="200" height="120" rx="10" fill="#f2efe6"/>
 <path d="M-100,80 L100,30 M-40,0 L-20,120 M40,0 L60,120" stroke="#fff" stroke-width="7"/>
 <path d="M-30,120 C-25,80 -10,50 30,20" stroke="#2F8CFF" stroke-width="9" fill="none" stroke-linecap="round"/>
 <rect x="-100" y="0" width="200" height="30" rx="10" fill="#1565C0"/><rect x="-100" y="18" width="200" height="12" fill="#1565C0"/>
 <path d="M-86,24 L-86,12 L-78,12 L-78,7 L-70,15 L-78,23 L-78,18 L-82,18 L-82,24Z" fill="#fff"/>
 <text x="-62" y="22" font-family="N" font-weight="800" font-size="16" fill="#fff">300 m  Exit 16</text>
</g>
<g transform="translate(140,300)">
 <ellipse cx="0" cy="8" rx="42" ry="10" fill="#05070c"/>
 <path d="M-26,0 C-30,-40 30,-40 26,0Z" fill="#7d4526"/><ellipse cx="0" cy="-14" rx="12" ry="16" fill="#f7f0e6"/>
 <path d="M0,-34 q-8,-6 0,-12 q8,-6 0,-12 q-8,-6 0,-12" stroke="#b8bcc8" stroke-width="4" fill="none"/>
 <g transform="translate(0,-130) rotate(-10) scale(.85)"><use href="#face"/></g>
 <g stroke="#fff" stroke-width="3" opacity=".5" stroke-linecap="round" fill="none"><path d="M-80,-150 q-8,10 0,20"/><path d="M80,-150 q8,10 0,20"/></g>
</g>
</svg>'''
page('style8',art8,CSS%(520,62,'#fff','#ffcf7a','#fff','rgba(0,0,0,.3)','rgba(255,255,255,.6)','#fff','#fff')+'.t{text-shadow:0 2px 10px rgba(20,10,40,.45)}'+'.chip.o{background:#ff9100;border-color:#ff9100}')

# 9 outdoor adventure patch on topo paper
ringtext='OFFLINE MAPS • CANADA & USA • OFFLINE MAPS • CANADA & USA • '
art9=f'''<svg class="art" width="1024" height="500" viewBox="0 0 1024 500"><defs><g id="face">{FACE}</g>
<path id="top" d="M100,250 A150,150 0 0,1 400,250"/><path id="bot" d="M105,250 A145,145 0 0,0 395,250"/>
<clipPath id="in9"><circle cx="250" cy="250" r="118"/></clipPath></defs>
<rect width="1024" height="500" fill="#efe6d2"/>
<g fill="none" stroke="#b89b6a" stroke-opacity=".35" stroke-width="2">
 <path d="M520,60 C620,20 720,90 820,50 S980,30 1040,60"/><path d="M520,100 C620,60 720,130 820,90 S980,70 1040,100"/>
 <path d="M500,430 C620,390 740,460 860,420 S990,400 1040,430"/><path d="M500,470 C620,430 740,500 860,460 S990,440 1040,470"/>
 <ellipse cx="80" cy="60" rx="120" ry="60"/><ellipse cx="80" cy="60" rx="70" ry="32"/><ellipse cx="60" cy="460" rx="150" ry="70"/></g>
<circle cx="250" cy="250" r="190" fill="#1f4d3a"/>
<circle cx="250" cy="250" r="190" fill="none" stroke="#e8dcc0" stroke-width="10" stroke-dasharray="3 6" />
<circle cx="250" cy="250" r="176" fill="none" stroke="#e8dcc0" stroke-width="4"/>
<circle cx="250" cy="250" r="124" fill="#e8dcc0"/>
<text font-family="N" font-weight="800" font-size="27" fill="#f3e9d2" letter-spacing="6" text-anchor="middle"><textPath href="#top" startOffset="50%">OFFLINE MAPS</textPath></text><text font-family="N" font-weight="800" font-size="27" fill="#f3e9d2" letter-spacing="6" text-anchor="middle" dominant-baseline="hanging"><textPath href="#bot" startOffset="50%">CANADA &amp; USA</textPath></text><g fill="#f3e9d2"><path d="M88,250 l8,-8 l8,8 l-8,8Z"/><path d="M396,250 l8,-8 l8,8 l-8,8Z"/></g>
<g clip-path="url(#in9)">
 <rect x="120" y="120" width="260" height="260" fill="#9fd3e8"/>
 <path d="M120,320 L180,250 L215,285 L270,215 L330,290 L380,255 L380,380 L120,380Z" fill="#4f7d6b"/>
 <path d="M270,215 L290,240 L278,236 L270,246 L262,236 L250,240Z" fill="#fff"/>
 <path d="M120,345 L380,330 L380,380 L120,380Z" fill="#2f5e48"/>
 <g fill="#1f4d3a"><path d="M140,350 L152,310 L164,350Z"/><path d="M335,350 L348,305 L361,350Z"/><path d="M355,352 L365,322 L375,352Z"/></g>
 <g transform="translate(250,262) scale(.92)"><use href="#face"/></g>
</g>
<circle cx="250" cy="250" r="124" fill="none" stroke="#1f4d3a" stroke-width="5"/>
</svg>'''
page('style9',art9,CSS%(510,84,'#1f2a22','#1f7a4d','#3a4a3e','#fffaf0','#c9b48a','#1f2a22','#fff')+'.chip.o{background:#e86a1c;border-color:#e86a1c}')

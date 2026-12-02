import sys
D=sys.argv[1]
FACE='''
<g id="ears">
 <path d="M-50,-48 C-108,-46 -126,38 -112,108 C-104,146 -62,146 -56,104 C-50,62 -38,8 -50,-48Z" fill="#6b3a1f"/>
 <path d="M50,-48 C108,-46 126,38 112,108 C104,146 62,146 56,104 C50,62 38,8 50,-48Z" fill="#6b3a1f"/>
 <g fill="none" stroke="#4e2914" stroke-width="3.2" stroke-linecap="round">
  <path d="M-100,30 q8,-7 16,0 t16,0"/><path d="M-104,62 q8,-7 16,0 t16,0"/><path d="M-100,94 q8,-7 16,0 t16,0"/>
  <path d="M68,30 q8,-7 16,0 t16,0"/><path d="M72,62 q8,-7 16,0 t16,0"/><path d="M68,94 q8,-7 16,0 t16,0"/></g>
</g>
<ellipse cx="0" cy="0" rx="62" ry="70" fill="#7d4526"/>
<path d="M-7,-40 L7,-40 L13,12 L-13,12Z" fill="#f7f0e6"/>
<path d="M0,-34 C-16,-46 -24,-66 -10,-72 C-4,-74 0,-69 0,-66 C0,-69 4,-74 10,-72 C24,-66 16,-46 0,-34Z" fill="#f7f0e6"/>
<ellipse cx="0" cy="32" rx="42" ry="33" fill="#f7f0e6"/>
<g fill="#c9a98f"><circle cx="-22" cy="30" r="2.2"/><circle cx="-29" cy="38" r="2"/><circle cx="-18" cy="42" r="1.8"/><circle cx="22" cy="30" r="2.2"/><circle cx="29" cy="38" r="2"/><circle cx="18" cy="42" r="1.8"/></g>
<ellipse cx="0" cy="18" rx="17" ry="11.5" fill="#4a2a20"/><ellipse cx="-5" cy="14" rx="5" ry="2.6" fill="#8a5a4a"/>
<path d="M-14,40 Q-7,48 0,41 Q7,48 14,40" fill="none" stroke="#4a2a20" stroke-width="3" stroke-linecap="round"/>
<path d="M-6,44 Q0,58 6,44Z" fill="#f08c9a"/>
<g><circle cx="-25" cy="-12" r="10" fill="#2a1608"/><circle cx="25" cy="-12" r="10" fill="#2a1608"/>
<circle cx="-22" cy="-15" r="3.4" fill="#fff"/><circle cx="28" cy="-15" r="3.4" fill="#fff"/></g>
<path d="M-36,-27 q10,-7 20,-2" stroke="#c88a4a" stroke-width="4" fill="none" stroke-linecap="round"/>
<path d="M36,-27 q-10,-7 -20,-2" stroke="#c88a4a" stroke-width="4" fill="none" stroke-linecap="round"/>
'''
CSS='''@font-face{font-family:N;font-weight:600;src:url(nunito-600.woff2)}@font-face{font-family:N;font-weight:800;src:url(nunito-800.woff2)}
html,body{margin:0;width:1024px;height:500px;overflow:hidden}.c{position:relative;width:1024px;height:500px;font-family:N;overflow:hidden}
svg.art{position:absolute;inset:0}.t{position:absolute;left:%dpx;top:%dpx;right:36px;color:%s}
h1{margin:0;font-weight:800;font-size:86px;letter-spacing:-1px;line-height:1}h1 span{color:%s}
.sub{margin-top:14px;font-size:33px;font-weight:600;line-height:1.2;color:%s}
.chips{margin-top:28px;display:flex;flex-wrap:wrap;gap:10px}
.chip{font-size:18px;font-weight:600;padding:7px 13px;border-radius:22px;background:%s;border:1.5px solid %s;color:%s}
.chip.o{background:rgba(255,145,0,.16);border-color:rgba(255,145,0,.8);color:%s}'''
TEXT='''<div class="t"><h1>Orbit <span>GPS</span></h1><div class="sub">Free offline GPS for Canada&nbsp;&amp;&nbsp;the&nbsp;US</div>
<div class="chips"><div class="chip">Lane guidance</div><div class="chip">Android Auto</div><div class="chip">Works offline</div><div class="chip o">Overnight parking &amp; free camping</div></div></div>'''
def page(name, art, css):
    open(f'{D}/{name}.html','w').write(f'<!doctype html><html><head><meta charset="utf-8"><style>{css}</style></head><body><div class="c">{art}{TEXT}</div></body></html>')

# 1 road trip at sunset
art1=f'''<svg class="art" width="1024" height="500" viewBox="0 0 1024 500"><defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1f5e"/><stop offset=".55" stop-color="#7a3f86"/><stop offset=".85" stop-color="#ff8a4c"/><stop offset="1" stop-color="#ffc46b"/></linearGradient>
<g id="face">{FACE}</g></defs>
<rect width="1024" height="500" fill="url(#sky)"/>
<circle cx="250" cy="300" r="70" fill="#ffd27a" opacity=".85"/>
<path d="M0,330 L90,250 L160,300 L250,210 L340,290 L420,240 L520,320 L520,500 L0,500Z" fill="#3c2a5c"/>
<path d="M0,370 L120,310 L230,350 L330,300 L470,360 L560,330 L1024,380 L1024,500 L0,500Z" fill="#2a1f45"/>
<path d="M0,500 L0,430 C200,400 420,440 640,410 C800,390 920,420 1024,400 L1024,500Z" fill="#1a1433"/>
<path d="M-10,478 C200,452 420,480 640,462 C800,450 920,470 1040,462" stroke="#3fd6e8" stroke-width="6" fill="none" stroke-dasharray="1 0" opacity=".9"/>
<g transform="translate(985,452)"><ellipse cx="0" cy="10" rx="12" ry="4" fill="#000" opacity=".3"/><path d="M0,8 C-6,-2 -20,-12 -20,-26 A20,20 0 1 1 20,-26 C20,-12 6,-2 0,8Z" fill="#ff9100"/><circle cx="0" cy="-26" r="8" fill="#fff"/></g>
<g fill="#fff" opacity=".8"><circle cx="80" cy="50" r="1.5"/><circle cx="300" cy="40" r="1.2"/><circle cx="420" cy="90" r="1.4"/><circle cx="180" cy="110" r="1"/><circle cx="600" cy="30" r="1.3"/><circle cx="960" cy="60" r="1.5"/><circle cx="760" cy="120" r="1"/></g>
<g transform="translate(70,272)">
 <ellipse cx="190" cy="180" rx="200" ry="10" fill="#000" opacity=".25"/>
 <rect x="80" y="-12" width="6" height="14" fill="#555"/><rect x="290" y="-12" width="6" height="14" fill="#555"/>
 <path d="M30,-14 C90,-36 300,-36 360,-14 C300,-4 90,-4 30,-14Z" fill="#d62828"/><path d="M40,-15 C100,-28 290,-28 350,-15" stroke="#9d0208" stroke-width="3" fill="none"/>
 <path d="M10,60 C10,10 40,0 90,0 L300,0 C350,0 380,30 385,80 L388,150 C388,165 378,172 365,172 L25,172 C14,172 8,164 8,152Z" fill="#f4ecd8"/>
 <path d="M8,100 L388,100 L388,150 C388,165 378,172 365,172 L25,172 C14,172 8,164 8,152Z" fill="#2fa3b5"/>
 <rect x="8" y="94" width="380" height="10" fill="#f4ecd8"/>
 <path d="M300,12 L345,12 C365,14 376,40 378,72 L300,72Z" fill="#8fd3e8" stroke="#2a4a6a" stroke-width="3"/>
 <rect x="40" y="14" width="88" height="62" rx="8" fill="#2a3a66"/>
 <rect x="140" y="14" width="140" height="58" rx="8" fill="#8fd3e8" stroke="#2a4a6a" stroke-width="3"/>
 <circle cx="95" cy="172" r="30" fill="#222"/><circle cx="95" cy="172" r="13" fill="#bbb"/>
 <circle cx="305" cy="172" r="30" fill="#222"/><circle cx="305" cy="172" r="13" fill="#bbb"/>
 <rect x="372" y="110" width="18" height="12" rx="3" fill="#ffe28a"/>
</g>
<g transform="translate(160,292) scale(.72) rotate(-6)">
 <path d="M-40,-30 C-90,-60 -170,-50 -220,-20 C-190,-30 -150,-25 -120,-10 C-150,0 -185,15 -205,35 C-160,15 -100,10 -50,10Z" fill="#6b3a1f"/>
 <path d="M30,-55 C-20,-95 -110,-105 -170,-85 C-135,-82 -100,-75 -75,-62 C-105,-58 -140,-45 -160,-30 C-110,-42 -40,-45 20,-25Z" fill="#5e3219"/>
 <g fill="none" stroke="#4e2914" stroke-width="3" stroke-linecap="round" opacity=".8"><path d="M-160,-25 q10,-6 20,0 t20,0"/><path d="M-120,-70 q10,-6 20,0 t20,0"/></g>
 <ellipse cx="0" cy="0" rx="62" ry="70" fill="#7d4526"/>
 <path d="M-7,-40 L7,-40 L13,12 L-13,12Z" fill="#f7f0e6"/><path d="M0,-34 C-16,-46 -24,-66 -10,-72 C-4,-74 0,-69 0,-66 C0,-69 4,-74 10,-72 C24,-66 16,-46 0,-34Z" fill="#f7f0e6"/>
 <ellipse cx="0" cy="32" rx="42" ry="33" fill="#f7f0e6"/>
 <g fill="#c9a98f"><circle cx="-22" cy="30" r="2.2"/><circle cx="-29" cy="38" r="2"/><circle cx="22" cy="30" r="2.2"/><circle cx="29" cy="38" r="2"/></g>
 <ellipse cx="0" cy="18" rx="17" ry="11.5" fill="#4a2a20"/><ellipse cx="-5" cy="14" rx="5" ry="2.6" fill="#8a5a4a"/>
 <path d="M-18,40 Q0,54 18,40" fill="#4a2a20"/><path d="M-9,47 Q6,84 11,47Z" fill="#f08c9a"/>
 <path d="M-36,-14 q10,-9 21,0" stroke="#2a1608" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M15,-14 q10,-9 21,0" stroke="#2a1608" stroke-width="5" fill="none" stroke-linecap="round"/>
 <path d="M-36,-30 q10,-7 20,-2" stroke="#c88a4a" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M36,-30 q-10,-7 -20,-2" stroke="#c88a4a" stroke-width="4" fill="none" stroke-linecap="round"/>
</g>
<g stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"><path d="M60,300 l-36,0"/><path d="M66,322 l-46,0"/><path d="M60,344 l-30,0"/></g>
</svg>'''
page('style1',art1,CSS%(500,84,'#fff','#ffd27a','#fff2e6','rgba(255,255,255,.14)','rgba(255,255,255,.6)','#fff','#fff')+'.chip.o{background:#ff9100;border-color:#ff9100}')

# 2 map pin, daytime topo
art2=f'''<svg class="art" width="1024" height="500" viewBox="0 0 1024 500"><defs><g id="face">{FACE}</g>
<clipPath id="pc"><circle cx="0" cy="0" r="118"/></clipPath></defs>
<rect width="1024" height="500" fill="#eef4f8"/>
<g fill="none" stroke="#a9c6a0" stroke-opacity=".55" stroke-width="2">
 <ellipse cx="160" cy="120" rx="220" ry="120"/><ellipse cx="160" cy="120" rx="160" ry="85"/><ellipse cx="160" cy="120" rx="100" ry="52"/><ellipse cx="160" cy="120" rx="45" ry="22"/>
 <ellipse cx="900" cy="430" rx="260" ry="120"/><ellipse cx="900" cy="430" rx="190" ry="80"/><ellipse cx="900" cy="430" rx="120" ry="45"/></g>
<path d="M0,380 C120,330 160,420 300,380 S520,300 620,350" fill="none" stroke="#9cc9e8" stroke-width="16" opacity=".7"/>
<path d="M-20,250 C80,260 120,180 230,200" fill="none" stroke="#ffd166" stroke-width="10"/>
<path d="M40,470 C110,420 150,360 260,330" fill="none" stroke="#1E6FD9" stroke-width="9" stroke-linecap="round" stroke-dasharray="2 16"/>
<g transform="translate(265,215)">
 <ellipse cx="0" cy="238" rx="54" ry="12" fill="#0a1230" opacity=".18"/>
 <path d="M0,232 C-40,175 -150,110 -150,0 A150,150 0 1 1 150,0 C150,110 40,175 0,232Z" fill="#1E6FD9"/>
 <circle cx="0" cy="0" r="122" fill="#fff"/>
 <g clip-path="url(#pc)"><circle r="122" fill="#dbeefd"/><g transform="translate(0,30) scale(1.18)"><use href="#face"/></g></g>
</g>
</svg>'''
page('style2',art2,CSS%(500,92,'#0a1230','#1E6FD9','#2a3555','#fff','#9fb8d8','#0a1230','#7a4300'))

# 3 navigator in the clouds
art3=f'''<svg class="art" width="1024" height="500" viewBox="0 0 1024 500"><defs><g id="face">{FACE}</g>
<linearGradient id="sk3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b7fd6"/><stop offset="1" stop-color="#8fd0ff"/></linearGradient></defs>
<rect width="1024" height="500" fill="url(#sk3)"/>
<g fill="#fff"><g opacity=".9"><circle cx="80" cy="460" r="70"/><circle cx="170" cy="470" r="80"/><circle cx="290" cy="465" r="75"/><circle cx="400" cy="480" r="70"/><circle cx="500" cy="490" r="60"/></g>
<g opacity=".7"><circle cx="930" cy="50" r="26"/><circle cx="965" cy="40" r="32"/><circle cx="1000" cy="52" r="24"/><circle cx="930" cy="430" r="40"/><circle cx="980" cy="420" r="50"/></g></g>
<path d="M-20,180 C120,105 300,72 450,90" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="14 12" opacity=".8"/>
<g transform="translate(250,240) scale(1.12)">
 <path d="M-40,70 C-80,60 -140,90 -170,70 C-150,100 -90,110 -40,92Z" fill="#e63946"/>
 <path d="M-30,62 C-60,58 -110,72 -150,52 C-120,90 -70,90 -30,82Z" fill="#c1121f"/>
 <use href="#face"/>
 <path d="M-46,62 Q0,90 46,62 L42,78 Q0,104 -42,78Z" fill="#e63946"/>
 <g transform="translate(0,-48)">
  <path d="M-66,6 Q0,-12 66,6" stroke="#5a3a22" stroke-width="9" fill="none"/>
  <circle cx="-26" cy="0" r="20" fill="#9ad8ff" stroke="#8a6a3a" stroke-width="7"/><circle cx="26" cy="0" r="20" fill="#9ad8ff" stroke="#8a6a3a" stroke-width="7"/>
  <rect x="-8" y="-4" width="16" height="7" rx="3" fill="#8a6a3a"/>
  <path d="M-34,-8 l10,-4" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M18,-8 l10,-4" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
 </g>
</g>
</svg>'''
page('style3',art3,CSS%(500,88,'#fff','#ffe066','#f0f8ff','rgba(10,18,48,.25)','rgba(255,255,255,.7)','#fff','#fff')+'.chip.o{background:#ff9100;border-color:#ff9100}')

import sys
D=sys.argv[1]
src=open(D+'/make.py').read()
ns={}; sys.argv=['x',D]; exec(src,ns)
FACE,CSS,page=ns['FACE'],ns['CSS'],ns['page']

# 4 campfire under the northern lights
art4=f'''<svg class="art" width="1024" height="500" viewBox="0 0 1024 500"><defs><g id="face">{FACE}</g>
<linearGradient id="n4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050b24"/><stop offset="1" stop-color="#16285a"/></linearGradient>
<linearGradient id="au" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3dffa8" stop-opacity="0"/><stop offset=".4" stop-color="#3dffa8" stop-opacity=".55"/><stop offset="1" stop-color="#7b6bff" stop-opacity="0"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#ffb347" stop-opacity=".55"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient></defs>
<rect width="1024" height="500" fill="url(#n4)"/>
<path d="M-20,140 C150,40 300,170 480,80 S820,40 1040,120 L1040,170 C820,100 650,150 480,140 S150,110 -20,200Z" fill="url(#au)"/>
<path d="M-20,90 C200,10 360,120 560,40 S880,20 1040,70 L1040,95 C880,50 700,90 560,80 S200,60 -20,130Z" fill="url(#au)" opacity=".6"/>
<g fill="#fff"><circle cx="70" cy="40" r="1.4"/><circle cx="330" cy="30" r="1.2"/><circle cx="440" cy="160" r="1.3"/><circle cx="200" cy="200" r="1"/><circle cx="640" cy="20" r="1.4"/><circle cx="980" cy="200" r="1.2"/><circle cx="880" cy="30" r="1.5"/></g>
<g fill="#081633">
 <path d="M0,500 L0,330 L20,330 L40,260 L60,330 L70,300 L95,230 L120,300 L130,330 L150,500Z"/>
 <path d="M380,500 L400,320 L425,250 L450,320 L470,500Z"/><path d="M440,500 L460,300 L490,220 L520,300 L540,500Z"/>
 <path d="M920,500 L940,330 L965,260 L990,330 L1010,500Z"/></g>
<rect y="420" width="1024" height="80" fill="#081633"/>
<circle cx="395" cy="405" r="120" fill="url(#glow)"/>
<g transform="translate(70,330)"><path d="M0,90 L80,-10 L160,90Z" fill="#ff7b3a"/><path d="M80,-10 L80,90 L58,90 L80,40 L102,90 L80,90Z" fill="#c2410c"/></g>
<g transform="translate(395,412)"><path d="M-30,10 L30,-6 M-30,-6 L30,10" stroke="#6b3a1f" stroke-width="9" stroke-linecap="round"/>
 <path d="M0,0 C-26,-20 -14,-50 0,-70 C4,-50 24,-40 18,-18 C24,-26 26,-12 20,0Z" fill="#ff8a1f"/>
 <path d="M0,0 C-12,-14 -6,-30 2,-42 C6,-28 14,-20 10,-6Z" fill="#ffd23f"/></g>
<g transform="translate(255,345) scale(.82)">
 <ellipse cx="0" cy="110" rx="70" ry="60" fill="#7d4526"/><ellipse cx="0" cy="118" rx="38" ry="46" fill="#f7f0e6"/>
 <use href="#face"/></g>
</svg>'''
page('style4',art4,CSS%(530,84,'#fff','#3dffa8','#e8f0ff','rgba(255,255,255,.1)','rgba(255,255,255,.5)','#fff','#fff')+'.chip.o{background:#ff7b3a;border-color:#ff7b3a}')

# 5 peeking over a phone with the app on it
art5=f'''<svg class="art" width="1024" height="500" viewBox="0 0 1024 500"><defs><g id="face">{FACE}</g>
<linearGradient id="g5" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0e7c8c"/><stop offset="1" stop-color="#0a1230"/></linearGradient>
<clipPath id="scr"><rect x="-118" y="-238" width="236" height="476" rx="26"/></clipPath></defs>
<rect width="1024" height="500" fill="url(#g5)"/>
<g fill="none" stroke="#fff" stroke-opacity=".06" stroke-width="2"><circle cx="250" cy="250" r="200"/><circle cx="250" cy="250" r="260"/><circle cx="250" cy="250" r="320"/></g>
<g transform="translate(225,262) rotate(-7) scale(.82)">
 <g transform="translate(205,-40) rotate(12) scale(1.05)"><use href="#face"/></g>
 <rect x="-130" y="-250" width="260" height="500" rx="36" fill="#0b0f1c"/>
 <g clip-path="url(#scr)">
  <rect x="-118" y="-238" width="236" height="476" fill="#f2efe6"/>
  <g stroke="#ffffff" stroke-width="9" fill="none"><path d="M-130,40 L140,-20"/><path d="M-60,-240 L-20,240"/><path d="M40,-240 L70,240"/></g>
  <path d="M-130,150 C-60,130 -30,60 -10,-10 S60,-90 140,-120" stroke="#f5c542" stroke-width="12" fill="none"/>
  <path d="M-30,240 L-20,120 C-15,60 -5,20 30,-30" stroke="#2F8CFF" stroke-width="12" fill="none" stroke-linecap="round"/>
  <rect x="-118" y="-238" width="236" height="92" fill="#1565C0"/>
  <path d="M-92,-160 L-92,-195 L-70,-195 L-70,-210 L-48,-188 L-70,-166 L-70,-181 L-80,-181 L-80,-160Z" fill="#fff"/>
  <text x="-30" y="-182" font-family="N" font-weight="800" font-size="30" fill="#fff">500 m</text>
  <text x="-30" y="-160" font-family="N" font-weight="600" font-size="14" fill="#dbe8ff">Turn right onto Hwy 37</text>
  <path d="M-30,140 l-14,26 l14,-7 l14,7Z" fill="#2FD0FF" stroke="#0a1230" stroke-width="2"/>
  <rect x="-118" y="190" width="236" height="48" fill="#111822"/>
  <text x="-104" y="221" font-family="N" font-weight="800" font-size="20" fill="#fff">62 km/h</text>
  <text x="10" y="221" font-family="N" font-weight="600" font-size="15" fill="#b8c4d6">Arrive 4:18</text>
 </g>
 <g transform="translate(132,40)"><ellipse cx="0" cy="0" rx="14" ry="22" fill="#f7f0e6"/><ellipse cx="0" cy="70" rx="14" ry="22" fill="#7d4526"/>
 <g stroke="#c9b9a6" stroke-width="2"><path d="M-6,-8 h10 M-6,4 h10"/></g><g stroke="#5a3018" stroke-width="2"><path d="M-6,64 h10 M-6,76 h10"/></g></g>
</g>
</svg>'''
page('style5',art5,CSS%(520,86,'#fff','#3fd6e8','#e8f6fa','rgba(255,255,255,.1)','rgba(255,255,255,.55)','#fff','#fff')+'.chip.o{background:#ff9100;border-color:#ff9100}')

# 6 highway route shield on a post, road into the mountains
art6=f'''<svg class="art" width="1024" height="500" viewBox="0 0 1024 500"><defs><g id="face">{FACE}</g>
<linearGradient id="s6" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc4f2"/><stop offset="1" stop-color="#d9f0ff"/></linearGradient>
<clipPath id="sh"><path d="M-110,-120 L110,-120 C110,-80 120,-60 124,-40 C130,40 70,110 0,132 C-70,110 -130,40 -124,-40 C-120,-60 -110,-80 -110,-120Z"/></clipPath></defs>
<rect width="1024" height="500" fill="url(#s6)"/>
<g transform="translate(0,95)"><path d="M0,330 L120,210 L190,260 L300,150 L420,260 L520,190 L640,280 L760,170 L880,250 L1024,190 L1024,500 L0,500Z" fill="#6f8fb8"/>
<path d="M300,150 L340,190 L320,185 L300,200 L280,186 L262,190Z M760,170 L795,205 L775,200 L760,212 L745,200 L728,205Z" fill="#fff"/></g>
<path d="M0,410 L160,370 L300,400 L470,360 L640,395 L800,365 L1024,390 L1024,500 L0,500Z" fill="#2f6b4f"/>
<path d="M380,500 L476,368 L494,368 L640,500Z" fill="#3a3f4a"/>
<path d="M485,372 L487,388 M489,404 L492,430 M495,450 L499,490" stroke="#ffd23f" stroke-width="5" stroke-linecap="round"/>
<rect x="238" y="250" width="14" height="250" fill="#8a8f99"/>
<g transform="translate(245,170)">
 <path d="M-118,-128 L118,-128 C118,-86 128,-64 132,-42 C138,44 74,118 0,140 C-74,118 -138,44 -132,-42 C-128,-64 -118,-86 -118,-128Z" fill="#fff"/>
 <path d="M-110,-120 L110,-120 C110,-80 120,-60 124,-40 C130,40 70,110 0,132 C-70,110 -130,40 -124,-40 C-120,-60 -110,-80 -110,-120Z" fill="#0b6b3a"/>
 <g clip-path="url(#sh)"><g transform="translate(0,18) scale(.95)"><use href="#face"/></g></g>
 <rect x="-104" y="-116" width="208" height="30" fill="#0b6b3a"/>
 <text x="0" y="-93" text-anchor="middle" font-family="N" font-weight="800" font-size="24" fill="#fff" letter-spacing="3">ORBIT</text>
</g>
</svg>'''
page('style6',art6,CSS%(520,60,'#0a1230','#0b6b3a','#1d2a44','#fff','#9fb8d8','#0a1230','#fff')+'.chip.o{background:#ff9100;border-color:#ff9100}')

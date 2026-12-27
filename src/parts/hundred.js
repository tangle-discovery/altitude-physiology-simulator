// Meanwhile, in the other beds: a hundred healthy people on the visitor's own trip, in one hut cut open at night.
// The blanket is the record: a pale thread is a breath, bare wool is a stop, the red is the oxygen in that sleeper's blood.
// Lamps say how many fall ill. No lamp may ever touch the red: it is drawn after all light (see the shader, "tone everything lit so far").
const LAYER = { mm: 3 }; // the blood is seen through a layer this thick: blood stays red (honest physics), but a thicker layer makes the fall in oxygen read as real darkening
const N = 100, SECS = 75, DT = .25, SN = SECS / DT, WIN = 40, TOP = 5500, MAXV = 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const dice = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- one instanced draw: a hundred bunks, each pixel worked out from that sleeper's own breath ----------
const VS = `#version 300 es
layout(location=0) in vec2 q; layout(location=1) in vec4 a; layout(location=2) in vec4 b; layout(location=3) in vec4 d;
uniform vec4 cam; uniform vec2 res, cell; uniform float rot, Hm; out vec2 p; flat out vec4 A, B, D;
void main(){ vec2 l=a.xy+q*cell; l*=cam.z; float c=cos(rot), s=sin(rot); l=vec2(l.x*c-l.y*s,l.x*s+l.y*c)+cam.xy;
 gl_Position=vec4(l/res*2.-1.,0,1); gl_Position.y*=-1.; p=vec2(q.x*2.1,(1.-q.y)*Hm); A=a;B=b;D=d; }`;
const FS = `#version 300 es
precision highp float; in vec2 p; flat in vec4 A,B,D; out vec4 o; uniform sampler2D tr, blood; uniform float T, Hm, thM;
// A: x,y,row,time offset  B: size, belly, knees, tone  D: lamp, sit, light, dim (below 0: chalked)
float h1(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float g(float x,float c,float w){x=(x-c)/w;return exp(-x*x);}
float cap(vec2 v,vec2 a,vec2 b){vec2 e=b-a;v-=a;return length(v-e*clamp(dot(v,e)/dot(e,e),0.,1.));}
float sm(float a,float b,float r){float h=clamp(.5+.5*(b-a)/r,0.,1.);return mix(b,a,h)-r*h*(1.-h);}
vec2 tap(float t){return texture(tr,vec2(t/${SECS}.,(A.z+.5)/100.)).xy;}
const float mt=.17;
float hh(float x,float xs,float br,float sit){ float s=B.x;
 float h=.15+.07*g(x,.64,.2)+br*g(x,.68,.2)*(1.-sit)+B.y*g(x,.93,.17)+.03*g(x,1.25,.2)+max(B.z,.21*sit)*g(x,mix(1.42,1.27,sit),.17)+.1*g(x,1.86*s,.075);
 return h*s*smoothstep(xs-.03,xs+.07,x)*(1.-smoothstep(1.93*s,2.02*s,x)); }
void main(){
 float px=fwidth(p.x), t=T+A.w, sit=D.y, lamp=D.x; vec2 now=tap(t); float br=.32*now.x/(1.+now.x);
 vec3 moon=vec3(.42,.50,.62), am=vec3(1.,.66,.30);
 vec2 L=vec2(1.62,Hm-.19); float dl=length((p-L)*vec2(.8,1.)), loc=lamp*(.95*exp(-dl*1.9)+.10); vec3 lit=moon*.98+am*(D.z*.7+loc*1.35);
 float glo=.62*.5+D.z*.6+loc*1.1;
 // back wall: boards
 float pl=floor(p.y/.145), gr=ns(vec2(p.x*3.+pl*9.+A.z*3.,p.y*60.))*.6+ns(vec2(p.x*22.+pl*5.,p.y*140.))*.4;
 vec3 c=vec3(.21,.145,.10)*(.7+.5*gr)*(.85+.3*h1(vec2(pl,A.z))); c*=.55+.45*smoothstep(0.,.02,abs(fract(p.y/.145)-.0)*.145); c*=lit*1.15; c*=mix(.55,1.,smoothstep(Hm,Hm-.35,p.y));
 float a1=sit*1.36, a2=sit*mix(1.88,2.40,thM), ht=sit*mix(2.0,2.36,thM); vec2 HP=vec2(mix(.92,.74,sit),mt+.12), ax=vec2(-cos(a2),sin(a2)), MI=HP+mix(.25,.19,thM*sit)*vec2(-cos(a1),sin(a1)), S=MI+mix(.23,.20,thM*sit)*ax, O=S+.205*vec2(-cos(ht),sin(ht))+vec2(0,.025*(1.-sit)), ax2=vec2(-cos(ht),sin(ht));
 // shadow of the body on the wall
 c*=1.-.35*exp(-max(0.,min(cap(p-vec2(-.05,.04),HP,MI),cap(p-vec2(-.05,.04),MI,O))-.1)*9.);
 // mattress and pillow
 float m=p.y-mt-.012*ns(vec2(p.x*7.,A.z)); vec3 mc=vec3(.60,.57,.50)*(.72+.2*ns(p*vec2(60.,90.)))*lit; mc*=.55+.45*smoothstep(.05,mt,p.y); c=mix(c,mc,smoothstep(px,-px,m));
 vec2 pp=(p-vec2(.22,mt+.055))/vec2(.215,.115); float pw=dot(pp*pp,pp*pp); c=mix(c,vec3(.80,.79,.74)*lit*(.72+.28*pp.y),smoothstep(1.+px*14.,1.-px*14.,pw));
 // body under the wool: vest, arm
 float nk=cap(p,S,O)-.052; c=mix(c,mix(vec3(.86,.72,.60),vec3(.34,.23,.17),B.w)*lit*.8,smoothstep(px,-px,nk)); float to=sm(cap(p,HP,MI)-.145*B.x,cap(p,MI,S)-(.132*B.x+br*.35),.06); vec3 vest=mix(vec3(.36,.37,.36),vec3(.52,.47,.38),fract(B.w*7.))*(.75+.35*smoothstep(-.14,0.,to-.0)*step(0.,p.y))*(.9+.2*sin(dot(p,vec2(-ax.y,ax.x))*160.)*smoothstep(.006,.002,px));
 c=mix(c,vest*lit,smoothstep(px,-px,to));
 // head
 vec2 r=p-O; float ca=cos(ht),sa=sin(ht); vec2 z=vec2(r.x*ca-r.y*sa,r.x*sa+r.y*ca)/B.x; // z: +y where the face looks, +x to the chin
 float hd=length(z/vec2(1.,.93))-.098; hd=sm(hd,length(z-vec2(.075,.052))-.036,.05); hd=sm(hd,length(z-vec2(-.015,.05))-.055,.03); hd=sm(hd,length((z-vec2(.033,.109))*vec2(.8,1.))-.0125,.022); hd=sm(hd,length(z-vec2(.063,.09))-.013,.012); 
 vec3 skin=mix(vec3(.86,.72,.60),vec3(.34,.23,.17),smoothstep(0.,1.,B.w)); float sh=.62+3.*max(0.,z.y+.03); vec3 fc=skin*(lit+.16)*clamp(sh,.66,1.15)*1.3;
 fc=mix(fc,fc*.45,smoothstep(.006,.002,abs(length(z-vec2(-.008,.092))-.022))*step(z.y,.083)*step(.055,z.y)*step(-.03,z.x)*step(z.x,.016)); // closed eye
 fc=mix(fc,fc*.72,smoothstep(.02,.012,length((z-vec2(.026,-.012))*vec2(1.,.8))));
 fc=mix(fc,texture(blood,vec2(now.y,.5)).rgb,smoothstep(.013,.008,length((z-vec2(.062,.098))*vec2(1.,.9)))); // lips carry blood too
 float hair=smoothstep(.0,.012,-(z.x-.004+.56*z.y)); vec3 hc=mix(vec3(.17,.12,.09),mix(vec3(.50,.38,.24),vec3(.75,.75,.74),step(.75,fract(B.w*13.))),step(.55,fract(B.w*5.)))*lit; fc=mix(fc,hc*(.8+.4*ns(z*vec2(90.,300.))),hair);
 float hb=hd-.012*hair; c=mix(c,fc,smoothstep(px,-px,hb));
 // arm to the forehead when sitting up
 if(sit>.05){ vec2 f=vec2(sin(ht),cos(ht)), el=vec2(1.17,mt+.33), ha=O+f*.10+ax2*.045; float ar=min(cap(p,S-vec2(0.,.03),el)-.05,cap(p,el,ha)-.036); c=mix(c,vest*lit*.86,smoothstep(px,-px,ar)*smoothstep(.3,.7,sit)); float hn=length(p-ha)-.043; c=mix(c,skin*lit,smoothstep(px,-px,hn)*smoothstep(.3,.7,sit)); }
 // lantern
 float cord=smoothstep(px,0.,abs(p.x-L.x)-.004)*step(L.y+.05,p.y); c=mix(c,vec3(.04),cord); vec2 q=p-L; float bx=max(abs(q.x)-.034,abs(q.y)-.052); vec3 gc=mix(vec3(.10,.10,.10),vec3(1.,.80,.45),clamp(lamp*1.3,0.,1.)); gc=mix(gc,vec3(1.,.95,.8),lamp*exp(-dot(q,q)*1500.));
 c=mix(c,vec3(.05,.045,.04),smoothstep(px,-px,bx-.012)); c=mix(c,gc,smoothstep(px,-px,bx)); c+=am*lamp*.5*exp(-dot(q,q)*26.);
 // tone everything lit so far; the blanket comes after, so no lamp and no dimming can touch its red
 c=pow(clamp(c*(1.-max(D.w,0.)*.5),0.,1.),vec3(.86)); float wool_=0.;
 // blanket: its red is oxygen, its pale threads are breaths, newest at the chest
 float xs=mix(.43,.70,sit), y=p.y-mt+.05, h=hh(p.x,xs,br,sit)+.05*step(xs,p.x)*step(p.x,2.02*B.x), hx=hh(p.x+.02,xs,br,sit)-hh(p.x-.02,xs,br,sit);
 if(p.x>xs-.04&&y<h+px*2.){ float x0=mix(.45,.74,sit), ago=(p.x-x0+.03*(y/h-.5))/(1.98*B.x-x0)*${WIN}.; vec2 w=tap(t-max(ago,0.)); vec3 wool=w.y<.004?vec3(.27,.28,.30):texture(blood,vec2(w.y,.5)).rgb; /* undyed until this sleeper is worked out */
  float thr=smoothstep(.10,.22,w.x)*(.45+.55*smoothstep(.12,.5,w.x)); float fine=smoothstep(.009,.003,px); 
  float wv=mix(1.,.80+.34*(.5+.5*sin(p.x*620.+3.14*floor(y*110.)))*(.6+.4*sin(y*690.)),fine); vec3 bc=mix(wool,vec3(.88,.82,.70)*.92,thr*.86)*wv*(.93+.14*ns(p*vec2(38.,12.)+A.z));
  float rr=clamp(y/max(h,.01),0.,1.); float sl=.86+.36*rr+hx*2.2-.16*smoothstep(.0,.25,1.-rr)*sin(p.x*9.+A.z)*.5; bc*=clamp(sl,.5,1.28);
  bc+=vec3(.05,.06,.075)*smoothstep(.86,1.,rr); wool_=smoothstep(px,-px,y-h); c=mix(c,bc,wool_); }
 // breath you can see in the cold: only while air is going out
 if(p.x<1.1+sit*.5){ vec2 M=O+vec2(sin(ht)*.12+cos(ht)*.06,cos(ht)*.12-sin(ht)*.06)*B.x; float f=0.; for(int i=0;i<7;i++){ float ag=.15+float(i)*.36; float fl=max(0.,tap(t-ag-.25).x-tap(t-ag+.25).x); vec2 e=p-M-vec2(.03+sin(ag*2.+A.z)*.02+sit*.08*ag,.03+.085*ag); f+=fl*exp(-dot(e,e)/(.0016+.0028*ag))*exp(-ag*.75);} c+=vec3(.80,.88,.96)*min(f*3.2,.7)*.8*(1.-wool_); }
 // frame
 float bd=p.y-.075; vec3 fr=pow(vec3(.40,.27,.175)*(.7+.5*ns(vec2(p.x*5.+A.z,p.y*90.)))*(lit*.9+.05)*(1.-max(D.w,0.)*.5),vec3(.86)); c=mix(c,fr*(.6+.5*smoothstep(.0,.07,p.y)),smoothstep(px,-px,bd)); float po=min(p.x,2.1-p.x)-.028; c=mix(c,fr*.8,smoothstep(px,-px,po));
 if(D.w<0.) c=mix(c,vec3(.93,.95,.96),-D.w*max(smoothstep(px,-px,po-.012),smoothstep(px,-px,min(p.y,Hm-p.y)-.035))); // a bunk whose lamp has just gone out is chalked round
 o=vec4(clamp(c,0.,1.),1.); }`;

// ---------- the mountain, painted once per width ----------
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
const ridge = (x, y) => { let s = 0, a = .55; for (let i = 0; i < 6; i++) { const n = 1 - Math.abs(vn(x, y) * 2 - 1); s += n * n * a; a *= .52; const t = x * 1.7 - y * 1.05 + 11.3; y = x * 1.05 + y * 1.7 + 4.7; x = t; } return s; };
const PPM = .3; // pixels of mountain per metre of height
function paintFace(W, H) {
  const hp = Math.ceil(TOP * PPM + H * 1.25), sc = W < 700 ? .62 : .42, w = Math.ceil(W * sc), h = Math.ceil(hp * sc), c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data, q = 1 / (sc * 260); let prev = new Float32Array(w), cur = new Float32Array(w);
  for (let j = h - 1; j >= 0; j--) {
    const m = (h - j) / sc / PPM - H * .55 / PPM, cen = w * .56, half = w * (.09 + .80 * clamp((TOP + 700 - m) / 4300, 0, 2));
    const edge = k => { let s = 0, a = .42, f = q * .9; for (let o = 0; o < 6; o++) { s += (vn(j * f + k, k) - .5) * a; a *= .56; f *= 2.1; } return 1 + s * 1.1; }, eL = edge(3.7), eR = edge(19.2);
    for (let i = 0; i < w; i++) cur[i] = ridge(i * q * 1.25 + j * q * .22, j * q * .62);
    for (let i = 0; i < w; i++) {
      const e = cur[i], o = (j * w + i) * 4, inn = i < cen ? i - cen + half * eL : cen + half * eR - i; if (inn < 0) continue;
      const dx = cur[Math.min(w - 1, i + 1)] - cur[Math.max(0, i - 1)], l = clamp(.42 + dx * 5.5 + (prev[i] - e) * 7, .04, 1), snow = clamp((m - 1500 + e * 1500 - Math.abs(dx) * 9000) / 900, 0, 1), k = (snow < .4 ? .6 + l * .7 : 1) * (m < 2100 + e * 500 ? .72 : 1);
      d[o] = mix(26, 205, snow * l) * k * .72; d[o + 1] = mix(31, 222, snow * l) * k * .74; d[o + 2] = mix(36, 242, snow * l) * k * .78; d[o + 3] = 255 * clamp(inn * .5, 0, 1);
    } [prev, cur] = [cur, prev];
  }
  x.putImageData(im, 0, 0);
  for (let i = 0, n = W < 700 ? 1500 : 3800; i < n; i++) { const u = i / n, m = 2350 * (1 - u * 1.02) - hash(i, 5) * 260, tx = hash(i, 1) * w, ty = h - (m + H * .55 / PPM) * PPM * sc, z = (.7 + u * .9 + hash(i, 2) * .6) * 11 * sc; x.fillStyle = ['#0c1418', '#101a1e', '#142025', '#1b2a30'][hash(i, 3) * 4 | 0]; x.beginPath(); x.moveTo(tx, ty - z * 2); x.lineTo(tx + z * .55, ty); x.lineTo(tx - z * .55, ty); x.fill(); }
  return { c, W, H, hp };
}

export function hundred(el, ctx) {
  const E = ctx.engine, still = ctx.still, rnd = dice(41), whole = x => ({ ...x, perHundred: Math.round(x.perHundred), lo: Math.round(x.lo), hi: Math.round(x.hi) });
  el.innerHTML = `
  <figure class="hundred"><div class="hundred-hut"><canvas class="hundred-c"></canvas><canvas class="hundred-c hundred-g" role="img"></canvas>
    <span class="hundred-tag" hidden></span><span class="hundred-tag" hidden></span>
    <button type="button" class="hundred-grip" role="slider" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="${TOP}" aria-label="Height of this night's bed. Arrow keys haul the hut."><svg viewBox="0 0 24 44" aria-hidden="true"><path d="M12 3 4 14h16zM12 41 4 30h16z" fill="currentColor"/><path d="M6 19h12M6 25h12" stroke="currentColor" stroke-width="2"/></svg></button></div>
    <figcaption>
      <div class="hundred-far"><p class="hundred-say" aria-live="polite"></p>
        <div class="hundred-acts"><button type="button" class="hundred-gap">Show the widest gap</button><button type="button" class="hundred-spare">Add one spare night</button></div>
        <div class="hundred-nights" role="group" aria-label="Which night of your trip"></div></div>
      <div class="hundred-near" hidden><div class="hundred-two"><div><p></p><canvas></canvas></div><div><p></p><canvas></canvas></div></div>
        <p class="hundred-both">Both healthy. Same trip, same night.</p><div class="hundred-acts"><button type="button" class="hundred-prev" aria-label="The sleeper before">&#8592;</button><button type="button" class="hundred-back">Back to all hundred</button><button type="button" class="hundred-next" aria-label="The next sleeper">&#8594;</button></div></div>
      <details class="hundred-more"><summary>What is real in this picture?</summary><div></div></details>
    </figcaption></figure>`;
  const $ = c => el.querySelector('.hundred-' + c), fig = $('hut'), wc = el.querySelector('.hundred-c'), cv = $('g'), g = wc.getContext('2d'), tags = el.querySelectorAll('.hundred-tag'), grip = $('grip'), two = el.querySelectorAll('.hundred-two>div');
  const say = t => put($('say'), t);

  // ---------- the visitor's trip, and the hundred on it ----------
  let trip = ctx.store.get().trip, k = 0, follow = false, ver = 0, ill = { perHundred: 0, lo: 0, hi: 0 }, freeze = null, mine = null, note = '';
  const people = E.crowd({ ...trip, nights: trip.nights.slice(0, 1) }, N, 7).map((p, i) => ({ who: p.who, i, v: -1, off: rnd() * SECS, look: [.92 + rnd() * .1, .02 + rnd() ** 3 * .16, rnd() > .7 ? .05 + rnd() * .13 : .01, rnd()], bed: i }));
  const inBed = people.map((_, i) => i), rank = []; people.map((_, i) => i).sort(() => rnd() - .5).forEach((p, r) => rank[p] = r);
  const upTo = () => ({ ...trip, nights: trip.nights.slice(0, k + 1) }), here = () => trip.nights[k];
  const row = new Uint8Array(SN * 2); let cost = 1, ptr = 0;
  function compute(p) {
    const t0 = performance.now(); if (p.trip !== trip) { p.trip = trip; p.nights = E.simulateTrip(trip, p.who).nights; } p.night = p.nights[k]; const b = p.br = E.breathe(p.night, SECS, { dt: DT, seed: p.i + 1 }); p.v = ver;
    if (gl) { for (let j = 0; j < SN; j++) { row[j * 2] = clamp(b.vol[j] / MAXV, 0, 1) * 255; row[j * 2 + 1] = Math.max(3, clamp((b.spo2[j] - 40) / 60, 0, 1) * 255); } gl.activeTexture(gl.TEXTURE0); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, p.i, SN, 1, gl.RG, gl.UNSIGNED_BYTE, row); }
    cost = mix(cost, performance.now() - t0, .2);
  }
  function work(ms) { const t0 = performance.now(); for (let n = 0; n < N; n++) { const p = people[ptr]; ptr = (ptr + 1) % N; if (p.v !== ver) { compute(p); if (performance.now() - t0 + cost > ms) return; } } }
  let ready = null; const all = f => { if (people.every(p => p.v === ver)) f(); else { ready = f; ptr = 0; } }; // things that need all hundred wait for them, a few each frame
  const fresh = i => { if (people[i].v !== ver) compute(people[i]); return people[i].night; };

  // ---------- WebGL ----------
  let gl = null, U = {}, bufS, bufD; const stat = new Float32Array(N * 8), dyn = new Float32Array(N * 4);
  try {
    gl = cv.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true }); if (!gl) throw Error('no WebGL2');
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x; }, prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog); for (const n of ['cam', 'res', 'cell', 'rot', 'Hm', 'T', 'thM', 'tr', 'blood']) U[n] = gl.getUniformLocation(prog, n);
    const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    bufS = gl.createBuffer(); bufD = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bufS); for (const [l, o] of [[1, 0], [2, 16]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(l, 1); }
    gl.bindBuffer(gl.ARRAY_BUFFER, bufD); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(3, 1); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const tex = (unit, f, w, h, fmt, data, wrap) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, f, w, h, 0, fmt, gl.UNSIGNED_BYTE, data); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); };
    const lut = new Uint8Array(1024); for (let i = 0; i < 256; i++) lut.set([...E.bloodColour(40 + 60 * i / 255, LAYER), 255], i * 4);
    tex(1, gl.RGBA, 256, 1, gl.RGBA, lut, gl.CLAMP_TO_EDGE); tex(0, gl.RG8, SN, N, gl.RG, new Uint8Array(SN * N * 2), gl.REPEAT); gl.uniform1i(U.tr, 0); gl.uniform1i(U.blood, 1);
  } catch (e) { console.warn('hundred: plain drawing,', e.message); gl = null; }

  // ---------- where things stand ----------
  let W = 0, H = 0, dpr = 1, cols = 5, rows = 20, cw = 60, ch = 26, Hm = .87, hut = { x: 0, y: 0, w: 1, h: 1, roof: 30 }, face = null, sky = null;
  const place = () => { people.forEach((p, i) => { p.x = (p.bed % cols - cols / 2) * cw; p.y = ((p.bed / cols | 0) - rows / 2) * ch; stat.set([p.x, p.y, i, p.off, ...p.look], i * 8); }); if (gl) { gl.bindBuffer(gl.ARRAY_BUFFER, bufS); gl.bufferData(gl.ARRAY_BUFFER, stat, gl.STATIC_DRAW); } };
  const sizes = () => { for (const c of [cv, wc]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); } };
  function layout() {
    W = fig.clientWidth; H = fig.clientHeight; if (!W || !H) return; dpr = Math.min(devicePixelRatio || 1, W < 700 ? 2.5 : 1.75); sizes(); sky = null;
    const small = W < 700, roof = small ? 36 : 90, right = small ? 60 : 110, aw = Math.min(W - (small ? 32 : 24) - right, 1000), ah = H - roof - (small ? 46 : 74); let best = null;
    for (const c of [4, 5, 10, 20]) { const r = N / c, w = Math.min(aw / c, ah / r * 2.42), h = Math.min(ah / r, w * .62), s = w * Math.min(h / w, .5); if (!best || s > best.s) best = { c, r, w, h, s }; }
    cols = best.c; rows = best.r; cw = best.w; ch = best.h; Hm = 2.1 * ch / cw; hut = { w: cols * cw, h: rows * ch, roof }; hut.x = small ? 18 + aw / 2 : W / 2; hut.y = roof + (small ? 28 : 40) + hut.h / 2;
    grip.style.left = hut.x + hut.w / 2 + (small ? 34 : 64) + 'px'; if (!face || face.W !== W || Math.abs(face.H - H) > 120) face = paintFace(W, H); place();
  }

  // ---------- the haul: a heavy box on a rope ----------
  let alt = trip.home, goal = alt, vel = 0, bob = 0, bobV = 0, sway = 0, swayV = 0, held = null, landed = true, T = 0, last = 0, frames = 0, ms = 16;
  const stars = Array.from({ length: 150 }, () => [rnd(), rnd(), rnd() ** 4 * 1.3 + .4]), flakes = Array.from({ length: 90 }, () => [rnd(), rnd(), .4 + rnd() * .9, rnd() * 6]), puffs = [];
  let cam = { x: 0, y: 0, z: 1 }, sel = -1, mate = -1, zoom = 1, since = 0, nx = 0, ny = 0, Zc = 4, opening = still ? 0 : 1;
  function world(dt) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); if (!sky) { sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#0a101c'); sky.addColorStop(1, '#22303f'); } g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#dfe8f2'; for (const [x, y, r] of stars) g.fillRect(x * W, (y * H * 1.2 + alt * .012) % H, r, r);
    if (zoom < .97) {
      const z = 1 + zoom * .25; g.save(); g.translate(W / 2, H / 2); g.scale(z, z); g.translate(-W / 2, -H / 2); g.drawImage(face.c, 0, H + alt * PPM + (hut.y - H / 2) - face.hp, W, face.hp);
      g.font = '13px Sign,sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'right'; for (let m = 0; m <= 9000; m += 100) { const y = hut.y + hut.h / 2 - (m - alt) * PPM; if (y < 20 || y > H - 12) continue; const big = m % 500 === 0; g.fillStyle = big ? '#eef2f4' : '#eef2f466'; g.fillRect(W - (big ? 13 : 7), y - .5, big ? 13 : 7, big ? 2 : 1); if (big && Math.abs(y - grip.offsetTop) > 40) g.fillText(ctx.height(m).replace(/ \w+$/, W < 700 ? '' : '$&'), W - 17, y); } g.textAlign = 'left'; g.restore();
      const w = hut.w / 2 + 7, h = hut.h / 2, r = hut.roof, ap = -h - r; g.save(); g.translate(cam.x, cam.y); g.rotate(sway * (1 - zoom)); g.scale(cam.z, cam.z);
      g.strokeStyle = '#c9b893'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(0, ap + 2); g.lineTo(0, ap - 900); g.stroke(); g.fillStyle = '#0007'; g.beginPath(); g.ellipse(0, h + 12, w * 1.05, 9, 0, 0, 7); g.fill();
      g.fillStyle = '#2b1e14'; g.beginPath(); g.moveTo(-w, h + 7); g.lineTo(-w, -h); g.lineTo(0, ap + 2); g.lineTo(w, -h); g.lineTo(w, h + 7); g.fill();
      g.fillStyle = '#3f2c1d'; for (let i = -24; i < 25; i++) { const X = i * w / 25, t = -h - (r - 4) * (1 - Math.abs(X) / w); g.fillRect(X, t, i % 3 ? .7 : 1.3, -h - t); }
      const f = r * .46, tx = ctx.height(alt); g.font = `${f}px Plate,Georgia,serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const tw = g.measureText(tx).width + f; g.fillStyle = '#d9cdb8'; g.fillRect(-tw / 2, -h - f * 1.42, tw, f * 1.24); g.fillStyle = '#1b150e'; g.fillText(tx, 0, -h - f * .47); g.textAlign = 'left';
      g.fillStyle = '#3c2a1c'; g.fillRect(-w - 3, h, w * 2 + 6, 8); g.fillStyle = '#5a4230'; g.fillRect(-w - 3, h, w * 2 + 6, 2); g.fillStyle = '#4b3524'; g.beginPath(); g.moveTo(-w - 14, -h + 5); g.lineTo(0, ap); g.lineTo(w + 14, -h + 5); g.lineTo(w + 14, -h - 1); g.lineTo(0, ap - 7); g.lineTo(-w - 14, -h - 1); g.fill();
      const sn = 2 + clamp((alt - 1200) / 2600, 0, 1) * (W < 700 ? 8 : 13); g.fillStyle = '#dbe4ec'; g.beginPath(); g.moveTo(-w - 15, -h - 1); g.quadraticCurveTo(-w * .5, (-h + ap) / 2 - 7 - sn * 1.2, 0, ap - 7 - sn); g.quadraticCurveTo(w * .5, (-h + ap) / 2 - 7 - sn * 1.2, w + 15, -h - 1); g.lineTo(0, ap - 6); g.fill(); g.restore();
    }
    if (!still) { const a = clamp((alt - 900) / 3500, .1, 1) * (1 - zoom); g.fillStyle = '#eef3f7'; for (const f of flakes) { f[1] += dt * (.05 * f[2] + vel * .00022 * f[2]); f[0] += dt * (.012 * Math.sin(T * .5 + f[3]) + .03 * a * f[2]); f[0] -= Math.floor(f[0]); f[1] -= Math.floor(f[1]); g.globalAlpha = a * .8 * Math.min(1, f[2]); g.fillRect(f[0] * W, f[1] * H, f[2] * 2, f[2] * 2); }
      for (let i = puffs.length; i--;) { const p = puffs[i]; p.a += dt; if (p.a > 1) { puffs.splice(i, 1); continue; } g.globalAlpha = (1 - p.a) * .5; g.beginPath(); g.arc(p.x += p.vx * dt, p.y += (p.vy += 60 * dt) * dt, 3 + p.a * 13, 0, 7); g.fill(); } g.globalAlpha = 1; }
    // the picture sinks into the page above and below it
    for (const [y0, y1] of [[0, 26], [H, H - 34]]) { const f = g.createLinearGradient(0, y0, 0, y1); f.addColorStop(0, '#0a101c'); f.addColorStop(1, '#0a101c00'); g.fillStyle = f; g.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); }
  }
  // Without WebGL2: the same bunks, blankets, threads and lamps in plain strokes.
  function plain() { g.save(); g.translate(cam.x, cam.y); g.rotate(sway * (1 - zoom)); g.scale(cam.z, cam.z); for (const p of people) { const x = p.x, y = p.y, on = lit[p.i].l > .4; g.fillStyle = on ? '#4a3420' : '#1c140e'; g.fillRect(x + 1, y + 1, cw - 2, ch - 2); if (on) { g.fillStyle = '#f2b25c'; g.fillRect(x + cw * .8, y + ch * .15, cw * .05, ch * .2); } g.fillStyle = '#b98e6e'; g.beginPath(); g.arc(x + cw * .14, y + ch * .66, ch * .13, 0, 7); g.fill(); if (!p.br) continue; const n = 26; for (let j = 0; j < n; j++) { const s = at(p, -j / n * WIN); g.fillStyle = p.br.vol[s] > .3 ? '#d9cdb8' : `rgb(${E.bloodColour(p.br.spo2[s], LAYER)})`; g.fillRect(x + cw * (.22 + .7 * j / n), y + ch * .52 - (j < 6 ? p.br.vol[at(p, 0)] * ch * .16 : 0), cw * .7 / n + .3, ch * .4); } } g.restore(); }
  const at = (p, back) => ((Math.floor((T + p.off + back) / DT) % SN) + SN) % SN;
  const quiet = p => { let n = 0; if (p.br) while (n < 160 && p.br.vol[((at(p, 0) - n) % SN + SN) % SN] < .07) n++; return n * DT; }; // seconds since the chest last moved

  // ---------- lamps ----------
  const lit = people.map(() => ({ l: 0, s: 0, d: 0, c: 0 })); let burn = 0, slow = false, dawn = 0;
  function lamps(dt) {
    const m = (slow && !still ? .9 : 60) * dt, was = slow; burn += clamp(ill.perHundred - burn, -m, m); if (Math.abs(ill.perHundred - burn) < .01) slow = false; const ease = r => still ? 1 : 1 - Math.exp(-dt * r);
    for (let i = 0; i < N; i++) { const q = lit[i], R = rank[i], on = R < burn - .01 ? 1 : 0; if (was && !on && q.on) q.c = 1; q.on = on; q.c = on ? 0 : note ? q.c : Math.max(0, q.c - dt); q.l += ((on ? 1 : R < ill.hi ? .13 : 0) - q.l) * ease(4); q.s += ((i === sel || i === mate ? 0 : on) - q.s) * ease(2.2); q.d += ((sel < 0 || i === sel || i === mate ? 0 : 1) - q.d) * ease(7); }
    for (let i = 0; i < N; i++) { const b = people[i].bed, cx = b % cols, cy = b / cols | 0; let s = 0; for (let y = Math.max(0, cy - 2); y <= Math.min(rows - 1, cy + 2); y++) for (let x = Math.max(0, cx - 1); x <= Math.min(cols - 1, cx + 1); x++) if (x !== cx || y !== cy) s += lit[inBed[y * cols + x]].l ** 1.5 * .13 / ((x - cx) ** 2 * 2.4 + (y - cy) ** 2);
      const q = lit[i], fl = still ? 1 : 1 + .035 * Math.sin(T * 9 + i * 7) * Math.sin(T * 3.1 + i); dyn.set([q.l * fl, q.s * q.s * (3 - 2 * q.s), Math.min(.5, s) + dawn * .9, q.c > 0 && sel < 0 ? -Math.min(1, q.c * 3) : q.d], i * 4); }
  }

  // ---------- frame ----------
  let seen = false, running = false, show = [], showT = 0;
  function frame(ts) {
    if (!seen) { running = false; last = 0; return; } const real = last ? Math.min(1, (ts - last) / 1000) : .016, dt = Math.min(.1, real); last = ts; T += dt; since += real; frames++; dawn = Math.max(0, dawn - dt * .55);
    if (show.length && (showT += real * 1000) >= show[0][0]) { showT = 0; show.shift()[1](); }
    if (opening && sel < 0 && since > 3.6) { opening = 0; since = 0; words(); }
    if (still) { alt = goal; vel = 0; } else for (let n = Math.ceil(dt / .012), h = dt / n; n--;) { const w = held ? 13 : 3.6; vel += ((goal - alt) * w * w - vel * 2 * w) * h; alt += vel * h; if (Math.abs(goal - alt) < 1 && Math.abs(vel) < 4) { alt = goal; vel = 0; } bobV += (-bob * 190 - bobV * 13) * h; bob += bobV * h; swayV += (-sway * 26 - swayV * 2.1 + clamp(vel, -3000, 3000) * .000085 * Math.sin(T * 5.2)) * h; sway += swayV * h; }
    if (!landed && !held && Math.abs(goal - alt) < 12) { landed = true; bobV += 46; if (!still) for (let i = 0; i < 24; i++) puffs.push({ x: hut.x + (rnd() - .5) * hut.w * 1.1, y: hut.y + hut.h / 2 + 8, vx: (rnd() - .5) * 90, vy: -30 - rnd() * 40, a: rnd() * .3 }); }
    if (ready || cost < 9 || frames % 3 === 0) work(ready ? 14 : 5); if (ready && people.every(p => p.v === ver)) { const f = ready; ready = null; f(); }
    // the camera: dive to the face and chest, then settle so that both beds stand side by side
    const close = sel >= 0 || opening, want = close ? 1 : 0, full = Math.min(W < 700 ? W * .97 : W * .6, (H * .47) / Hm * 2.1) / cw, dive = close && (sel < 0 || (!still && since < 2.1)), e = t => still ? 1 : 1 - Math.exp(-dt * t); zoom += (want - zoom) * e(close ? 5 : 2.4); if (zoom < .0005) zoom = 0;
    if (close) { const p = people[sel >= 0 ? sel : first], q = sel >= 0 ? people[mate] : p, tx = p.x + cw * (dive ? .31 : .5), ty = dive ? p.y + ch * .56 : (p.y + q.y + ch) / 2, r = zoom < .04 ? 1 : e(3.4); nx = mix(nx, tx, r); ny = mix(ny, ty, r); Zc = mix(Zc, dive ? full * (W < 700 ? 1.75 : 1.25) : full, r); }
    const z = Math.exp(Math.log(Zc) * zoom), f = zoom ? (z - 1) / (Zc - 1) * Zc / z : 0, pull = clamp((goal - alt) * .05, -16, 16), hy = hut.y - pull + bob; cam = { z, x: hut.x + (W / 2 - hut.x) * f - nx * z * f, y: hy * (1 - f) + H / 2 * f - ny * z * f };
    grip.style.top = hut.y - pull * 2.4 + 'px'; { const v = zoom < .15 ? 'visible' : 'hidden'; if (grip.style.visibility !== v) grip.style.visibility = v; }
    lamps(dt); world(dt);
    if (gl) { gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.bindBuffer(gl.ARRAY_BUFFER, bufD); gl.bufferData(gl.ARRAY_BUFFER, dyn, gl.DYNAMIC_DRAW); gl.uniform4f(U.cam, cam.x, cam.y, z, 0); gl.uniform2f(U.res, W, H); gl.uniform2f(U.cell, cw, ch); gl.uniform1f(U.rot, sway * (1 - zoom)); gl.uniform1f(U.Hm, Hm); gl.uniform1f(U.T, T); gl.uniform1f(U.thM, clamp((1.02 - Hm) / .16, 0, 1)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N); } else plain();
    tags.forEach((t, j) => { const i = sel >= 0 ? (j ? mate : sel) : opening && !j ? first : -1, on = i >= 0 && zoom > .8; t.hidden = !on; if (!on) return; const p = people[i], s = quiet(p), txt = s >= 3 ? `no breath for ${Math.floor(s)} s` : 'breathing'; if (t.textContent !== txt) t.textContent = txt; t.classList.toggle('hundred-none', s >= 3); t.style.left = clamp(cam.x + (p.x + cw * .36) * z, 8, W - 150) + 'px'; t.style.top = cam.y + (p.y + ch * (lit[i].s > .5 ? .06 : .1)) * z + 'px'; if (lit[i].s > .5) t.style.left = cam.x + (p.x + cw * .04) * z + 'px'; if (sel >= 0) line(two[j].lastElementChild, p); });
    ms = mix(ms, Math.min(100, real * 1000), .05); if (frames > 90 && ms > 27 && dpr > 1.2) { dpr = Math.max(1.2, dpr * .8); frames = 0; ms = 16; sizes(); }
    requestAnimationFrame(frame);
  }
  function line(c, p) { // the same forty seconds as the blanket, newest on the right
    const w = c.clientWidth, h = c.clientHeight; if (!w || !p.br) return; if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); } const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
    for (let i = 0; i < w; i += 2) { x.fillStyle = `rgb(${E.bloodColour(p.br.spo2[at(p, (i - w) / w * WIN)], LAYER)})`; x.fillRect(i, h - 6, 2.5, 6); }
    x.strokeStyle = '#eef2f4'; x.lineWidth = 2; x.lineJoin = 'round'; x.beginPath(); for (let i = 0; i <= w; i++) { const s = ((T + p.off + (i - w) / w * WIN) / DT % SN + SN) % SN, j = s | 0; x.lineTo(i, h - 9 - Math.min(1, mix(p.br.vol[j], p.br.vol[(j + 1) % SN], s - j) / 1.5) * (h - 12)); } x.stroke();
  }

  // ---------- words, few of them ----------
  const spread = f => { const a = people.map(p => p.night && f(p.night)).filter(x => x != null).sort((x, y) => x - y); return [a[a.length * .05 | 0], a[a.length * .95 | 0]]; };
  function words() {
    if (opening) return say('One of a hundred. Each pale thread in the blanket is a breath. Bare wool is no breath.'); const h = ctx.height(alt), n = ill.perHundred;
    cv.setAttribute('aria-label', `A mountain hut cut open at night, a hundred healthy people in their bunks at ${ctx.height(here().alt)}. ${n} have a lamp lit and sit with head in hand. The rest lie asleep, many with gaps between their breaths.`);
    grip.setAttribute('aria-valuenow', Math.round(here().alt)); grip.setAttribute('aria-valuetext', `${ctx.height(here().alt)}. About ${n} in 100 feel ill, could be ${ill.lo} to ${ill.hi}.`);
    say(note || (n < 1 ? 'No lamps. At this height hardly anybody falls ill. <b>Tap a sleeper.</b>' : `${here().name ? ctx.esc(here().name) + '. ' : ''}${n} ${n === 1 ? 'lamp' : 'lamps'}: about ${n} of these hundred fall ill by this night, could be ${ill.lo} to ${ill.hi}. We cannot say which. <b>Tap a sleeper.</b>`));
    $('spare').textContent = mine && mine.trip === trip ? 'Take the spare night away' : 'Add one spare night';
    put($('nights'), `<span>Night</span>` + trip.nights.map((t, i) => `<button type="button" data-i="${i}" aria-pressed="${i === k}" aria-label="Night ${i + 1}, ${ctx.esc(t.name || '')} ${ctx.height(t.alt)}">${i + 1}</button>`).join(''));
  }
  function more() { const o = spread(n => n.spo2Mean), s = spread(n => n.stopsPerHour), r = Math.round;
    $('more').querySelector('div').innerHTML = `<p><b>The bodies are computed.</b> Each is a healthy adult drawn from the measured spread between people, on your nights. Asleep tonight, nine in ten of them hold between ${r(o[0])}% and ${r(o[1])}% oxygen, and stop breathing between ${r(s[0])} and ${r(s[1])} times an hour.</p><p><b>The number of lamps is published.</b> It is fitted to counts of people who fell ill on real trips. ${ctx.esc(ill.why || '')} Dim lamps show how far the number could reach.</p><p><b>Who gets a lamp is drawn by lot.</b> Sleeping badly and falling ill are two different things. Beds mean nothing either: we swap them to put two people side by side, and we show whoever you look at asleep, lamp or no lamp.</p><p><b>Colour.</b> The red is blood at that oxygen level, seen through a layer ${LAYER.mm} mm thick, and never the lamplight. Chests are drawn rising further than real ones do, so that you can see them.</p>${ill.basis?.length ? `<details><summary>The ${ill.basis.length} studies behind the lamps</summary><p class="src">${ctx.cites(ill.basis)}</p></details>` : ''}`; }
  $('more').addEventListener('toggle', e => { if (e.target === $('more') && $('more').open) all(more); });

  // ---------- close to one sleeper ----------
  function near(i, m) {
    const S = j => fresh(j).stopsPerHour; opening = 0; note = '';
    if (m == null) { // who sleeps where means nothing, so the calmest unlit sleeper within reach gets the next bed; if you picked the calm one, the restless one does
      const b = people[i].bed, cx = b % cols, cy = b / cols | 0, by = []; for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) if ((x !== cx || y !== cy) && x >= 0 && y >= 0 && x < cols && y < rows) by.push(inBed[y * cols + x]);
      by.sort((x, y) => S(x) - S(y) || people[y].night.spo2Mean - people[x].night.spo2Mean); const well = by.filter(j => rank[j] >= ill.perHundred), calm = well[0] ?? by[0]; m = S(calm) < S(i) ? calm : by[by.length - 1]; beside(i, m); }
    sel = i; mate = m; since = 0;
    const up = people[i].bed < people[m].bed, T1 = (j, name) => { const n = Math.round(S(j)); return `${name}: <b>${Math.round(fresh(j).spo2Mean)}% oxygen, ${n < 1 ? 'no stops' : n === 1 ? '1 stop an hour' : n + ' stops an hour'}</b>`; };
    put(two[0].firstElementChild, T1(i, `Bed ${people[i].bed + 1}`)); put(two[1].firstElementChild, T1(m, up ? 'The bed below' : 'The bed above')); two[0].style.order = up ? 0 : 1; two[1].style.order = up ? 1 : 0;
    $('far').hidden = true; $('near').hidden = false;
  }
  function beside(i, j) { const b = people[i].bed, t = b + cols < N ? b + cols : b - cols, o = inBed[t], from = people[j].bed; if (Math.abs(from - b) === cols) return; people[o].bed = from; inBed[from] = o; people[j].bed = t; inBed[t] = j; place(); }
  const put = (n, h) => { if (n.dataset.h !== h) { n.dataset.h = h; n.innerHTML = h; } };
  const look = () => { const a = [...el.querySelectorAll('.hundred-acts')].find(x => x.offsetParent), r = el.getBoundingClientRect(); if (r.top < 40 || a.getBoundingClientRect().bottom > innerHeight - 6) el.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' }); };
  function far(focus) { const was = sel; sel = mate = -1; since = 0; $('far').hidden = false; $('near').hidden = true; words(); if (focus && was >= 0) $('gap').focus({ preventScroll: true }); }
  function gap() { // the two of the hundred who differ most, given beds next to each other: who sleeps where is arbitrary
    stop(); const by = people.map((_, i) => i).sort((a, b) => people[a].night.stopsPerHour - people[b].night.stopsPerHour || people[a].night.spo2Mean - people[b].night.spo2Mean), lo = by[0], hi = by[N - 1]; beside(hi, lo); near(hi, lo); look(); $('back').focus({ preventScroll: true });
  }
  const step = d => near(inBed[(people[sel].bed + d + N) % N]);
  $('gap').onclick = () => { $('gap').textContent = 'Looking through all hundred'; all(() => { $('gap').textContent = 'Show the widest gap'; gap(); }); }; $('back').onclick = () => far(true); $('prev').onclick = () => step(-1); $('next').onclick = () => step(1); el.addEventListener('keydown', e => { if (e.key === 'Escape' && sel >= 0) far(true); });

  // ---------- touch ----------
  const pick = (X, Y) => { const a = -sway * (1 - zoom), x = (X - cam.x) / cam.z, y = (Y - cam.y) / cam.z, i = Math.floor((x * Math.cos(a) - y * Math.sin(a)) / cw + cols / 2), j = Math.floor((x * Math.sin(a) + y * Math.cos(a)) / ch + rows / 2); return i < 0 || j < 0 || i >= cols || j >= rows ? -1 : inBed[j * cols + i]; };
  let mouse = null; cv.addEventListener('click', e => { if (mouse?.moved) { mouse = null; return; } const r = cv.getBoundingClientRect(), p = pick(e.clientX - r.left, e.clientY - r.top); stop(); if (p >= 0 && p !== sel) { near(p); look(); } else if (sel >= 0) far(); });
  const start = e => { stop(); held = { y: e.clientY, a: alt, a0: here().alt }; swayV += .06; note = ''; e.target.setPointerCapture(e.pointerId); }, move = e => { if (held) setBed(held.a + (held.y - e.clientY) * 6.5); }, end = () => { if (!held) return; held = null; landed = false; setBed(Math.round(goal / 10) * 10); };
  grip.addEventListener('pointerdown', start); grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
  cv.addEventListener('pointerdown', e => { mouse = e.pointerType === 'mouse' && sel < 0 && !opening ? { y: e.clientY, id: e.pointerId } : null; }); cv.addEventListener('pointermove', e => { if (!mouse || !e.buttons) return; if (!mouse.moved && Math.abs(e.clientY - mouse.y) > 6) { mouse.moved = true; start(e); } move(e); }); cv.addEventListener('pointerup', end);
  grip.addEventListener('keydown', e => { const d = { ArrowUp: 100, ArrowRight: 100, ArrowDown: -100, ArrowLeft: -100, PageUp: 500, PageDown: -500 }[e.key]; if (!d) return; e.preventDefault(); stop(); note = ''; landed = false; setBed(Math.round((here().alt + d) / 100) * 100); });
  function setBed(a) { goal = clamp(a, 0, TOP); const r = Math.round(goal / 10) * 10; if (r === here().alt) return; const n = { ...here(), alt: r }; if (Math.abs(r - (held ? held.a0 : here().alt)) > 60) n.name = ''; if (n.day && n.day < r) delete n.day; mine = null; ctx.store.set({ trip: { ...trip, nights: trip.nights.map((x, i) => i === k ? n : x) }, night: k }, { by: 'hundred' }); }
  $('nights').onclick = e => { const b = e.target.closest('button'); if (!b) return; stop(); note = ''; follow = true; const i = +b.dataset.i; ctx.store.set({ night: i }, { by: 'hundred' }); if (i === ctx.store.get().night && i !== k) { k = i; changed(); } setTimeout(() => $('nights').querySelector(`[data-i="${i}"]`)?.focus({ preventScroll: true }), 60); };

  // ---------- one spare night: down for a night, back to the same bed, and lamps go out ----------
  const stop = () => { show = []; if (freeze) { freeze = null; changed(); } };
  $('spare').onclick = () => {
    stop(); if (mine && mine.trip === trip) { const b = mine.before; mine = null; note = ''; ctx.store.set({ trip: b, night: b.nights.length - 1 }, { by: 'hundred' }); return; }
    const was = whole(E.illness(trip)), s = E.spareNight(trip, { simulate: null })[0]; if (!s) return; const q = still, name = s.name && !s.onTheWay ? `${s.name}, ` : '', before = trip, nights = [...trip.nights.slice(0, s.insertAt), { alt: s.alt, name: s.onTheWay ? 'A bed on the way' : s.name || '' }, ...trip.nights.slice(s.insertAt)], next = { ...trip, nights }, where = `${ctx.esc(name)}${ctx.height(s.alt)}`;
    freeze = was; mine = { trip: next, before }; note = `${was.perHundred} lamps by the last night. Now one more night at ${where}.`; follow = true;
    show = [[0, () => ctx.store.set({ trip: next, night: s.insertAt }, { by: 'hundred' })], [q ? 60 : 3000, () => { dawn = 1; bobV += 40; }], [q ? 60 : 900, () => { note = 'And back up to the last bed.'; ctx.store.set({ night: nights.length - 1 }, { by: 'hundred' }); }], [q ? 60 : 2800, () => { freeze = null; ill = whole(E.illness(trip)); slow = true; const n = was.perHundred - ill.perHundred; note = n > 0 ? `One more night at ${where}: ${n} fewer ${n === 1 ? 'lamp' : 'lamps'}, those beds chalked white${s.gainLo != null ? `. It could be ${Math.round(s.gainLo)} to ${Math.round(s.gainHi)} fewer` : ''}.` : 'On this trip one spare night changes almost nothing.'; words(); }]]; showT = 0; words(); look();
  };

  // ---------- follow the store ----------
  function changed() { ver++; ill = freeze || whole(E.illness(upTo())); if (!held) { if (goal !== here().alt) landed = false; goal = here().alt; } if (sel >= 0) { fresh(sel); { const a = sel, b = mate; near(a, b); } since = 9; } words(); if ($('more').open && !held) all(more); }
  let first = 0;
  ctx.store.on((s, why) => {
    if (!(why.first || why.trip || why.night || why.feet)) return; trip = s.trip; if (why.night || why.by === 'hundred') follow = true; if (why.trip && why.by !== 'hundred') { show = []; freeze = null; note = ''; }
    // until the visitor picks a night, show the highest bed of the trip: that is where people differ
    k = follow || s.night > 0 ? s.night : trip.nights.reduce((b, n, i) => n.alt >= trip.nights[b].alt ? i : b, 0); k = clamp(k, 0, trip.nights.length - 1); changed();
  });
  layout(); alt = goal; // open on one body: the calm, plain kind of sleeper who still stops breathing
  first = people.map((_, i) => i).filter(i => rank[i] >= 60 && people[i].bed % cols < cols - 1).slice(0, 6).sort((a, b) => fresh(b).stopsPerHour - fresh(a).stopsPerHour)[0]; zoom = opening; words();
  new ResizeObserver(() => { const w = W, h = H; if (fig.clientWidth !== w || Math.abs(fig.clientHeight - h) > 1) layout(); }).observe(fig);
  new IntersectionObserver(es => { seen = es[0].isIntersecting; if (seen && !running) { running = true; requestAnimationFrame(frame); } }).observe(fig);
  // the opening waits until the body is properly in view
  if (opening) { since = -1e9; new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { since = 0; o.disconnect(); } }, { threshold: .55 }).observe(fig); }
}

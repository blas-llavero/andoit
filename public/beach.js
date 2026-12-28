// Paisajes mediterráneos generados por código (CC0). Solo se usan en realidad virtual.
// El cielo y los cabos se pintan una vez en una textura; arena y mar se calculan por píxel sobre el plano del suelo.
import { Builder, mat, v3, MATS } from './engine.js';

const S0 = { sun: [-.42, .36, -.83], sunCol: [1, .88, .66], zen: [.03, .16, .46], hor: [.47, .70, .88], warm: [.95, .86, .72], glow: [1, .80, .52], glowK: 1, c1: [1, .97, .92], c2: [.70, .76, .85], cloud: 1, haze: [.62, .74, .84], land: [1, 1, 1], light: [1, 1, 1],
  amb: [.52, .52, .52], dif: [1.15, 1.15, 1.15], sand1: [.66, .49, .29], sand2: [.86, .70, .47], near: [.010, .30, .38], deep: [.003, .055, .21], clear: 1, bend: .006, tint: [1, 1, 1], kind: 0, props: ['boat', 'pine', 'rocks'] };
// kind: 0 playa abierta, 1 cala entre acantilados, 2 pueblo blanco, 3 pueblo de colores. night: luna, estrellas y faro.
export const SCENES = {
  beach: S0,
  cove: { ...S0, kind: 1, sun: [.34, .74, -.58], zen: [.02, .17, .52], hor: [.42, .70, .90], cloud: .55, sand1: [.72, .60, .43], sand2: [.93, .83, .66], amb: [.40, .42, .45], dif: [.62, .60, .55], near: [.015, .43, .45], deep: [.004, .17, .33], clear: .62, bend: .020, props: ['pine', 'rocks', 'pine2'] },
  sunset: { ...S0, sun: [-.20, .085, -.976], sunCol: [1, .52, .20], zen: [.075, .085, .27], hor: [.92, .40, .19], warm: [1, .62, .26], glow: [1, .46, .16], glowK: 1.5, c1: [1, .50, .30], c2: [.36, .20, .32], cloud: 1.15, haze: [.80, .40, .26], land: [.30, .20, .24], light: [1, .66, .50], amb: [.42, .30, .31], dif: [1.9, 1.05, .55], near: [.05, .17, .22], deep: [.035, .05, .13], tint: [.80, .50, .38], props: ['boat', 'rocks', 'floats'] },
  white: { ...S0, kind: 2, sun: [.52, .52, -.68], zen: [.012, .12, .46], hor: [.40, .66, .90], cloud: .30, sand1: [.52, .42, .31], sand2: [.74, .63, .48], amb: [.50, .51, .54], dif: [.95, .92, .84], near: [.006, .23, .40], deep: [.002, .035, .20], props: ['rocks', 'floats', 'boat'] },
  colors: { ...S0, kind: 3, sun: [-.62, .30, -.72], sunCol: [1, .78, .48], zen: [.05, .17, .42], hor: [.66, .70, .74], warm: [1, .80, .55], c1: [1, .88, .74], c2: [.62, .60, .68], cloud: .8, haze: [.74, .72, .70], land: [1.06, .94, .80], amb: [.50, .46, .42], dif: [1.35, 1.10, .80], sand1: [.50, .42, .34], sand2: [.68, .58, .47], near: [.012, .25, .30], deep: [.006, .065, .17], tint: [1.03, .93, .80], props: ['rocks', 'floats', 'pine'] },
  night: { ...S0, night: 1, sun: [.24, .40, -.885], sunCol: [.62, .74, 1], zen: [.003, .007, .028], hor: [.018, .040, .098], warm: [.035, .055, .10], glow: [.30, .42, .70], glowK: .42, c1: [.12, .16, .26], c2: [.02, .03, .06], cloud: .55, haze: [.02, .04, .09], land: [.055, .075, .13], light: [.20, .27, .42], amb: [.045, .062, .11], dif: [.16, .21, .33], near: [.002, .022, .040], deep: [.001, .006, .024], tint: [.13, .18, .32], props: ['boat', 'pine', 'rocks', 'floats'] }
};
const f = (x) => Number(x).toFixed(5), c3 = (a) => `vec3(${a.map(f).join(',')})`;
const head = (o) => `#version 300 es
precision highp float;
#define KIND ${o.kind}
#define NIGHT ${o.night || 0}
const vec3 SUNC=${c3(o.sunCol)},ZEN=${c3(o.zen)},HOR=${c3(o.hor)},WARM=${c3(o.warm)},GLOW=${c3(o.glow.map((x) => x * o.glowK))},CL1=${c3(o.c1)},CL2=${c3(o.c2)},HAZE=${c3(o.haze)},LANDL=${c3(o.land)},LIGHT=${c3(o.light)},AMB=${c3(o.amb)},DIF=${c3(o.dif)},SAND1=${c3(o.sand1)},SAND2=${c3(o.sand2)},NEAR=${c3(o.near)},DEEP=${c3(o.deep)};
const float CLOUD=${f(o.cloud)},CLEAR=${f(o.clear)},BEND=${f(o.bend)};
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
const vec3 SUN=normalize(${c3(o.sun)});
`;
const QUAD = `#version 300 es
out vec2 uv; void main(){ uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(uv*2.-1.,1.,1.); }`;
// Panorámica: u = azimut, v = raíz de la elevación (más detalle junto al horizonte).
const PANO = (o) => head(o) + `in vec2 uv; out vec4 o;
vec3 sky(vec3 d){ float e=max(d.y,0.), s=max(dot(d,SUN),0.);
  vec3 c=mix(HOR,ZEN,pow(e,.50)); c=mix(c,WARM,exp(-e*11.)*(.20+.55*pow(s,3.)));
#if NIGHT
  { vec2 g=vec2(atan(d.x,-d.z)*cos(asin(e))*64.,asin(e)*64.),i=floor(g),q=fract(g)-.5; float h=h1(i+7.); if(h>.80){ vec2 o2=(vec2(h1(i+1.3),h1(i+4.7))-.5)*.7; c+=mix(vec3(.7,.82,1.),vec3(1.,.88,.7),h1(i+9.))*smoothstep(.11*(h-.55)*2.,.0,length(q-o2))*pow((h-.80)*5.,2.)*1.5*smoothstep(.02,.2,e); }
    float mw=exp(-pow((d.x*.75+d.y*.62-.10)*3.2,2.)); c+=vec3(.030,.036,.062)*mw*fbm(d.xz*6./(e+.4))*1.7*smoothstep(.1,.5,e); }
#endif
  c+=GLOW*(pow(s,7.)*.16+pow(s,60.)*.35);
  vec2 q=d.xz/(e+.13); float cl=smoothstep(.56,.92,fbm(q*.62+3.7)+.16*fbm(q*3.1)), wisp=smoothstep(.5,.95,fbm(vec2(q.x*.5+q.y*.25,q.y*2.1)+8.))*.32;
  float lit=smoothstep(.2,.9,fbm(q*.62+3.7+SUN.xz*.12)); vec3 cc=mix(CL1,CL2,lit*.75);
  float k=min(1.,max(cl*.85,wisp)*CLOUD)*smoothstep(.015,.16,e); return mix(c,cc,k); }
float ridge(float a,float c,float w,float s){ float x=(a-c)/w; return exp(-x*x*x*x)*(.62+.5*fbm(vec2(a*s,c*7.)))*(1.-.18*vn(vec2(a*s*5.,2.))); }
vec3 land(vec3 col,float a,float e,float top,float haze,float seed){
  if(e>top||top<.004) return col; float k=e/top;
  float rockLine=.32+.35*fbm(vec2(a*16.,seed)); vec2 q=vec2(a*95.,e*260.);
  vec3 rock=mix(vec3(.50,.36,.23),vec3(.86,.70,.48),fbm(vec2(q.x*.9,q.y*.35)+seed)); rock*=.62+.6*vn(vec2(q.x*2.6,q.y*.5));
  float tree=fbm(q*vec2(1.5,1.9)+seed); vec3 green=mix(vec3(.055,.10,.035),vec3(.27,.33,.12),tree)*(.75+.5*vn(q*5.));
  green=mix(green,vec3(.62,.50,.32),smoothstep(.62,.74,fbm(q*.45+seed*3.)));
  vec3 c=mix(rock,green,smoothstep(-.1,.1,k-rockLine+.25*(tree-.5))); c*=.86+.45*smoothstep(-.6,.6,sin(a*21.+fbm(q*.12)*7.));
  return mix(c*LANDL,HAZE,haze); }
// Casas en la ladera: cubos blancos con cúpulas azules, o fachadas de colores con contraventanas.
vec3 town(vec3 c,float a,float el,float ca,float wd,float hgt){
  for(int i=0;i<9;i++){ float fi=float(i), y0=hgt*(1.-fi/9.)*.80+.004, w=.0165+.004*fi*.35; float row=a/w+fi*.37; float id=floor(row),fx=fract(row); float r1=h1(vec2(id,fi+3.)),r2=h1(vec2(id+5.,fi)); float env=1.-pow(abs((id+.5)*w-ca)/(wd*(.62+.05*fi)),2.); if(env<=0.||r1<.26) continue;
    float hh=w*(KIND==3?1.35+1.2*r2:.72+.62*r2), bw=.80+.2*r1, y=y0-w*.5*r2; float u=fx/bw,v=(el-y)/hh; if(u>1.||v<-3.) continue;
#if KIND==3
    vec3 wall=r1<.30?vec3(.90,.52,.30):r1<.48?vec3(.93,.74,.42):r1<.64?vec3(.86,.40,.34):r1<.80?vec3(.95,.86,.70):vec3(.72,.55,.46);
#else
    vec3 wall=vec3(.84,.83,.81);
#endif
    if(v<=1.){ vec3 k=wall*(u>.70?.62:1.)*(.92+.12*vn(vec2(a,el)*900.)); vec2 g=fract(vec2(u*3.,v*(KIND==3?4.:2.2))); if(v>0.&&g.x>.34&&g.x<.66&&g.y>.30&&g.y<.74&&h1(vec2(floor(u*3.)+id,floor(v*4.)+fi))>.25) k=NIGHT==1?vec3(1.,.72,.34)*14.:(KIND==3?vec3(.16,.30,.24):vec3(.10,.24,.46)); if(KIND==3&&v>.93) k=vec3(.62,.30,.18); c=k*LANDL; }
    else if(KIND==2&&r2>.80){ vec2 q=vec2((u-.45)*bw*w,(v-1.)*hh)/(w*.34); float d=length(q); if(d<1.) c=mix(vec3(.02,.13,.44),vec3(.12,.36,.78),smoothstep(-.6,.7,q.y-q.x*.6))*LANDL; else if(abs(q.x)<.06&&q.y<1.5) c=vec3(.95)*LANDL; } }
  return c; }
void main(){ float a=(uv.x-.5)*6.2831853, el=uv.y*uv.y*1.5707963; vec3 d=vec3(sin(a)*cos(el),sin(el),-cos(a)*cos(el)); vec3 c=sky(d);
  c=land(c,a,el,ridge(a,.62,.34,9.)*.038,.68,1.7);
#if KIND==1
  c=land(c,a,el,ridge(a,-.70,.26,9.)*.16,.30,4.1); c=land(c,a,el,ridge(a,.80,.25,8.)*.19,.26,8.3);
  c=land(c,a,el,ridge(a,-1.42,.62,6.)*.46,.06,2.3); c=land(c,a,el,ridge(a,1.50,.62,6.)*.50,.05,6.1);
#elif KIND>=2
  c=land(c,a,el,ridge(a,-1.10,.36,8.)*.10,.42,4.1);
  { float tr=ridge(a,1.02,.60,5.)*.34; c=land(c,a,el,tr,.12,8.3); vec3 q=town(c,a,el,.98,.46,.27); c=el<tr*1.05?mix(q,HAZE,.07):c; }
#else
  c=land(c,a,el,ridge(a,-1.02,.40,8.)*.115,.40,4.1);
  float tr=ridge(a,1.24,.42,7.)*.150; c=land(c,a,el,tr,.20,8.3);
  for(int i=0;i<3;i++){ vec2 g=vec2(a*(64.+float(i)*9.),(el-.018-float(i)*.013)*105.), id=floor(g), f=fract(g); float r=h1(id+float(i)*17.);
    if(abs(a-1.13)<.135-.02*float(i)&&id.y==0.&&r>.22&&f.x<.55+r*.4&&f.y<.55+.45*h1(id+3.)){ vec3 w=mix(vec3(.96,.93,.87),vec3(.72,.76,.84),step(.62,f.x/(.55+r*.4))); vec2 q=fract(vec2(f.x*4.,f.y*2.6)); bool win=q.x>.35&&q.x<.6&&q.y>.35&&q.y<.72; if(win) w*=.45; if(f.y>.47+.45*h1(id+3.)) w=vec3(.72,.34,.20); w*=LANDL; if(NIGHT==1&&win&&h1(id+floor(f.x*4.))>.35) w=vec3(1.,.70,.32); c=mix(w,HAZE,.13); } }
#endif
  // Dunas y pinar a la espalda
  float b=abs(a)-2.35; float back=smoothstep(-.75,.1,b)*(.055+.045*fbm(vec2(a*12.,5.))); float pine=smoothstep(-.7,.3,b)*(.10+.075*fbm(vec2(a*20.,9.))+.02*vn(vec2(a*120.,1.)));
  if(el<pine){ vec2 q=vec2(a*70.,el*210.); float t=fbm(q*1.3); c=mix(vec3(.045,.085,.03),vec3(.26,.33,.11),smoothstep(.3,.75,t))*(.65+.6*vn(q*4.)); if(el<pine*.45&&vn(vec2(a*150.,1.))>.72) c=vec3(.33,.22,.14); c=mix(c*LANDL,HAZE,.12); }
  if(el<back*.55){ float t=fbm(vec2(a*30.,el*120.)); c=mix(vec3(.72,.58,.38),vec3(.88,.75,.53),t); if(fbm(vec2(a*150.,el*90.))>.62) c=vec3(.38,.42,.17); c*=LANDL; }
  o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.); }`;
// Textura repetible: rg = pendiente del oleaje, b = encaje de espuma, a = grano.
const TILE = (o) => head(o) + `in vec2 uv; out vec4 o; const float T=6.2831853;
float wv(vec2 p,float n){ vec2 i=floor(p*n),f=fract(p*n); float a=9.,b=9.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),c=mod(i+g,n); float d=length(g+vec2(h1(c+.5),h1(c+91.7))-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return b-a; }
float pn(vec2 p,float n){ vec2 i=floor(p*n),f=fract(p*n); f=f*f*(3.-2.*f); return mix(mix(h1(mod(i,n)),h1(mod(i+vec2(1,0),n)),f.x),mix(h1(mod(i+vec2(0,1),n)),h1(mod(i+1.,n)),f.x),f.y); }
void main(){ vec2 g=vec2(0); for(int i=0;i<34;i++){ float k=float(i); vec2 f=floor((vec2(h1(vec2(k,1.)),h1(vec2(k,2.)))-.5)*(5.+k*.95)); if(f==vec2(0))f=vec2(1,2); float ph=T*h1(vec2(k,3.)),w=T*dot(f,uv)+ph; g+=normalize(f)*cos(w+.5*sin(w*.5))*(.65+.35*h1(vec2(k,4.)))/(1.+k*.055); }
  float lace=min(wv(uv,9.),1.)*.6+min(wv(uv+.37,21.),1.)*.4; float n=pn(uv,16.)*.3+pn(uv,64.)*.3+pn(uv,256.)*.4;
  o=vec4(g*.055+.5,lace,n); }`;
const VIEW = `#version 300 es
uniform mat4 uI; out vec3 vD; out vec3 vE;
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; vec4 a=uI*vec4(p,-1.,1.),b=uI*vec4(p,1.,1.); vE=a.xyz/a.w; vD=b.xyz/b.w-vE; gl_Position=vec4(p,1.,1.); }`;
const MAIN = (o) => head(o) + `in vec3 vD,vE; out vec4 o; uniform sampler2D uP,uN; uniform vec3 uEye; uniform float uF,uT;
vec3 lin(vec3 c){ return c*c*(c*.305306+.682171)+c*.012522; }
vec3 pano(vec3 d,float l){ return lin(textureLod(uP,vec2(atan(d.x,-d.z)/6.2831853+.5,sqrt(asin(clamp(d.y,0.,1.))/1.5707963)),l).rgb); }
float shore(float x){ return 5.6+.55*sin(x*.21+.6)+.32*sin(x*.47)+x*x*BEND; }
void main(){ vec3 d=normalize(vD), c; float t=(uF-uEye.y)/d.y;
  if(d.y>=-.0004||t<0.){ c=pano(d,0.); float s=dot(d,SUN); c+=SUNC*(smoothstep(.99955,.9998,s)*3.+pow(max(s,0.),900.)*.7);
#if NIGHT
    vec3 L=normalize(vec3(-.80,.058,-.60)); float bk=pow(max(0.,sin(uT*1.05)),14.); float ld=dot(d,L); c+=vec3(1.,.86,.55)*bk*(smoothstep(.999985,.999996,ld)*4.+pow(max(ld,0.),6000.)*.8+pow(max(ld,0.),160.)*.05);
#endif
  }
  else { vec2 p=uEye.xz+d.xz*t; float far=length(p-uEye.xz);
    vec2 px=dFdx(p),py=dFdy(p);
    float lap=sin(uT*.62+p.x*.10)+.45*sin(uT*.97+p.x*.23+2.), base=-p.y-shore(p.x), wob=(textureGrad(uN,p*.11,px*.11,py*.11).r-.5)*1.1;
    float D=base+wob+lap*.42, wet=base+wob+.75; // D>0: agua
    vec4 s1=textureGrad(uN,p*.7,px*.7,py*.7), s2=textureGrad(uN,p*.083+.3,px*.083,py*.083);
    vec3 sand=mix(SAND1,SAND2,s1.a*.75+s2.a*.45-.1); vec2 sl=(s2.rg-.5)*1.3+(s1.rg-.5)*.75;
    float fall=1./(1.+far*.06); vec3 n=normalize(vec3(-sl.x*fall,1.,-sl.y*fall)); sand*=AMB+DIF*max(dot(n,SUN),0.);
    sand*=1.-.35*step(.80,s1.a)*fall; sand=mix(sand,vec3(.92,.88,.80)*LIGHT,step(.835,textureGrad(uN,p*.31+.7,px*.31,py*.31).a)*.6*fall);
    float wk=smoothstep(-.35,.5,wet); vec3 ws=sand*vec3(.50,.47,.45); float fr0=pow(1.+d.y,5.); vec3 rs=pano(vec3(d.x,-d.y,d.z)+vec3(0,.02,0),3.); sand=mix(sand,mix(ws,rs,.12+.6*fr0),wk);
    c=sand;
    if(D>-.12){ vec2 u1=p*.21+vec2(.021,.034)*uT,u2=p*.093+vec2(-.017,.021)*uT,u3=p*.018+vec2(.004,.006)*uT;
      vec2 w=(textureGrad(uN,u1,px*.21,py*.21).rg-.5)*1.05+(textureGrad(uN,u2,px*.093,py*.093).rg-.5)*1.15+(textureGrad(uN,u3,px*.018,py*.018).rg-.5)*.9;
      float calm=smoothstep(0.,3.,D); w*=.30+.70*calm; w*=1./(1.+far*.012);
      vec3 N=normalize(vec3(-w.x*.62,1.,-w.y*.62)); float cs=max(-dot(d,N),0.), F=.02+.98*pow(1.-cs,5.); F=min(F,.50);
      vec3 r=reflect(d,N); r.y=abs(r.y)+.012; vec3 R=pano(normalize(r),2.5);
      float dep=max(D,0.)*.085+.004*D*D*.35; vec2 q=p+w*1.4; float ca=1.-textureGrad(uN,q*.16+uT*.011,px*.16,py*.16).b, cb=1.-textureGrad(uN,q*.19-uT*.013+.4,px*.19,py*.19).b;
      vec3 bed=ws*1.75*(1.+2.6*pow(min(ca,cb)*1.02,6.)*smoothstep(.15,1.6,D)*exp(-dep*.8));
      bed*=1.-.6*smoothstep(.56,.72,textureGrad(uN,p*.021+.13,px*.021,py*.021).a+.12*s2.a)*smoothstep(4.,12.,D); // posidonia
      vec3 ext=exp(-dep*CLEAR*vec3(2.9,.62,.50)); vec3 body=mix(NEAR,DEEP,smoothstep(10.,60.,D+w.x*14.)); vec3 W=bed*ext+body*(1.-ext);
      c=mix(W,R,F); float g=max(dot(normalize(r),SUN),0.); c+=SUNC*(pow(g,420.)*(NIGHT==1?2.2:5.5)+pow(g,55.)*.22)*smoothstep(.0,1.5,D);
      // Olas pequeñas que rompen y espuma de la orilla
      float lace=textureGrad(uN,p*.27+vec2(.02,.05)*sin(uT*.3),px*.27,py*.27).b*.65+textureGrad(uN,p*.71,px*.71,py*.71).b*.35, foam=0.;
      for(int i=0;i<3;i++){ float ph=fract(uT*.052+float(i)/3.+.03*sin(p.x*.13+float(i)*2.)), at=mix(9.5,.1,ph)+(s2.r-.5)*3.2; float x=D-at; float front=smoothstep(.0,.10,x)*exp(-max(x,0.)*mix(5.,1.5,ph)); foam+=front*smoothstep(.12,.55,ph)*(1.-smoothstep(.93,1.,ph)); c+=vec3(.02,.13,.12)*LIGHT*smoothstep(-.7,-.05,x)*smoothstep(.12,-.02,x)*smoothstep(.1,.5,ph)*.5; }
      float edge=exp(-max(D,0.)*3.2)*(.75+.25*lap); foam=clamp(foam+edge,0.,1.); float f=smoothstep(1.-foam*1.05,1.18-foam*.72,1.-lace+.12*s1.a)*smoothstep(0.,.18,foam);
      f*=1.-smoothstep(30.,90.,far)*.6; c=mix(c,vec3(.93,.95,.95)*LIGHT*(.80+.3*s1.a),clamp(f,0.,1.)*.93);
      c=mix(sand*.8,c,smoothstep(-.12,.05,D)); }
    // Bruma hacia el horizonte
    float hz=1.-exp(-far*.0009); c=mix(c,pano(normalize(vec3(d.x,.012,d.z)),4.)*vec3(.62,.80,.95),hz*.5); }
  c=clamp(c,0.,1.); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.14); c=clamp(c*(1.+c*.14),0.,1.); c=mix(c,c*c*(3.-2.*c),.32);
  o=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.); }`;
// Foto 360° propia del usuario (equirectangular)
const PHOTO = (o) => head(o) + `in vec3 vD,vE; out vec4 o; uniform sampler2D uP; void main(){ vec3 d=normalize(vD); o=vec4(textureLod(uP,vec2(atan(d.x,-d.z)/6.2831853+.5,acos(clamp(d.y,-1.,1.))/3.14159265),0.).rgb,1.); }`;

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error('Playa: ' + gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p;
}
function bake(gl, fs, w, h, wrapT) {
  const p = program(gl, QUAD, fs), t = gl.createTexture(), f = gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.useProgram(p); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteProgram(p); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
  return t;
}
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// Barca, rocas y pino: dan profundidad real en primer plano.
function props(eng, use) {
  const paint = (fn, m) => { const b = new Builder(), at = b.m.length; fn(b); for (let k = at + 3; k < b.m.length; k += 4) b.m[k] = MATS[m]; return b; };
  const join = (...list) => { const o = new Builder(); for (const b of list) { const n = o.v.length / 9; for (const x of b.v) o.v.push(x); for (const x of b.m) o.m.push(x); for (const x of b.i) o.i.push(x + n); } return eng.fromBuilder(o); };
  const hull = (color, y0, y1, k, m, sx = 1) => paint((b) => b.grid(40, 6, (u, v) => {
    const s = u < .5 ? 1 : -1, t = u < .5 ? u * 2 : 2 - u * 2, x = (t - .5) * 4.4, w = Math.pow(Math.sin(Math.PI * Math.min(1, t * .94 + .06)), .62) * .78, y = y0 + (y1 - y0) * v, f = Math.pow(Math.max(0, y / .72), .42);
    return [[x * sx * (1 + (y - .4) * .10), y + Math.pow(Math.abs(t - .5) * 2, 3) * .30 * v, s * w * f * k], [0, .1, s]];
  }, color), m);
  const boatOf = (stripe) => join(hull(0xf3f1ea, 0, .50, 1, 'plaster'), hull(stripe, .50, .62, 1.015, 'plaster'), hull(0xf3f1ea, .62, .72, 1.02, 'plaster'), hull(0x9a6a3c, .20, .715, .86, 'wood', .955), paint((b) => b.box(3.3, .03, .62, 0, .22, 0, 0x8a5c33), 'wood'),
    ...[-1.1, 0, 1].map((x) => paint((b) => b.box(.24, .04, 1.18 - Math.abs(x) * .25, x, .50, 0, 0xb98450), 'wood')), paint((b) => b.cyl(.026, 2.7, .1, .77, .38, 0xb98450, 'x').box(.6, .015, .15, 1.6, .77, .38, 0xb98450), 'wood'), paint((b) => b.cyl(.026, 2.7, .1, .77, -.36, 0xb98450, 'x').box(.6, .015, .15, 1.6, .77, -.36, 0xb98450), 'wood'));
  const vnoise = (x, y, z, q) => { const i = [x, y, z].map(Math.floor), f = [x - i[0], y - i[1], z - i[2]].map((t) => t * t * (3 - 2 * t)); let o = 0;
    for (let k = 0; k < 8; k++) { const c = [k & 1, k >> 1 & 1, k >> 2]; o += hash(i[0] + c[0] + q * 7, (i[1] + c[1]) * 57 + (i[2] + c[2]) * 113) * c.reduce((w, v, j) => w * (v ? f[j] : 1 - f[j]), 1); } return o; };
  const rock = (seed) => join(paint((b) => {
    const pos = (u, v) => { const t = u * 6.28318, f = (v - .5) * 3.1416, n = [Math.cos(t) * Math.cos(f), Math.sin(f), Math.sin(t) * Math.cos(f)]; let r = .62, a = .55, q = 1.3;
      for (let k = 0; k < 5; k++) { const w = vnoise(n[0] * q + 9, n[1] * q * 1.5 + 9, n[2] * q + 9, seed + k); r += a * (k < 2 ? w : 1 - Math.abs(w * 2 - 1)) * (k < 2 ? 1 : .55); a *= .5; q *= 2.05; }
      const y = n[1] * r * .72; return [n[0] * r, Math.max(-.3, Math.round(y * 7) / 7 * .45 + y * .55), n[2] * r * .85]; };
    b.grid(72, 40, (u, v) => { const e = .004, p = pos(u, v), a = v3.sub(pos(u + e, v), pos(u - e, v)), c = v3.sub(pos(u, Math.min(1, v + e)), pos(u, Math.max(0, v - e)));
      const n = [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]], s = n[0] * p[0] + n[1] * p[1] + n[2] * p[2] < 0 ? -1 : 1; return [p, v3.len(n) < 1e-9 ? [0, 1, 0] : v3.mul(n, s)]; }, 0xa98f6d);
  }, 'stone'));
  const puffs = []; for (let k = 0; k < 150; k++) { const a = k * 2.39996, r = Math.sqrt(k / 150) * 2.6; puffs.push([Math.cos(a) * r - .35, 4.95 - r * r * .10 + (hash(k, 1) - .5) * .55, Math.sin(a) * r, .24 + hash(k, 2) * .24]); }
  const pine = join(paint((b) => { b.wire([[.5, -.1, 0], [.35, 1.4, .05], [-.1, 2.9, 0], [-.3, 4.5, .1]], .13, 0x7a5238); b.wire([[-.05, 2.8, 0], [.6, 3.8, .3], [1.1, 4.5, .4]], .07, 0x7a5238); b.wire([[-.1, 3, 0], [-.9, 3.9, -.3], [-1.5, 4.5, -.4]], .07, 0x7a5238); }, 'wood'),
    ...puffs.map(([x, y, z, r], k) => paint((b) => b.grid(9, 6, (u, v) => { const t = u * 6.2832, f = (v - .5) * 3.1416, n = [Math.cos(t) * Math.cos(f), Math.sin(f), Math.sin(t) * Math.cos(f)], q = r * (.88 + .22 * hash(Math.round(u * 9) % 9 + k * 31, Math.round(v * 6))); return [[x + n[0] * q, y + n[1] * q * .62, z + n[2] * q], n]; }, [0x587f36, 0x6d9440, 0x4a7030][k % 3]), 'foliage')));
  const T = (x, y, z, yaw, s, tilt = 0) => mat.trs([x, y, z], yaw, tilt, s), out = [], has = (x) => use.includes(x);
  // [modelo, posición, sombra x, sombra z, balanceo]
  if (has('boat')) out.push([boatOf(0x1f6fb0), T(5.4, .02, -3.4, .62, 1, .05), 2.6, .9]);
  if (has('pine')) out.push([pine, T(-7.6, 0, -2.2, .4, 1.05), 2.6, 2.2]);
  if (has('pine2')) out.push([pine, T(8.4, 0, -1.4, 2.2, .92), 2.4, 2]);
  if (has('rocks')) { const R = [rock(3), rock(8), rock(14)]; out.push([R[0], T(-6.6, .12, -8.4, .3, 1.1), 1.5, 1.2], [R[1], T(-8.6, .2, -9.6, 1.4, 1.7), 2.2, 1.8], [R[2], T(-5.2, .02, -8.0, 2.2, .5), .7, .6], [R[1], T(9.4, .15, -8.6, .8, 1.3), 1.8, 1.4], [R[0], T(11.4, .3, -9.6, 2.6, 2.0), 2.6, 2.2], [R[2], T(-4.6, .0, -2.0, 1.1, .32), .45, .4]); }
  if (has('floats')) [[0xb5382c, -4.5, -17, .5], [0x1f6fb0, 3.2, -21, 2.4], [0x2f8a6b, 9.5, -26, .2], [0xe0a52e, -12, -29, 1.3]].forEach(([c, x, z, y], k) => out.push([boatOf(c), T(x, -.16, z, y, 1.05), 2.3, .8, k + 1]));
  return out;
}
export class Beach {
  constructor(eng, id = 'beach') {
    const o = this.o = SCENES[id] || S0; this.id = id;
    const gl = eng.gl; this.eng = eng; this.vao = gl.createVertexArray();
    const W = Math.min(8192, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    this.pano = bake(gl, PANO(o), W, 1536, gl.CLAMP_TO_EDGE); this.tile = bake(gl, TILE(o), 1024, 1024, gl.REPEAT);
    if (eng.aniso) { gl.bindTexture(gl.TEXTURE_2D, this.tile); gl.texParameterf(gl.TEXTURE_2D, eng.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
    this.p = program(gl, VIEW, MAIN(o)); this.items = props(eng, o.props); this.photo = null;
  }
  dispose() {
    const gl = this.eng.gl; for (const t of [this.pano, this.tile, this.photo]) if (t) gl.deleteTexture(t); gl.deleteProgram(this.p); if (this.pp) gl.deleteProgram(this.pp);
    new Set(this.items.map((x) => x[0])).forEach((m) => this.eng.free(m)); gl.deleteVertexArray(this.vao);
  }
  async loadPhoto(url) {
    const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status);
    const bmp = await createImageBitmap(await r.blob()), gl = this.eng.gl, max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const src = bmp.width > max ? await createImageBitmap(bmp, { resizeWidth: max, resizeHeight: Math.round(bmp.height * max / bmp.width) }) : bmp;
    const t = gl.createTexture(); this.eng.upload(t, src); this.photo = t; this.pp = program(gl, VIEW, PHOTO(this.o));
  }
  // vp y eye en coordenadas de la escena; floor: altura del suelo.
  draw(vp, eye, floor, time, photo) {
    const gl = this.eng.gl, p = photo && this.photo ? this.pp : this.p, u = (n) => gl.getUniformLocation(p, n);
    gl.useProgram(p); gl.bindVertexArray(this.vao); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    // Sin traslación: evita perder precisión lejos del origen.
    const rot = mat.mul(vp, mat.trs(eye)); gl.uniformMatrix4fv(u('uI'), false, mat.inv(rot));
    gl.uniform1i(u('uP'), 0); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p === this.p ? this.pano : this.photo);
    if (p === this.p) { gl.uniform1i(u('uN'), 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tile); gl.uniform3fv(u('uEye'), eye); gl.uniform1f(u('uF'), floor); gl.uniform1f(u('uT'), time % 3600); }
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
    if (p !== this.p) return;
    this.eng.begin(vp, eye, this.o.tint);
    for (const [, M, a, b, bob] of this.items) { if (bob) continue; const m = mat.mul(mat.trs([M[12] + .25, floor + .012, M[14] + .3], 0, -Math.PI / 2), mat.id()); for (const k of [0, 1, 2]) m[k] *= a * 2; for (const k of [4, 5, 6]) m[k] *= b * 2; gl.depthMask(false); this.eng.drawMesh(this.eng.quad, m, 3, [.10, .07, .05, .62]); gl.depthMask(true); }
    for (const [model, M, , , bob] of this.items) { let m = M; if (bob) m = mat.mul(M, mat.mul(mat.axis([1, 0, 0], Math.sin(time * .9 + bob * 2) * .055), mat.axis([0, 0, 1], Math.sin(time * .7 + bob) * .03))); m = m.slice(); m[13] += floor + (bob ? Math.sin(time * .8 + bob * 1.7) * .05 : 0); this.eng.drawModel(model, m); }
    gl.uniform3fv(this.eng.u.uTint, [1, 1, 1]);
  }
}

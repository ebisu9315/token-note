// 演出の描画（WebGL2）。やり方はゲームのエフェクトと同じ:
//   1. 部品（四角い板）の光を足し合わせ、色ではなく「強さ」だけを4つの層にためる
//   2. 強さを、その人の配色の段階（ふち → 本体 → 芯 → 白）に置き換えて紙に重ねる
// 白い紙では光を足しても見えないので、ふちを濃く、芯を白くして光らせる。
// 斬撃の考え方は reeboo-stylized-vfx-free（MIT）、素材 vfx.png の出どころは LICENSES.txt を参照。
const LAYERS = 34, CELL = 512, COLS = 4, STRIDE = 16, MAX = 6000;
// 部品の種類。並びはシェーダーの番号と同じ
export const KIND = Object.fromEntries(['tex', 'glow', 'streak', 'ring', 'arc', 'flame', 'beam', 'hex', 'shard', 'frame', 'disc', 'ticks', 'bubble', 'bolt', 'flow', 'sheet', 'sigil', 'silk', 'rays', 'edge'].map((k, i) => [k, i]));

const VS = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 c; layout(location=3) in vec4 d;
uniform vec2 res; out vec2 uv; flat out vec4 B, C, D; flat out vec2 S;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; float s=sin(b.x),k=cos(b.x); vec2 p=q*a.zw; p=vec2(k*p.x-s*p.y,s*p.x+k*p.y)+a.xy;
 gl_Position=vec4(p.x/res.x*2.-1.,1.-p.y/res.y*2.,0,1); uv=q; B=b; C=c; D=d; S=abs(a.zw); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec2 uv; flat in vec4 B, C, D; flat in vec2 S; uniform sampler2DArray T; uniform sampler2D N; out vec4 o;
const float TAU=6.2831853;
float n1(vec2 p){ return texture(N,p).r; }
float n2(vec2 p){ return texture(N,p).g; }
float cell(vec2 st,float layer,float q){ // q<0 なら1枚まるごと、0〜3なら4分の1
  if(st.x<0.||st.y<0.||st.x>1.||st.y>1.) return 0.;
  if(q>=0.) st=clamp(st,.012,.988)*.5+vec2(mod(q,2.),floor(q/2.))*.5;
  return texture(T,vec3(st,layer)).r; }
// 太さ w の細い線。d = 線までの距離（uv の単位）、n = その向き。拡大しても太らず、ぼやけない。
// 画面での1画素の大きさ PX は main の先頭で1度だけ測る。分岐の中で dFdx や回数の決まらないループを使うと、Windows では全部品がその計算を負わされて激しく重くなる
float CS,SN; vec2 PX;
float line(float d,vec2 n,float w){ return clamp(w+.6-abs(d)/length(vec2(CS*n.x-SN*n.y,SN*n.x+CS*n.y)*PX),0.,1.); }
float line(float d,float w){ return clamp(w+.6-abs(d)/PX.x,0.,1.); } // 寝かせない絵用
// 円周の n 点を s 個おきに結ぶ線。中心からの距離が同じ直線の束なので、いちばん近い2本だけを角度から求める
float chords(vec2 q,float r,float a,float n,float s,float R){ float k=TAU/n,D=R*cos(.5*s*k),b=acos(clamp(D/max(r,1e-4),-1.,1.)),v=0.;
  for(int i=0;i<2;i++){ float t=a+(i==0?b:-b)-.5*s*k,f=floor(t/k+.5)*k+.5*s*k; vec2 c=vec2(cos(f),sin(f)); v=max(v,line(dot(q,c)-D,c,.8)); } return v*step(r,R); }
vec3 silk(vec2 p,float t,float n,float sd){ float c=.42*sin(p.x*1.9+t*.5+sd)+.16*sin(p.x*4.3-t*.8+sd*2.),w=.06+.5*pow(.5+.5*sin(p.x*2.7-t*.9+sd*3.),1.4),y=(p.y-c)/w; return vec3(y*n*.5+sin(p.x*3.+y*2.+t)*.8,y,w); }
float frame(vec2 st,float base,float f){ f=clamp(f,0.,15.); float c=mod(f,4.),r=floor(f/4.); return cell(st,base+floor(r/2.)*2.+floor(c/2.),mod(r,2.)*2.+mod(c,2.)); }
void main(){
  int kind=int(mod(B.y,32.)); float foil=floor(B.y/32.)/64.,p0=B.z,p1=B.w,p2=D.x,spin=D.y,seed=D.z,ero=D.w,v=0.,hot=0.;
  float r=length(uv),cs=cos(spin),sn=sin(spin),px=1.5/min(S.x,S.y); vec2 q=vec2(cs*uv.x+sn*uv.y,-sn*uv.x+cs*uv.y), sd=vec2(fract(seed*.37),fract(seed*.73)); CS=cs; SN=sn; PX=vec2(length(vec2(dFdx(uv.x),dFdy(uv.x))),length(vec2(dFdx(uv.y),dFdy(uv.y))));
  if(kind==0){ v=cell(q*.5+.5,p0,p1);
    if(p2>0.){ vec2 st=clamp(q*.5+.5,.012,.988)*.5+vec2(mod(p1,2.),floor(p1/2.))*.5; float b=textureLod(T,vec3(st,p0),4.5).r,m=n2(vec2(q.x*.55+sd.x,q.y*.12+sd.y+p2*.35)); v=abs(v-b)*1.5+v*(.12+.95*smoothstep(.35,.95,m)); } }
  else if(kind==1){ v=pow(max(0.,1.-r),p0>0.?p0:2.); }
  else if(kind==2){ // 両端のとがった光の筋。p0=いちばん太い位置、p1=1なら芯が硬い、p2=1ならとがらせない（長さを1.5倍にして並べると、継ぎ目のない帯になる）
    float x=uv.x,w=x<p0?(x+1.)/(p0+1.):(1.-x)/(1.-p0); w=p2>0.?1.:pow(max(w,0.),.8)+1e-4; float y=abs(uv.y)/w;
    v=mix(exp(-y*y*5.),smoothstep(1.,.55,y)*(.55+.45*smoothstep(.6,0.,y)),p1)*smoothstep(0.,.08,w); if(p2>0.) v*=min(1.,(1.-abs(uv.x))*1.5); }
  else if(kind==3){ // 広がる輪。外は細く鋭く、内へ放射状のすじを引く。p2=1なら太さが場所で変わり、細い所から途切れる
    float d=(r-p0)/p1,a=atan(q.y,q.x)/TAU,big=n1(vec2(a+sd.x,sd.y)),fat=smoothstep(.32,.68,big),st=n2(vec2(a*7.+sd.y,r*.12+sd.x)),edge; if(p2>0.) d/=.08+2.1*fat; edge=max(.05,px*1.6/p1);
    float line=d>0.?smoothstep(edge,0.,d):exp(d*14.),wash=d>0.?0.:exp(d*2.2)*smoothstep(-1.,-.2,d)*smoothstep(.25,.95,st);
    v=line*(.5+.7*big)*smoothstep(ero*1.15-.3,ero*1.15+.05,p2>0.?fat:big)+wash*(p2>0.?.7*fat:.2)*(1.-ero); ero=0.; }
  else if(kind==4){ // 斬撃の弧。p0=先端の位置、p1=尾の長さ、p2=厚み（負なら逆回り）
    float a=fract((sign(p2)*(atan(uv.y,uv.x)-spin))/TAU+1.),s=(p0-a)/p1; if(p0>1.&&a<p0-1.) s=(p0-1.-a)/p1;
    if(s<0.||s>1.||r>1.) discard;
    float w=abs(p2)*pow(sin(3.14159*pow(s,.42)),1.25)+.004,t=(r-(1.-w))/w; if(t<0.) discard;
    float st=n2(vec2(r*3.1+sd.x,a*.55+sd.y)),fine=n2(vec2(r*9.+sd.y,a*.3+sd.x));
    v=pow(t,1.3)*(.35+.9*st)*(.7+.6*fine)+smoothstep(.72,.97,t)*.8; v*=smoothstep(1.,1.-px*1.5,r)*smoothstep(0.,.03,s);
    ero=max(ero,smoothstep(.25,1.,s)*.85); }
  else if(kind==5){ // 炎。根元は太い塊、上へいくほど舌に分かれてちぎれる。p0=時間、p1=細かさ
    float h=(1.-uv.y)*.5,sway=(n1(vec2(sd.x,h*.16*p1-p0*.32+sd.y))-.5)*1.1*h,x=uv.x+sway;
    float a=n1(vec2(x*.15,h*.13)*p1+sd-vec2(0.,p0*.36)),b=n2(vec2(x*.3+a*.1,h*.2)*p1+sd.yx-vec2(0.,p0*.55));
    float body=1.-abs(x)/(.86*pow(max(0.,1.-h*.86),.75)*smoothstep(-.12,.2,h)+.02); v=min(body,1.)*.95+(a-.5)*(.55+h*1.5)+(b-.5)*(.25+h*.9)-h*.62-ero*1.25-smoothstep(.62,.98,h)*.9-smoothstep(.7,1.,abs(uv.x))*.8;
    v=smoothstep(0.,.72,v)*(1.-h*.4)*(.55+.9*b)*smoothstep(0.,.12,h+(a-.5)*.1-uv.x*uv.x*.16); ero=0.; }
  else if(kind==6){ // 光線。p0=流れる時間、p1=伸びた割合
    float x=uv.x*.5+.5,e=n2(vec2(x*.9-p0*1.6+sd.x,uv.y*.12+sd.y)); float w=.62+.38*e,y=abs(uv.y)/w;
    v=(smoothstep(1.,.35,y)*.75+exp(-y*y*14.)*1.1)*smoothstep(p1,p1-.06,x)*smoothstep(0.,.03,x); if(p2>0.){ float ray=n2(vec2(uv.y*.5+sd.x,x*.05-p0*.05)); v=(exp(-uv.y*uv.y*3.2)*.55+smoothstep(.45,.95,ray)*.8*(1.-uv.y*uv.y))*pow(1.-x,1.4)*smoothstep(0.,.04,x)*1.25; } }
  else if(kind==7){ // 六角の壁。p0=時間、p1=細かさ、p2=広がった半径
    vec2 g=uv*p1; const vec2 s=vec2(1.,1.7320508); vec4 h=floor(vec4(g,g-vec2(.5,1.))/s.xyxy)+.5; vec4 k=vec4(g-h.xy*s,g-(h.zw+.5)*s); vec4 c=dot(k.xy,k.xy)<dot(k.zw,k.zw)?vec4(k.xy,h.xy):vec4(k.zw,h.zw+.5);
    vec2 u=abs(c.xy); float e=max(dot(u,s*.5),u.x),id=fract(sin(dot(c.zw,vec2(12.9,78.2))+seed)*43758.5),R=length(c.zw*s)/p1;
    float on=smoothstep(p2,p2-.25,R+id*.12)*smoothstep(1.02,.8,R); float gap=smoothstep(.47,.45,e);
    float glow=pow(.5+.5*sin(id*TAU+p0*4.),3.),front=smoothstep(.22,0.,abs(R-p2+.12));
    float lit=step(.72,fract(id*3.7)),far=1.-R*.75,z=clamp(1.-ero*1.5+fract(id*7.3)*.5-R*ero*.4,0.,1.); v=on*gap*(smoothstep(.4,.46,e)*(.3+.6*far+front*.9)+smoothstep(0.,.5,e)*(.05+.4*lit*glow*far)+front*.75*(1.-e))*z; ero=0.; }
  else if(kind==8){ // 欠片。上下で明るさの違う面
    float y=uv.y,x=uv.x-.25*(1.-abs(y)); float d=abs(x)*.75+abs(y); v=smoothstep(1.,1.-px*2.,d)*(y*.8+x*.3>0.?p0:1.)+smoothstep(.1,0.,abs(y*.8+x*.3))*step(d,1.)*.5; }
  else if(kind==9){ // 多角形の枠。p0=角の数、p1=太さ、p2>0なら角だけ残す
    float a=atan(q.y,q.x),k=TAU/p0,m=mod(a+k*.5,k)-k*.5,d=cos(m)*r/cos(k*.5)*cos(k*.5),R=.96*cos(k*.5); float e=abs(d-R+p1*.5)-p1*.5;
    v=smoothstep(px,-px,e); if(p2>0.) v*=smoothstep(p2,p2+.03,abs(m)/(k*.5)); }
  else if(kind==10){ // 透けた氷の円盤。p0=時間、p1=現れた割合
    if(r>1.) discard; float a=fract((atan(uv.y,uv.x)-spin)/TAU+1.); float in_=smoothstep(p1,p1-.16,a)*mix(smoothstep(0.,.1,a),1.,step(1.,p1));
    float s1=n2(vec2(a*.5+sd.x-p0*.03,r*1.5+sd.y)),s2=n2(vec2(a*1.+sd.y+p0*.05,r*4.+sd.x)),shine=pow(.5+.5*cos((a-.12)*TAU*2.),5.);
    float rim=smoothstep(1.,.985,r)*(smoothstep(.95,.985,r)*1.5+pow(r,7.)*.55);
    v=(rim+smoothstep(.4,.95,s1)*.55*r+smoothstep(.6,.95,s2)*.45*r*r+shine*.3*smoothstep(0.,.5,r)+.1+.16*r*r)*in_; hot=smoothstep(.12,0.,abs(a-p1+.05))*.5*r*step(p1,.999); v+=hot; }
  else if(kind==11){ // 目盛り。p0=数、p1=長さ
    float a=fract(atan(q.y,q.x)/TAU+1.)*p0,m=abs(fract(a+.5)-.5)*TAU*r/p0,big=step(mod(floor(a+.5),5.),.5); float len=p1*(big>.5?1.:.5);
    v=smoothstep(.006+big*.006+px,.004+big*.006,m)*step(1.-len,r)*smoothstep(1.,1.-px,r); }
  else if(kind==12){ // 泡の殻。p0=時間
    float lit=.55+.45*dot(uv/max(r,.01),vec2(-.6,-.8)),k=n1(vec2(atan(uv.y,uv.x)/TAU*2.+sd.x+p0*.05,r*.5+sd.y-p0*.12)); v=smoothstep(1.,1.-px*2.,r)*(pow(r,9.)*(.25+.75*lit)+smoothstep(.96,.99,r)*(.5+.9*lit)+pow(r,3.)*smoothstep(.45,.8,k)*.32+.07+smoothstep(.09,0.,abs(length(uv-vec2(.1,.13))-.84))*smoothstep(.75,1.,lit)*.8); }
  else if(kind==14){ // 流れるすじ。p0=流れ、p1=長さ方向の繰り返し、p2=曲がり
    float y=uv.y+p2*(uv.x*uv.x-.5); if(abs(y)>1.) discard; float t=texture(T,vec3(fract(uv.x*.5*p1-p0+sd.x),clamp(y*.25+.25,.01,.49),4.)).r; v=t*smoothstep(1.,.55,abs(uv.x))*smoothstep(1.,.7,abs(y))*1.2; }
  else if(kind==15){ float f=p1; v=mix(frame(q*.5+.5,p0,floor(f)),frame(q*.5+.5,p0,floor(f)+1.),fract(f)); }
  else if(kind==16){ // 細い線だけで組む大きな紋。p0=角の数、p1=描けた割合（後ろから前へ、上下に分かれて線が走る）、p2=柄
    if(r>1.) discard; float a=atan(q.y,q.x),k=TAU/p0,m=abs(mod(a+k*.5,k)-k*.5),back=abs(atan(uv.y,-uv.x))/3.14159; vec2 f=r*vec2(cos(m),sin(m)),n=q/max(r,1e-4),t=vec2(-n.y,n.x); int st=int(p2);
    v=max(line(r-.985,n,.7),line(r-.965,n,.2)*.6);
    if(st==0){ v=max(v,max(line(r-.86,n,.4),line(r-.62*cos(k),n,.3)*.7)); v=max(v,max(chords(q,r,a,p0,floor((p0-1.)*.5),.86),chords(q,r,a,p0,1.,.62)*.7)); v=max(v,line(length(f-vec2(.86,0))-.045,.6)); // 魔法陣。外周は文字に見える刻み
      float g=a/TAU*72.,id=floor(g),h1=fract(sin(id*91.7+seed)*437.5),h2=fract(h1*57.3),y=(r-.885)/.055,x=fract(g); if(y>0.&&y<1.&&x>.15&&x<.8&&h1>.12) v=max(v,max(line((x-.2-h2*.5)*r*TAU/72.,t,.5),line((y-.15-.7*fract(h2*7.))*.055,n,.5)*step(h2*.5+.15,x))*.9); }
    else if(st==1){ float t60=a/TAU*60.,big=step(mod(floor(t60+.5),5.),.5),t12=a/TAU*12.,rom=mod(floor(t12+.5),4.),u=abs(fract(t12+.5)-.5)*r*TAU/12.; v=max(v,line((fract(t60+.5)-.5)*r*TAU/60.,t,.3+big)*step(.95-.05*big,r)*step(r,.965)); // 時計の文字盤
      v=max(v,max(line(r-.86,n,.3),line(r-.7,n,.3))); v=max(v,(line(u-.022*(rom>1.?1.:0.),t,1.)+(rom==1.||rom==3.?line(u,t,1.):0.))*step(.73,r)*step(r,.83)); v=max(v,line((fract(a/TAU*120.+.5)-.5)*r*TAU/120.,t,.25)*step(.42,r)*step(r,.46)); v=max(v,line(r-.42,n,.4)); v=max(v,chords(q,r,a,12.,5.,.42)*.7); }
    else if(st==2){ v=max(v,line(r-.9,n,.3)); float b=acos(min(r/.9,1.)); for(int i=0;i<2;i++){ float c=floor((a+(i==0?b:-b))/k+.5)*k; v=max(v,line(length(q-.45*vec2(cos(c),sin(c)))-.45,.6)); } v=max(v,line(f.x-.945,.4)*step(f.y,.02)); } // 円を重ねた花の模様
    else if(st==3){ v=max(line(r-.985,.4)*.6,line(f.y-.017*(1.-f.x/.93),.7)*step(f.x,.93)); for(int i=0;i<8;i++){ float x=.12+float(i)*.1,odd=float(i&1),L=min(x*.92,(.97-x)*.62)*(odd>.5?1.:.45); vec2 g=f-vec2(x,0); float t=dot(g,vec2(.5,.866)),o=dot(g,vec2(-.866,.5)); v=max(v,line(abs(o)-(.006+.008*odd)*(1.-t/L),.7)*step(.012,t)*step(t,L)); } // 雪の結晶。先のとがった長い枝と短い枝を交互に
      float hx=f.x*.866+f.y*.5; v=max(v,max(line(hx-.17,.6),max(line(hx-.2,.3),line(hx-.44,.3)*.8))); vec2 e=abs(f-vec2(.925,0)); v=max(v,line(max(e.x*.866+e.y*.5,e.y)-.026,.8)); }
    else if(st==4){ vec2 b=abs(q); float d=(b.x+b.y)*.7071,mn=min(b.x,b.y); v=line(d-.693,.9)*step(.12,mn); v=max(v,max(line(d-.636,.3)*.8,line(d-.354,.5))); v=max(v,line(mn,.35)*step(.52,r)*step(r,.88)*.8); v=max(v,line(r-.62,.35)*step(.5,fract(a/TAU*24.))); v=max(v,line(max(b.x,b.y)-.47,.4)*step(.3,mn)); v=max(v,line(d-.7,2.2)*step(mn,.05)); } // 本家の画面のような、ひし形と照準
    else if(st==6){ float A1=line(max(dot(f-vec2(.95,0),normalize(vec2(sin(k*.5)*.52,.95-cos(k*.5)*.52))),.50-f.x),.7); v=max(v,max(A1,max(line(r-.46,n,.8),line(r-.42,n,.2)))); float m2=k*.5-m; vec2 g=r*vec2(cos(m2),sin(m2)); v=max(v,line(g.y,.3)*step(.5,g.x)*step(g.x,.84)); v=max(v,line(length(g-vec2(.88,0))-.014,.7)); v=max(v,chords(q,r,a,p0,floor(p0*.5-.5),.42)*.6); } // 太陽。とがった光芒と、中心の星
    else if(st==7){ float c=floor(a/k+.5)*k,ph=cos(c),R=.105; vec2 g=q-.8*vec2(cos(c),sin(c)); float d=length(g); v=max(v,line(d-R,.7)); if(d<R){ float x=ph*sqrt(R*R-g.y*g.y); v=max(v,line(g.x-x,.6)); v=max(v,step(x,g.x)*.32); } // 月の満ち欠けが一周する
      v=max(v,line(r-.655,n,.3)); vec2 h=q-vec2(.13,0); float e=length(h); v=max(v,max(line(r-.5,n,.8)*step(.42,e),line(e-.42,1.)*step(r,.5))); v=max(v,line((fract(a/TAU*120.+.5)-.5)*r*TAU/120.,t,.25)*step(.62,r)*step(r,.655)); }
    else if(st==8){ float R8=f.x; v=max(v,max(line(R8-.9,.8),max(line(R8-.86,.25),line(R8-.5,.5)))); float id=mod(floor(a/k+.5)+p0,p0),w=f.y; for(int i=0;i<3;i++){ float yin=mod(floor(id/exp2(float(i))),2.); v=max(v,line(abs(R8-.59-float(i)*.085)-.02,.4)*step(w,.17)*step(yin*.028,w)); v=max(v,line(w-.17,.4)*step(abs(R8-.59-float(i)*.085),.02)); } // 八卦と太極
      v=max(v,line(r-.4,n,1.)); vec2 u=q; float s1=length(u-vec2(.2,0)),s2=length(u+vec2(.2,0)); v=max(v,max(line(s1-.2,.9)*step(0.,u.y),line(s2-.2,.9)*step(u.y,0.))); v=max(v,max(line(s1-.05,.7),line(s2-.05,.7))); }
    else if(st==9){ for(int i=0;i<5;i++){ float fi=float(i),R=.5+fi*.085,w=(.018+.012*fi)*sin(a*p0+fi*.9+seed)*(.6+.4*sin(a*2.+fi)); v=max(v,line((r-R-w)*.93,n,i==2?.9:.35)); } v=max(v,max(line(r-.36,n,.4),line(r-.33,n,.2))); v=max(v,line((fract(a/TAU*p0*6.+.5)-.5)*r*TAU/(p0*6.),t,.25)*step(.3,r)*step(r,.33)); } // 弦の震えや水紋のように、うねる輪
    else { v=max(v,line(r-.93,n,.3)); for(int i=2;i<8;i++) if(float(i)<p0*.5) v=max(v,chords(q,r,a,p0,float(i),.93)*(i==2?1.:.6)); v=max(v,line(length(f-vec2(.93,0))-.018,.8)); } // 円に内接する幾何の線
    v*=smoothstep(0.,.03,p1*1.05-back)*(1.+2.5*smoothstep(.12,0.,p1*1.05-back)*step(p1,.999)); }
  else if(kind==17){ // 絹糸の束。細い線が寄っては開きながら、画面を渡る。p0=時間、p1=先頭の位置（1で前の端、1.9で抜けきる）、p2=糸の数
    vec3 G=silk(uv,p0,p2,seed); float y=G.y,x=uv.x*.5+.5; if(abs(y)>1.) discard;
    float g=G.x,fw=max(length(vec2(silk(uv+vec2(PX.x,0),p0,p2,seed).x,silk(uv+vec2(0,PX.y),p0,p2,seed).x)-g),1e-4),late=.22*fract(sin(floor(g)*91.7+seed)*437.5),l=clamp(1.35-abs(fract(g)-.5)/fw,0.,1.); v=mix(l,.45,smoothstep(.35,.8,fw))*(1.-y*y*.75)+.07*(1.-y*y);
    p1-=late; v*=smoothstep(p1,p1-.05,x)*smoothstep(p1-.9,p1-.45,x)*smoothstep(1.,.8,abs(uv.x))*(1.+1.6*smoothstep(p1-.16,p1,x)); }
  else if(kind==18){ float a=atan(uv.y,uv.x)/TAU,g=a*220.+seed,id=mod(floor(g),220.),h1=fract(sin(id*78.2+seed)*437.5),h2=fract(h1*91.7),fan=smoothstep(.35,.8,textureLod(N,vec2(a*3.+sd.x,sd.y),0.).g),L=p1+(.25+.75*h2)*fan; // 中心から伸びる細い光の針。p1=空ける中心、p2=伸び
    float x=(r-p1)/max(L-p1,.01),w=(.05+.3*h1)*(1.-x)*smoothstep(0.,.12,x); v=step(.45,h1)*step(0.,x)*step(x,1.)*smoothstep(w,w*.35,abs(fract(g)-.5))*smoothstep(p2,p2-.1,r)*smoothstep(p2-1.,p2-.3,r)*(.5+h2); }
  else if(kind==19){ vec2 d=(1.-abs(uv))*S; float m=min(d.x,d.y),cn=d.x+d.y,x=uv.x*.5+.5; if(m>max(p0,90.)) discard; // 画面のふち。角を落とした細い二重の枠と、ごく薄い色。p0=色の幅、p1=枠が引かれた割合（後ろから前へ）、p2=色の濃さ
    float a1=max(14.-m,(62.-cn)*.707),a2=max(21.-m,(80.-cn)*.707); v=max(line(a1/S.x,.8),line(a2/S.x,.25)*.8)+smoothstep(4.,2.6,abs(cn-84.)+abs(d.x-d.y))*.9; v*=smoothstep(p1,p1-.04,x)*(1.+2.*smoothstep(p1-.12,p1,x));
    float e=clamp(1.-m/p0,0.,1.); v+=e*e*e*p2; foil=max(foil,.01); }
  else { // 稲妻。p0=曲がりの大きさ、p1=伸びた割合
    float x=uv.x*.5+.5,e=smoothstep(0.,.1,x)*smoothstep(1.,.9,x); float y=((n1(vec2(x*.55+sd.x,sd.y))-.5)*1.7+(n1(vec2(x*2.7+sd.y,sd.x))-.5)*.7+(n1(vec2(x*8.+sd.x,seed))-.5)*.25)*p0*e;
    float d=abs(uv.y-y)*S.y; v=(smoothstep(3.6,1.,d)+exp(-d*.16)*.5)*smoothstep(p1,p1-.03,x)*(.75+.5*e); }
  if(ero>0.){ // 欠けながら消える。境目だけ熱く光る
    float m=n1(uv*.33*max(1.,S.x/160.)+sd)*.62+min(v,1.)*.38,k=ero*1.05; float on=smoothstep(k-.1,k+.16,m); v*=on*(1.-.35*ero)*(1.+.5*(1.-smoothstep(k+.1,k+.3,m))); }
  if(foil>0.){ vec2 p=uv*S; float b=(p.x+p.y*.42)/190.; v*=.62+.38*sin(b)+1.7*pow(.5+.5*sin(b*.37-foil*TAU*1.6+1.),14.); } // 箔: 斜めの濃淡と、前へ走る照り返し
  o=C*max(v,0.);
}`;
const QUAD = `#version 300 es
out vec2 uv; void main(){ uv=vec2(gl_VertexID&1,gl_VertexID>>1); gl_Position=vec4(uv*2.-1.,0,1); }`;
// にじみ用に、縦横8分の1へ縮める（全面のミップマップを作るより、ずっと軽い）
const DOWN = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D F; out vec4 o;
void main(){ vec2 d=1./vec2(textureSize(F,0)); vec4 s=vec4(0); for(int y=0;y<4;y++) for(int x=0;x<4;x++) s+=texture(F,uv+(vec2(x,y)*2.-3.)*d); o=s/16.; }`;
// にじみは広くぼけているので、縮めた絵の細かさで一度だけ混ぜておく。画素ごとに混ぜると、演出の電気の半分をここで使う
const GLOW = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D G; out vec4 o;
vec4 blur(float l){ vec2 d=exp2(l)*.09375/vec2(textureSize(G,0)); l-=3.; return (textureLod(G,uv+d*vec2(1,.4),l)+textureLod(G,uv+d*vec2(-.4,1),l)+textureLod(G,uv+d*vec2(-1,-.4),l)+textureLod(G,uv+d*vec2(.4,-1),l))*.25; }
void main(){ o=blur(4.5)*.6+blur(6.)*.7; }`;
// 強さ → 配色。線の近くほど紙を明るく保つ（読みやすさの下限を必ず守る）
const COMP = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D F, M, G, L; uniform vec3 pal[7]; uniform float cap; uniform vec3 floor_, pen; uniform vec4 view; uniform vec2 size; uniform float tall; out vec4 o;
const vec3 LUM=vec3(.2126,.7152,.0722);
vec4 near(){ vec2 d=6./vec2(textureSize(F,0)); return (textureLod(G,uv+d*vec2(1,.4),0.)+textureLod(G,uv+d*vec2(-.4,1),0.)+textureLod(G,uv+d*vec2(-1,-.4),0.)+textureLod(G,uv+d*vec2(.4,-1),0.))*.25; }
void over(inout vec4 a,vec3 c,float k){ a=vec4(c*k+a.rgb*(1.-k),k+a.a*(1.-k)); }
void ramp(inout vec4 a,float e,float near,float g,vec3 c0,vec3 c1,vec3 c2){
  c0=mix(c1,c0,clamp(abs(e-near)*7.,0.,1.)); // 濃いふちは輪郭のはっきりした所だけ。ぼけた光に付けると濁る
  over(a,mix(c1,c2,.35),(1.-exp(-g*1.6))*.38);
  vec3 c=mix(c0,c1,smoothstep(.1,.5,e)); c=mix(c,c2,smoothstep(.55,1.1,e)); c=mix(c,vec3(1),smoothstep(1.45,2.5,e)); over(a,c,1.-exp(-e*(.7+e*3.8))); } // 弱い光ほど透ける。全面を同じ濃さで塗ると、紙に貼ったシールに見える
void main(){
  vec4 E=textureLod(F,uv,0.)*cap,g=textureLod(L,uv,0.)*cap,a=vec4(0);
  if(dot(E+g,vec4(1))<5e-4) discard; // 何もない所は、ここで終える
  vec4 b3=near()*cap; g+=b3*.4; if(dot(E+g,vec4(1))<.004) discard;
  vec2 p=(vec2(uv.x,1.-uv.y)*size-view.yz)/view.x/vec2(view.w,tall); // 書いた場所の地図（ページ座標）
  float ink=0.; for(int i=0;i<4;i++) ink+=texture(M,p+vec2(float(i&1)-.5,float(i>>1)-.5)*vec2(.018,.013)).r; ink=max(clamp(ink*.45,0.,1.),smoothstep(120.,45.,distance(vec2(uv.x,1.-uv.y)*size,pen.xy))*pen.z);
  float f=mix(floor_.x,floor_.y,ink);
  vec3 dk=mix(pal[6],pal[0],max(.45*exp(-E.b*2.2),min(f*1.1,.9))); over(a,dk,(1.-exp(-g.b*1.4))*.2); over(a,dk,(1.-exp(-E.b*2.4))*.92); // 闇は薄いほど、また明るく保つ所ほど、本体の色を帯びる（灰色に濁らせない）
  ramp(a,E.g,b3.g,g.g,pal[3],pal[4],pal[5]); ramp(a,E.r,b3.r,g.r,pal[0],pal[1],pal[2]);
  over(a,vec3(1),1.-exp(-E.a*3.));
  a*=1.-floor_.z*ink; // 字のまわりは紙を透かす
  vec3 r=a.rgb+1.-a.a,q=1.-r; float C=dot(r*r,LUM)-f; // 明るさ（2乗で近似）が下限に届くまで紙の白へ寄せる。寄せる割合 m は2次式で解ける
  if(C<0.){ float A=dot(q*q,LUM),B=dot(r*q,LUM); a*=1.-clamp((sqrt(B*B-A*C)-B)/max(A,1e-5),0.,1.); }
  a+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)-.5)/255.*step(.004,a.a); o=clamp(a,0.,1.);
}`;
// 衝撃で方眼がゆがむ。線は動かないので字は読める
const WARP = `#version 300 es
precision highp float; in vec2 uv; uniform vec2 size; uniform vec4 view; uniform vec4 rip[6]; uniform vec2 page; uniform vec3 tint; out vec4 o;
void main(){ vec2 p=vec2(uv.x,1.-uv.y)*size,d=vec2(0); float m=0.;
  for(int i=0;i<6;i++){ if(rip[i].w==0.) continue; vec2 k=p-rip[i].xy; float r=length(k)+1e-3,w=34.+rip[i].z*.12,x=(r-rip[i].z)/w; float e=exp(-x*x*1.6); d+=k/r*sin(x*2.6)*e*rip[i].w; m=max(m,e*min(1.,abs(rip[i].w)/3.)); }
  if(m<.01) discard; vec2 g=(p-d-view.yz)/view.x; if(g.x<0.||g.y<0.||g.x>page.x||g.y>page.y) discard;
  float c=page.x/42.,aa=.5/view.x; vec2 u=abs(fract(g/c+.5)-.5)*c; float l=max(smoothstep(.4+aa,.4-aa*.5,u.x),smoothstep(.4+aa,.4-aa*.5,u.y));
  float k=smoothstep(.02,.3,m); o=vec4(mix(vec3(1),mix(vec3(.851,.871,.902),tint,.16*m),l),1.)*k; }`;

function noise() { // 継ぎ目のない雲（赤）と、はっきりした雲（緑）
  const N = 256, out = new Uint8Array(N * N * 4), f = [new Float32Array(N * N), new Float32Array(N * N)];
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  f.forEach((a, k) => {
    for (let g = 4, amp = 1; g <= 128; g *= 2, amp *= k ? 0.62 : 0.52) {
      const v = Float32Array.from({ length: g * g }, rnd), c = N / g;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const X = x / c, Y = y / c, i = X | 0, j = Y | 0, h = t => t * t * (3 - 2 * t), u = h(X - i), w = h(Y - j), i1 = (i + 1) % g, j1 = (j + 1) % g;
        a[y * N + x] += amp * ((v[j * g + i] * (1 - u) + v[j * g + i1] * u) * (1 - w) + (v[j1 * g + i] * (1 - u) + v[j1 * g + i1] * u) * w);
      }
    }
    const sorted = Float32Array.from(a).sort(), lo = sorted[N * N * 0.01 | 0], hi = sorted[N * N * 0.99 | 0];
    a.forEach((v, i) => { out[i * 4 + k] = Math.max(0, Math.min(255, (v - lo) / (hi - lo) * 255)); });
  });
  return out;
}

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

// canvas に描く道具を作る。WebGL2 が使えない端末では null（演出なしで動く）
export function painter(canvas, image) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const data = new Float32Array(MAX * STRIDE);
  let count = 0, sprite, comp, warp, vbo, tex, noiseTex, maskTex, fbo, ftex, gbo, gtex, lbo, ltex, down, glow, half, box = [1e9, 1e9, -1e9, -1e9], fw = 0, fh = 0, ready = false, fresh = true, rips = [];
  const program = (v, f) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); }
    gl.linkProgram(p);
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  };
  const filter = (t, min, mag, wrap) => { gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, mag); gl.texParameteri(t, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(t, gl.TEXTURE_WRAP_T, wrap); };
  function init() {
    half = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    sprite = program(VS, FS); comp = program(QUAD, COMP); down = program(QUAD, DOWN); glow = program(QUAD, GLOW); warp = program(QUAD, WARP);
    vbo = gl.createVertexArray(); gl.bindVertexArray(vbo);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STRIDE * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 9, gl.R8, CELL, CELL, LAYERS);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const cut = document.createElement('canvas'), c = cut.getContext('2d', { willReadFrequently: true }); cut.width = cut.height = CELL;
    for (let i = 0; i < LAYERS; i++) {
      c.drawImage(image, i % COLS * CELL, Math.floor(i / COLS) * CELL, CELL, CELL, 0, 0, CELL, CELL);
      const d = c.getImageData(0, 0, CELL, CELL).data, g = new Uint8Array(CELL * CELL);
      for (let k = 0; k < g.length; k++) g[k] = d[k * 4];
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, CELL, CELL, 1, gl.RED, gl.UNSIGNED_BYTE, g);
    }
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY); filter(gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
    noiseTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, noiseTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise()); gl.generateMipmap(gl.TEXTURE_2D); filter(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.REPEAT);
    maskTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, maskTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(1)); filter(gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
    fbo = gl.createFramebuffer(); gbo = gl.createFramebuffer(); lbo = gl.createFramebuffer(); ftex = gtex = ltex = null; fw = fh = 0; gl.enable(gl.BLEND); ready = fresh = true;
  }
  function target(w, h) {
    if (w === fw && h === fh) return;
    if (ftex) { gl.deleteTexture(ftex); gl.deleteTexture(gtex); gl.deleteTexture(ltex); }
    fw = w; fh = h;
    const make = (buf, w, h, levels, min) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, half ? gl.RGBA16F : gl.RGBA8, w, h); filter(gl.TEXTURE_2D, min, gl.LINEAR, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, buf); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return t;
    };
    ftex = make(fbo, w, h, 1, gl.LINEAR); gtex = make(gbo, Math.ceil(w / 8), Math.ceil(h / 8), 4, gl.LINEAR_MIPMAP_LINEAR); ltex = make(lbo, Math.ceil(w / 8), Math.ceil(h / 8), 1, gl.LINEAR);
  }
  // 描く所だけを囲む。x0..y1 は CSS px
  function clip(x0, y0, x1, y1, k, h) { const X = Math.max(0, Math.floor(x0 * k)), Y = Math.max(0, Math.floor((h - y1) * k)); gl.scissor(X, Y, Math.max(0, Math.ceil(x1 * k) - X), Math.max(0, Math.ceil((h - y0) * k) - Y)); }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; }); // iPadは裏に回ると取り上げることがある
  canvas.addEventListener('webglcontextrestored', init);
  init();

  return {
    get ready() { return ready; },
    get count() { return count; },
    get fresh() { return fresh; },
    set fresh(v) { fresh = v; }, // 作り直した直後は true。字の地図を送り直す合図
    // 部品を1枚足す。ch = [本体, 差し色, 闇, 白] の強さ。hw や hh が負なら、その向きに裏返す
    add(kind, x, y, hw, hh, rot, ch, { p0 = 0, p1 = 0, p2 = 0, spin = 0, seed = 0, ero = 0, foil = 0 } = {}, k = 1) { // foil = 箔の照り返しの進み具合（0 なら箔にしない）
      const w = Math.abs(hw), h = Math.abs(hh);
      if (count >= MAX || !(w > 0.2) || !(h > 0.1) || k <= 0.004 || ero >= 1) return;
      const i = count++ * STRIDE, c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot)), ex = c * w + s * h, ey = s * w + c * h;
      if (x - ex < box[0]) box[0] = x - ex; if (y - ey < box[1]) box[1] = y - ey; if (x + ex > box[2]) box[2] = x + ex; if (y + ey > box[3]) box[3] = y + ey;
      data[i] = x; data[i + 1] = y; data[i + 2] = hw; data[i + 3] = hh; data[i + 4] = rot; data[i + 5] = kind + 32 * Math.ceil(foil * 64); data[i + 6] = p0; data[i + 7] = p1;
      data[i + 8] = ch[0] * k; data[i + 9] = ch[1] * k; data[i + 10] = ch[2] * k; data[i + 11] = ch[3] * k; data[i + 12] = p2; data[i + 13] = spin; data[i + 14] = seed; data[i + 15] = ero;
    },
    ripple(x, y, r, amp) { if (rips.length < 6 && amp) rips.push([x, y, r, amp]); },
    mask(cells, w, h) { gl.bindTexture(gl.TEXTURE_2D, maskTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, cells); },
    // 画面を消して描き始める。w,h は CSS px、q は1pxあたりの画素
    begin(w, h, q) {
      const W = Math.round(w * q), H = Math.round(h * q);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      this.w = w; this.h = h; count = 0; rips = []; box = [1e9, 1e9, -1e9, -1e9];
    },
    // ためた部品を、配色 pal（7色）で紙に重ねる。view = [倍率, x, y, ページの幅, 高さ]、low = [空いた所, 字の近く] の明るさの下限と、[2] 字のまわりで紙を透かす割合、[3..5] ペンの場所と、そこを字の近くと同じに扱う強さ
    flush(pal, view, low, cap = 1) {
      if (!ready || (!count && !rips.length)) { count = 0; return; }
      const q = canvas.width / this.w, B = box, PAD = 150 / q; box = [1e9, 1e9, -1e9, -1e9]; gl.enable(gl.SCISSOR_TEST); // PAD = にじみの広がり
      const W = canvas.width, H = canvas.height, colors = pal.flatMap(rgb);
      gl.bindVertexArray(vbo);
      if (rips.length) {
        gl.useProgram(warp.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.uniform2f(warp.u.size, this.w, this.h); gl.uniform4f(warp.u.view, view[0], view[1], view[2], 0); gl.uniform2f(warp.u.page, view[3], view[4]); gl.uniform3fv(warp.u.tint, colors.slice(3, 6));
        const reach = f => Math.max(...rips.map(f)); clip(-reach(([x, , r]) => 80 + r * 1.3 - x), -reach(([, y, r]) => 80 + r * 1.3 - y), reach(([x, , r]) => x + 80 + r * 1.3), reach(([, y, r]) => y + 80 + r * 1.3), q, this.h);
        gl.uniform4fv(warp.u.rip, Array.from({ length: 6 }, (_, i) => rips[i] ?? [0, 0, 0, 0]).flat()); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); rips = [];
      }
      if (!count) return;
      target(W, H);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, W, H); gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); clip(B[0], B[1], B[2], B[3], q, this.h); gl.blendFunc(gl.ONE, gl.ONE); // 全体を消すと、iPad のGPUは前の中身を読み直さずに済む。一部だけ消すより軽く、前の光も残らない
      gl.useProgram(sprite.p); gl.uniform2f(sprite.u.res, this.w, this.h); gl.uniform1i(sprite.u.T, 0); gl.uniform1i(sprite.u.N, 1);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, noiseTex); gl.activeTexture(gl.TEXTURE0);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * STRIDE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.useProgram(down.p); gl.bindFramebuffer(gl.FRAMEBUFFER, gbo); gl.viewport(0, 0, Math.ceil(W / 8), Math.ceil(H / 8)); gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
      clip(B[0] - 16 / q, B[1] - 16 / q, B[2] + 16 / q, B[3] + 16 / q, q / 8, this.h); gl.bindTexture(gl.TEXTURE_2D, ftex); gl.uniform1i(down.u.F, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindTexture(gl.TEXTURE_2D, gtex); gl.generateMipmap(gl.TEXTURE_2D);
      gl.useProgram(glow.p); gl.bindFramebuffer(gl.FRAMEBUFFER, lbo); gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); clip(B[0] - PAD, B[1] - PAD, B[2] + PAD, B[3] + PAD, q / 8, this.h); gl.uniform1i(glow.u.G, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, gtex); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, ltex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ftex);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); clip(B[0] - PAD, B[1] - PAD, B[2] + PAD, B[3] + PAD, q, this.h); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(comp.p); gl.uniform1i(comp.u.G, 2); gl.uniform1i(comp.u.L, 3);
      gl.uniform1i(comp.u.F, 0); gl.uniform1i(comp.u.M, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, maskTex); gl.activeTexture(gl.TEXTURE0);
      gl.uniform3fv(comp.u.pal, colors); gl.uniform1f(comp.u.cap, cap); gl.uniform3f(comp.u.floor_, low[0], low[1], low[2] ?? 0); gl.uniform3f(comp.u.pen, low[3] ?? 0, low[4] ?? 0, low[5] ?? 0); gl.uniform4f(comp.u.view, view[0], view[1], view[2], view[3]); gl.uniform2f(comp.u.size, this.w, this.h); gl.uniform1f(comp.u.tall, view[4]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      count = 0;
    },
  };
}

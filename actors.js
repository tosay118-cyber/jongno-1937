/* Hand-inked figures. Each joint is posed in pelvis space, with feet and fists
   as end effectors, so a strike can pivot around the planted foot. */
(() => {
  'use strict';
  const ink = '#161517', chalk = '#fff1cf', shade = '#9c907d';
  const cloths = {
    // sleeve, shadow, shine, trousers, crease, shoulder width
    hero:   ['#f0dfbf','#a59685','#fff6db','#28282e','#514e50',1.02],
    cap:    ['#a96831','#5c3727','#e5a052','#433631','#74513b',.99],
    vest:   ['#cec1a2','#74685b','#f5dfbd','#332625','#594437',1.23],
    suit:   ['#222b38','#10141b','#4d5c6a','#232732','#47515f',1.12],
    vendor: ['#9d927b','#594e46','#ced1bc','#383331','#635348',1.11],
    press:  ['#edcf9e','#ac8163','#fff0c9','#3c4b47','#687368',.83],
    worker: ['#7c8a83','#48524e','#b6b9a4','#5c4737','#96744f',1.07]
  };
  const paths = new Map();
  function path(s) {
    let p = paths.get(s);
    if (!p) { p = new Path2D(s); paths.set(s,p); }
    return p;
  }
  const { PI,sin,cos,atan2,hypot,min,max,sqrt } = Math;
  const mix = (a,b,t) => a+(b-a)*t;
  function smooth(a,b,t) {
    const x = max(0,min(1,(t-a)/(b-a)));
    return x*x*(3-2*x);
  }
  // For short targets, keep the elbow or knee on the designated bend side.
  function joint([x,y],[u,v],r,s,bend) {
    const dx=u-x, dy=v-y, d=max(1,hypot(dx,dy));
    const m=min(d,(r*r-s*s+d*d)/(2*d)), n=sqrt(max(0,r*r-m*m))*bend;
    return [x+(dx*m-dy*n)/d, y+(dy*m+dx*n)/d];
  }
  window.drawActor = function drawActor(c,a,time=0) {
    const who=a.kind||'hero', hero=who==='hero', cap=who==='cap', vest=who==='vest',
      suit=who==='suit', vendor=who==='vendor', press=who==='press', worker=who==='worker',
      civ=vendor||press||worker;
    const [cloth,fold,light,pants,crease,bulk]=cloths[who]||cloths.hero;
    const skin=press?'#f5c5a0':vest||worker?'#c58051':vendor?'#d79e6b':'#e8ac79',
      sun=press?'#ffe1bb':vest||worker?'#e9aa74':'#ffce96',
      dusk=vest||worker?'#743c2c':'#9f5437', hair=vendor?'#4d4540':'#19181b';
    const scale=a.scale??1, pose=a.pose||'idle', t=max(0,min(1,a.t||0));
    const walk=pose==='walk', run=pose==='run', move=walk||run, calm=civ||pose==='talk',
      guard=pose==='guard', dodge=pose==='dodge', hurt=pose==='hurt', down=pose==='down',
      jab=pose==='jab', cross=pose==='cross', kick=pose==='kick', upper=pose==='special',
      wind=pose==='wind', strike=jab||cross||kick||upper;
    const q=t*PI*2, phase=time*3.5+(cap?1.8:vest?3.7:suit?2.3:0),
      breath=sin(phase), hit=smooth(.12,.4,t)*(1-smooth(.46,.97,t)),
      load=(hero?smooth(0,.13,t):1)*(1-smooth(.13,.32,t)), fall=down?smooth(.02,.83,t):0;
    const P=(s,fill,w=0,edge=ink)=>{
      const p=path(s);
      if(fill){ c.fillStyle=fill;c.fill(p); }
      if(w){ c.lineWidth=w;c.strokeStyle=edge;c.stroke(p); }
    };
    const L=(s,w=1,color=ink)=>P(s,null,w,color);
    const at=(x,y,angle=0,sx=1,sy=1)=>{
      c.save();c.translate(x,y);if(angle)c.rotate(angle);if(sx!==1||sy!==1)c.scale(sx,sy);
    };
    const end=()=>c.restore();
    function segment(A,B,h,w=1){
      const dx=B[0]-A[0],dy=B[1]-A[1];
      at(...A,atan2(-dx,dy),w,hypot(dx,dy)/h);
    }
    at(a.x||0,a.y||0,0,(a.dir||1)*scale,scale);
    c.lineJoin='round'; c.lineCap='round';
    let H=calm?105:99, X=0, lean=calm?.025:.15, chin=.03, twist=0;
    let back=[calm?-14:-42, -10,0], front=[calm?13:34,-10,0];
    let near=[27,-51], far=[56,-58], reach=0;
    if(move){
      const s=sin(q), v=cos(q), size=run?43:press?20:30;
      H=(run?92:102)+cos(2*q)*(run?4:2);
      lean=run?.34:.105;
      for(const i of [-1,1]){
        const lift=max(0,v*i);
        const foot=[size*s*i-(run?8:4)-lift*(run?22:2),-10-lift*(run?38:13),lift*(run?.85:.38)*(1-i*s)];
        if(i<0)back=foot;else front=foot;
      }
    } else if(calm){
      if(vendor){ lean=.11;H=100; }
      if(worker)lean=.07;
      near=press?[21,-22]:vendor?[17,-13]:[-9,6];
      far=press?[29,-18]:[25,4];
      if(pose==='talk'){
        chin+=.05*sin(phase*1.45);
        far=[52+6*breath,-32+7*cos(phase)];
      }
    } else if(guard||dodge){
      const f=guard?1:smooth(0,.21,t)*(1-smooth(.61,1,t));
      H-=(guard?9:31)*f;
      X-=(guard?3:15)*f;
      lean+=(guard?.12:.55)*f;chin+=.19*f;
      near=[27+f*(guard?15:23),-51-f*(guard?20:2)];
      far=[56,-58-f*(guard?20:1)];back[0]+=X;
    } else if(wind) {
      const f=.55+.45*smooth(0,.76,t);
      H-=10*f;lean-=.29*f;X-=9*f;
      near=[-18*f,-30];far=[48,-47];chin+=.18;
      back[0]-=8;
    } else if(hurt||down){
      const f=down?1:1-smooth(.25,.95,t);
      lean-=.48*f; H-=6*f; chin-=.48*f;
      near=[-19,-4];far=[55,-29];X-=10*f;
      if(down){
        lean=mix(lean,-.055,fall);chin=mix(chin,.12,fall);
        H=mix(H,23,fall)+6*sin(PI*smooth(.8,1,t));
        X-=29*fall;near=[-9,16];far=[19,-11];
        back=[mix(-42,38,fall),-10-11*sin(PI*fall),.85*fall];
        front=[mix(34,52,fall),-10-19*fall-18*sin(PI*fall),1.32*fall];
      }
    } else if(strike){
      const b=hit;
      X=(jab?9:kick?28:18)*b-7*load;
      H+=(kick?7:upper?6:-2)*b-(upper?24:7)*load;
      lean+=(kick?-.45:upper?.09:cross?.25:.12)*b-.16*load;
      chin+=(upper?-.2:.09)*b;
      back[0]+=b*(kick?58:10);
      front[0]+=b*(kick?0:10);
      if(kick){
        const chamber=smooth(0,.23,t)*(1-smooth(.66,.98,t));
        front=[34+29*chamber+66*b,-10-46*chamber-79*b,-1.16*b];
        near=[27-56*b,-51+25*b]; far=[56-30*b,-58-12*b];
      } else {
        twist=(cross||upper)?b:0;
        if(jab) {
          far=[56+36*b-12*load,-58-7*b];near=[25,-56];
        } else {
          near=[27+(upper?79:72)*b-43*load,-51+(upper?-41:0)*b+26*load];
          far=[56-44*b,-57+3*b];
        }
        reach=b;
      }
    } else if (suit) {
      H=103;lean=.025;chin=-.035;
      back[0]=-33;front[0]=29;
      near=[16,-30];far=[46,-65];
    } else if (cap) {
      H=94+2*cos(phase*1.6);lean=.21;chin=.055;
      X=3*cos(phase);near=[29,-60];far=[71+3*breath,-42];
    } else if (vest) {
      H=96;back[0]=-47;front[0]=40;lean=.22;
      near=[13,-30];far=[60,-38];chin=.1;
    } else {
      X=2.2*cos(phase*.72);chin+=.021*sin(phase*.72);
      far[0]+=2.6*cos(phase*1.2);
    }
    if(!move&&!down){
      H+=1.6*breath;
      lean+=.013*cos(phase);
      near[1]+=1.6*cos(phase);far[1]-=2*breath;
    }
    const rotation=fall*PI*.5;
    at(X,-H,-rotation);
    for(const foot of [front,back]){
      const dx=foot[0]-X,dy=foot[1]+H;
      foot[0]=cos(rotation)*dx-sin(rotation)*dy;
      foot[1]=sin(rotation)*dx+cos(rotation)*dy;
    }
    const bodyPoint=(x,y)=>[cos(lean)*x*bulk-sin(lean)*y,sin(lean)*x*bulk+cos(lean)*y];
    const shoulder=(i)=>bodyPoint((move?9:(14-28*twist))*i,-56);
    const thighWidth=vest?1.11:press?.72:1;
    function leg(farSide,foot) {
      const i=farSide?1:-1;
      const A=[i*8,-2], B=foot, K=joint(A,B,50,48,-1);
      const col=farSide?(press?dusk:'#1c1b20'):press?skin:pants;
      const foldColor=farSide?pants:crease;
      // Pocket, thigh and knee.
      segment(A,K,50,thighWidth);
      P('M-12 -5 Q-9 -13 7 -9 L13 -4 13 17 11 34 13 43 8 55 -10 54 -10 45 -14 38 -12 35 -15 13Z',col,2.5);
      P('M-12 4 L-3 -7 8 -6 -4 11 -2 9 -6 37 1 23 -1 36 10 33 -6 43 -1 47 -10 45 -9 39Z',ink);
      P('M10 1 L11 19 6 33 6 13 -1 16Z M9 36 L6 43 -5 46Z',foldColor);
      L('M-7 10 L2 2 M-4 42 L5 36',1.2,foldColor);
      end();
      // Wingtip shoe.
      at(B[0],B[1],foot[2],press?.82:1,1);
      P('M-8 -7 L6 -6 13 1 Q24 1 23 8 L16 9 5 9 0 7 -1 9 -8 9Z','#201e21',2.4);
      P('M-7 -2 L3 -5 9 1 0 -1 -5 5Z M8 4 Q16 0 21 5 L17 4Z','#695a51');
      L('M-7 6 L2 5 10 7 22 6',1.4);
      if(suit||hero)L('M12 3 L17 3 M2 0 L4 -1',1,'#c4ae8c');
      end();
      segment(K,B,48,thighWidth);
      if(press){
        P('M-7 -4 Q-13 12 -5 45 L6 46 7 7 6 -5Z',col,2);
        P('M-8 0 L2 17 -2 42 -6 39Z',dusk);
      } else {
        P('M-10 -4 L8 -5 10 5 8 10 9 18 7 34 11 41 9 47 -10 47 -11 42 -8 38 -10 35 -9 20 -12 6Z',col,2.3);
        P('M-10 -2 L1 -6 8 -4 -3 4 5 6 -4 9 -7 29 -10 20Z M-7 38 L5 35 -6 41 6 44 -9 45Z',ink);
        P('M6 1 L6 5 -4 7Z M7 8 L6 27 3 37 2 13 -5 17Z M7 38 L9 42 -3 41Z',foldColor);
        if(worker)P('M-10 40 L10 40 10 46 -10 46Z','#9e8a68',1.5);
      }
      end();
    }
    function hand(isFar,punching) {
      if(isFar&&pose==='talk'){
        P('M-8 -5 L-2 -6 3 -11 Q6 -11 4 -6 L2 -3 14 -2 16 1 10 6 3 7 -7 5Z',hero?chalk:suit?'#423838':skin,1.9);
        L('M2 1 L13 1 M6 4 L11 4 M-4 -2 L-2 3',1.1,hero?shade:suit?ink:dusk);
        return;
      }
      const bare = hero?'#e7cfaa':suit?'#423838':skin;
      const hi=hero?chalk:suit?'#715448':sun, lo=hero?shade:suit?ink:dusk;
      P('M-6 -6 L-2 -10 6 -11 10 -9 12 -5 12 1 9 7 5 9 -4 7 -8 4Z',bare,2.3);
      P('M-7 -1 L0 3 9 1 7 7 -2 7 -6 4Z',lo);
      P('M-4 -6 L-1 -9 6 -10 9 -8 1 -7 -2 -4Z',hi);
      if(civ&&!punching) L('M2 2 L8 2 M1 5 L7 5',1.1,dusk);
      else {
        L('M9 -4 L11 -5 M6 -1 L11 -2 M5 2 L10 1 M-1 -7 L1 -2',1.35);
        P('M-4 1 L2 -2 7 -1 5 3 -2 5 -5 4',bare,1.45);
      }
      if(hero) L('M-5 -6 L-4 5 M-2 -9 L-1 0 M1 -9 L3 -3',1.05,'#826e5b');
    }
    function arm(isFar) {
      const A=shoulder(isFar?1:-1);
      let F=isFar?far:near;
      const active=(isFar?jab:(cross||upper));
      const lax=move||calm||down||hurt||wind&&!isFar||kick&&!isFar;
      let E;
      if(move){
        // Swing opposite the stride, leading with the elbow on the backswing.
        const swing=sin(q)*(isFar?-1:1);
        const u=run?-.27+1.13*swing:-.19+.55*swing;
        const v=u+(run?1.63+.18*swing:.37+.13*swing);
        E=[A[0]+35*sin(u),A[1]+35*cos(u)];
        F=[E[0]+33*sin(v),E[1]+33*cos(v)];
      } else E=joint(A,F,35,35,1);
      if(active){
        const finish=[mix(A[0],F[0],.51),mix(A[1],F[1],.51)+(upper?12:2)];
        E=[mix(E[0],finish[0],reach),mix(E[1],finish[1],reach)];
      }
      const sleeve=cap||suit||vendor, w=press?.76:vest?1.18:1;
      const hue=isFar?fold:cloth;
      segment(A,E,35,w);
      P('M-10 3 Q-10 -11 0 -11 Q9 -10 10 0 L10 10 8 15 11 22 9 28 10 32 5 39 -9 37 -9 31 -12 27 -10 20 -12 13Z',hue,2.4);
      P('M-9 -2 L-2 -8 -6 2 -4 12 3 6 -6 19 6 15 -3 22 -4 28 -9 25 -8 20 -11 13Z',isFar?ink:fold);
      P('M1 -9 Q8 -8 8 3 L6 12 4 -2 -2 -5Z M8 16 L9 20 1 22Z',isFar?cloth:light);
      L('M-10 22 L-3 26 4 25 M-8 17 L-5 16',1.45);
      if(!sleeve) {
        P('M-11 26 L2 29 10 25 11 32 5 36 -10 34Z',isFar?fold:light,1.8);
        L('M-8 31 L5 32',1,fold);
      }
      end();
      segment(E,F,35,w);
      if(sleeve){
        P('M-9 0 L-3 -5 8 -4 9 4 7 10 9 22 8 29 -7 31 -9 25 -8 15 -10 12Z',hue,2.1);
        P('M-8 2 L6 -1 -5 7 4 9 -4 12 -3 27 -7 26Z',isFar?ink:fold);
        P('M6 4 L7 20 3 25 3 10Z',isFar?cloth:light);
        P('M-7 28 L8 26 8 31 -7 34Z',suit?chalk:hue,1.7);
        if(suit)L('M-5 22 L-5 23 M-5 25 L-5 26',1.4,'#d1b779');
      }else{
        P('M-8 -1 Q0 -5 8 -1 L9 7 7 27 6 34 -6 33 -8 17 -10 8Z',isFar?dusk:skin,2.25);
        P('M-8 -1 L0 1 -5 8 1 20 -4 26 -9 9Z',isFar?'#66382c':dusk);
        P('M5 2 L8 4 4 17 2 9Z',isFar?skin:sun);
        if(hero) {
          P('M-8 12 L8 16 7 33 -7 32Z',isFar?'#c6b399':'#f7eacf',1.8);
          L('M-7 16 L6 19 -7 22 6 24 -6 27 6 29',1.1,'#786453');
          P('M-7 17 L-3 23 -2 31 -6 31Z',shade);
        }
      }
      end();
      const angle=isFar&&pose==='talk'?-.22:atan2(F[1]-E[1],F[0]-E[0]);
      at(F[0],F[1],active?mix(angle,upper?-.77:0,reach):angle,lax&&civ?.7:w*.98,civ?.68:w*.98);
      hand(isFar,active);end();
    }
    function torso(){
      // Shirt, half-shadow, waist creases and soft collar.
      P('M-16 5 L-16 -6 -20 -11 -18 -17 -21 -33 -25 -51 -19 -62 -5 -68 8 -67 18 -64 25 -52 24 -39 18 -23 19 -17 17 -8 18 4Z',cloth,2.8);
      P('M-17 -59 L-9 -52 -13 -38 5 -26 -8 -32 -4 -24 11 -17 -1 -19 4 -11 -12 -17 0 -8 -16 -9 -18 -15 -16 -24 -20 -34Z',fold);
      P('M-7 -55 L11 -54 19 -45 12 -47 10 -37 -1 -38Z M12 -32 L22 -41 17 -28 18 -21Z',light);
      L('M-12 -20 L-1 -14 M-10 -27 L-2 -23 M15 -29 L10 -25',1.4,fold);
      const tx=7-12*twist;
      at(tx,0);
      L('M0 -56 L2 -12',1,fold);
      if(hero||suit||press){
        const tie=suit?'#bc3726':press?'#923120':'#252328';
        if(suit)P('M-13 -64 L11 -65 2 -22Z',chalk,1.8);
        const flutter=sin(phase)*1.4-(move?10:0)-(strike?16*hit:0);
        at(0,-58,flutter*.019);
        P('M-5 0 L5 0 2 7 5 38 0 45 -4 37 -2 7Z',tie,1.6);
        P('M-2 1 L3 1 0 5Z M0 12 L3 32 1 35Z',suit?'#f2693d':'#615454');
        end();
      }
      end();
      P('M-16 -7 L17 -9 18 5 13 12 -8 12 -17 7Z',pants,2.1);
      P('M-15 -9 L17 -10 18 -4 -15 -3Z',ink,1.4);
      P('M3 -9 L10 -9 10 -4 3 -4Z','#c89958',1.35);
      if(hero) {
        P('M-14 -62 L-9 -65 -6 -47 -5 -24 -7 -7 -13 -6 -11 -28Z M15 -64 L20 -61 22 -49 17 -10 12 -10 17 -50Z','#352a25',1.3);
        L('M-12 -59 L-9 -34 -10 -12 M18 -59 L20 -50 16 -16',1,'#907155');
        P('M-13 -21 L-6 -22 -6 -17 -13 -16Z M13 -21 L19 -22 19 -18 13 -17Z','#b58b53',1.15);
      }
      if(cap||suit||vest){
        const coat=vest?'#8e3026':cloth, seam=vest?'#521b1d':fold, shine=vest?'#c45237':light;
        P('M-18 -62 L-6 -67 7 -35 13 -65 21 -61 23 -42 17 -22 18 -11 23 8 12 10 8 4 4 12 -23 12 -18 -11 -20 -29 -24 -46Z',coat,2.1);
        P('M-15 -53 L-4 -34 3 -25 -7 -30 -4 -25 5 -19 -14 -23 -4 -16 -14 -15 -4 -9 -14 -8 -11 8 -21 10 -16 -12Z M12 2 L13 -21 16 -25 17 -12 21 6Z',seam);
        if(!vest){
          P('M-15 -61 L-7 -68 7 -29 -10 -48 -5 -49Z M13 -66 L19 -59 15 -51 20 -51 8 -30Z',shine,1.8);
          P('M-14 -15 L-2 -16 -3 -12 -14 -11Z',coat,1.5);
          if(suit)P('M12 -38 L17 -43 20 -42 19 -38Z','#db5041');
        } else L('M-7 -63 L7 -34 13 -63 M-8 -19 L-1 -20',2,shine);
        L('M7 -30 L9 4',1.5);
        L('M5 -24 L5 -23 M6 -13 L6 -12 M6 -3 L6 -2',2.4,'#d8ad67');
      }
      if(vendor||worker){
        P('M-7 -63 L-1 -45 11 -58 17 -62 22 -50 13 -51 1 -38 -9 -54Z',worker?'#344e53':'#ccc1a3',1.7);
        if(vendor){
          P('M-12 -65 L-8 -64 -4 -44 16 -44 16 -62 19 -60 21 -43 17 -14 23 37 -13 38 -11 -24Z','#d8c9a8',2.3);
          P('M-9 -39 L-3 -32 -6 -16 9 -19 -2 -12 4 19 -9 33Z','#a18e74');
          L('M-1 -5 L17 -6 16 9 0 11Z',1.5,'#605349');
        }
      }
      if(press){
        P('M-10 -64 L7 -60 0 -48 -2 -55 -12 -55Z M12 -65 L19 -57 14 -52 6 -59Z','#962f25',1.75);
        L('M-11 -61 L4 -28 19 -61',2.6);
        P('M-10 -36 L-7 -41 2 -41 5 -37 17 -36 17 -21 -10 -21Z','#27262a',1.8);
        P('M-8 -34 L16 -34 16 -29 -8 -29Z','#aa8463');
        P('M10 -29 A6 6 0 1 1 -2 -29 A6 6 0 1 1 10 -29Z','#587076',2.2);
        L('M2 -31 L4 -32',2,chalk);
      }
      if(hero||suit||cap||vest) {
        const collar=suit||vest?chalk:light;
        at(tx-7,0);
        P('M-6 -68 L7 -60 0 -51 -10 -63Z M11 -69 L7 -60 13 -54 15 -64Z',collar,1.65);
        end();
      }
    }
    function head() {
      if(press) P('M-15 -10 Q-19 11 -22 15 L-12 22 9 21 Q19 15 15 -9Z',hair,2.3);
      // Cheek, jaw and a clipped profile.
      P(vest?
        'M-15 -9 L-3 -16 13 -12 16 -6 16 0 20 5 16 6 15 14 12 18 2 18 -8 13 -14 6Z':
        'M-14 -8 L-5 -15 11 -12 15 -8 15 -3 14 0 18 5 15 6 15 10 13 15 9 17 4 16 -7 10 -13 4Z',skin,2.2);
      P('M-12 -8 L6 -12 12 -8 4 -6 8 -4 -2 1 3 8 1 12 8 16 -7 10 -12 1Z',dusk);
      P('M4 1 L12 0 10 3 6 5 1 5Z M11 -10 L14 -7 13 -5 8 -6Z M11 6 L14 6 13 9 8 9Z M6 12 L13 12 11 15 8 15Z',sun);
      if(!press) {
        P('M4 5 L11 3 6 6 8 9 3 8Z M13 -1 L13 4 17 5 11 6Z',dusk);
        L('M-3 7 L1 10 M-2 5 L2 8',.8,'#723b2b');
      }
      // Hair, ear and brow.
      if(press){
        P('M-19 4 Q-21 -19 -4 -20 Q12 -23 17 -13 Q20 -7 15 -5 L10 -10 Q6 -4 -6 0 L-7 11 -12 17 -19 15Z',hair,2.1);
        P('M-17 -5 Q-15 -16 -4 -17 L-9 -14 Q0 -19 9 -15 Q-2 -15 -10 -7 L-9 -11Z M-16 8 L-12 -2 -13 9Z','#625155');
      } else if(vest){
        P('M-14 7 L-18 -6 -10 -15 1 -18 13 -15 15 -10 3 -12 -6 -7 -7 0Z',hair,2);
        P('M-13 -8 L-9 -13 4 -16 -5 -12Z','#62544c');
        L('M-15 -3 L-12 -6 M-12 -3 L-9 -6 M-6 -9 L-2 -11',1,'#926b52');
      } else if(hero){
        P('M-12 9 L-18 4 -15 4 -21 -7 -17 -5 -21 -12 -14 -12 -16 -17 -9 -15 -5 -21 -4 -18 Q14 -26 17 -16 L21 -13 16 -12 Q21 -6 15 -3 L12 -10 6 -13 Q2 -8 -6 -7 L-6 -1 -9 3 -10 8Z',hair,2.3);
        P('M-17 -10 L-7 -12 1 -18 -3 -13 Q6 -21 14 -16 Q9 -17 0 -11 L5 -12 -5 -8Z M-15 -7 L-9 -5 -11 -2Z','#535057');
        L('M-12 -14 L-7 -14 -4 -18 M4 -17 L9 -18',1.15,'#937c68');
        P('M4 -13 Q12 -11 7 -4 L8 -9 1 -9Z',hair,.7);
      } else if(suit){
        P('M-13 8 Q-20 -1 -17 -12 L-11 -11 Q3 -23 16 -17 Q21 -13 14 -8 L9 -12 -6 -9 -5 1 -10 2Z',hair,2.3);
        P('M-13 -9 Q4 -19 13 -16 L3 -15 7 -14 -9 -11Z M-14 -6 L-8 -9 -9 -6Z','#4e535d');
        L('M-12 -11 Q2 -18 7 -18',1.3,'#9f8f82');
      } else {
        P('M-12 8 L-18 1 -19 -9 Q-9 -22 9 -15 L15 -10 4 -10 -5 -5 -6 3Z',hair,2);
        if(vendor)P('M-17 -5 Q-13 -16 6 -15 L-7 -10 -9 -4 -9 0Z','#b7aa98');
      }
      if(vendor) {
        L('M3 -7 L11 -9 M2 -9 L9 -11 M-1 1 L3 2 M3 3 L-1 4 M8 6 L6 9',.9,dusk);
        P('M5 8 Q10 4 16 7 L16 10 12 8 9 10 4 10Z','#524439',1);
      }
      P('M-6 0 Q-11 -5 -13 1 Q-12 7 -7 7 L-5 5',skin,1.45);
      L('M-10 2 Q-10 0 -7 2 L-8 4',1.1,dusk);
      if(press) P('M-9 6 L-6 6 -6 10 -9 10Z',chalk,1);
      if(hurt||down||((calm||pose==='idle')&&cos(.45*phase+1.5)>.997)) {
        L('M6 -3 L11 -1 5 0',1.7);
      } else {
        P('M4 -2 L13 -2 11 1 7 1Z',chalk,1.15);
        L('M11 -1 L11 0',2.4);
        P(civ?'M2 -4 Q7 -8 13 -5 L11 -4 7 -5Z':'M1 -6 L7 -6 14 -3 13 -1 7 -3 2 -3Z',ink,.85);
        L('M10.3 -.7 L10.6 -.7',.8,chalk);
      }
      if(vest)L('M7 -8 L4 3 M4 4 L3 6',1.6,'#832d25');
      if(press)P('M9 9 L12 8 15 9 12 11Z','#ac3d30',.8);
      else if(pose==='talk'&&sin(phase*5)>-.2||hurt||down){
        P('M7 9 L15 8 14 12 9 11Z',ink,1.2);
        L('M9 9 L13 9',1.1,chalk);
      }else L('M8 10 L11 9 15 9',1.35);
      if(!press)L('M10 12 L13 12',.85,dusk);
      if(suit)P('M8 6 L15 6 16 8 11 7 8 8Z',hair,.6);
      if(cap) {
        P('M-17 -2 L-21 -9 Q-6 -25 8 -18 L20 -12 24 -9 2 -8 -8 -4Z','#946137',2.5);
        P('M-18 -8 L-7 -16 3 -17 -5 -15 -8 -10 7 -18 20 -12 12 -13 -1 -10Z','#d49c5b');
        P('M-17 -2 L-14 -6 5 -10 21 -11 28 -8 10 -6 -3 -5Z','#473029',1.9);
        L('M5 -8 L19 -9 24 -8',1,'#cb966b');
      }
      if(worker){
        P('M-18 -5 L-23 -4 -26 14 -18 7 -17 -1 15 -7 15 -13 -6 -11 -17 -12Z','#e4d3ab',1.9);
        L('M-17 -7 L7 -10 M-19 -4 L-22 4',1.2,'#8a836e');
      }
      if(hero)L('M4 3 L3 5 M6 3 L5 5',1.1,'#a12e1b');
    }
    leg(true,front);
    leg(false,back);
    if(press) {
      at(0,0,move?-.08*sin(q):0,move?1.25:1,1);
      P('M-17 -8 L16 -8 23 14 26 58 Q7 66 -27 59 L-23 14Z',pants,2.3);
      P('M-14 2 L-19 55 -9 60 -1 18 -2 53 8 56 13 6 19 58 23 56 18 5Z',crease);
      L('M-10 11 L-15 57 M4 16 L5 53',1.6);
      end();
    }
    arm(true);
    at(0,0,lean,bulk,1);
    torso();
    P('M-7 -77 L7 -81 10 -65 7 -60 -7 -67Z',skin,2);
    P('M-6 -77 L8 -74 9 -66 2 -67 4 -64 -5 -68Z',dusk);
    end();
    const neck=bodyPoint(2,-85);
    at(neck[0],neck[1],chin+.34*lean,vest?1.1:1,1);
    head();
    end();
    arm(false);
    end();end();
  };
})();

(() => {
  'use strict';
  const {min,max,round,abs,sign,ceil} = Math;
  const sound = name => window.foley?.play(name);
  const reach = {jab:111, cross:128, kick:152, special:135};
  const lock = new Set(['jab','cross','kick','special','wind','dodge','hurt','down']);
  const dist = (a,b) => abs(a.x-b.x);
  const decay = (t,dt) => max(0,t-dt);
  const free = a => !lock.has(a.pose);
  const face = (a,b) => { a.dir = sign(b.x-a.x) || a.dir || 1; };
  window.createFight = function({hero:h, enemies, lo, hi, power=1, gain=1, difficulty=1, onEvent=()=>{}}) {
    const actors=[h,...enemies], speed=.7+.3*difficulty;
    const states=new Map();
    for (const [i,a] of actors.entries()) {
      Object.assign(a,{pose:a.hp>0?'idle':'down',t:a.hp>0?0:1,wind:false,tele:0,flash:0,enraged:false});
      states.set(a,{vx:0, cycle:0, duration:.45, inv:0, turn:0, delay:.28+i*.14, hit:false});
    }
    h.rage=min(100,max(0,h.rage||0));
    h.combo=h.dodgeCd=0;
    let result='', chain=0, chainTime=0, comboTime=0, deflect=0, guardCd=0, guardTap=0;
    let next='', buffer=0, beat=.28, foot=0;
    const state = a => states.get(a);
    const move = (a,dx) => { a.x=max(lo,min(hi,a.x+dx)); };
    const energy = n => { h.rage=min(100,h.rage+round(n*gain)); };
    function nearest() {
      let best;
      for (const b of enemies) if (b.hp>0 && (!best || dist(b,h)<dist(best,h))) best=b;
      return best;
    }
    function start(a,pose,duration,damage=0,lunge=0) {
      a.pose=pose;
      a.wind=pose==='wind';
      a.t=a.tele=0;
      Object.assign(state(a),{duration,damage,lunge,hit:false});
    }
    function walk(a,dx,dt,run=false) {
      const s=state(a);
      if (!dx) { a.pose='idle';a.t=0;return; }
      move(a,dx*dt);
      a.pose=run?'run':'walk';
      const prev=s.cycle;
      a.t=s.cycle=(prev+dx*dt/(run?180:123)+1)%1;
      if (a===h && !foot) { foot=run?.225:.252; sound('step'); }
    }
    function damage(a,n,impulse,stun,armored=false) {
      const s=state(a);
      n=min(a.hp,max(1,round(n)));
      a.hp-=n;
      a.flash=1;
      s.vx=impulse*(armored?.14:1);
      if (a!==h) { h.combo++; comboTime=1.42; }
      if (!a.hp) start(a,'down',.49);
      else if (!armored) start(a,'hurt',stun);
      onEvent('hit',a,n);
      if (!a.hp) {
        onEvent('ko',a,0);
        sound('down');
      } else if (a.kind==='suit' && !a.enraged && a.hp<=a.max*.5) {
        a.enraged=true;
        s.delay=min(s.delay,.18);
        onEvent('rage',a,0);
        sound('bell');
      }
    }
    function impact(a) {
      const s=state(a), pose=a.pose, range=reach[pose]*(a.scale||1);
      if (a===h) {
        const superHit=pose==='special', heavy=pose==='kick'||s.damage>=19;
        let count=0;
        for (const b of enemies) {
          if (!b.hp) continue;
          const dx=(b.x-h.x)*h.dir;
          if (superHit ? abs(dx)>207 : dx<0 || dx>range+25) continue;
          const boss=b.kind==='suit', tough=b.kind==='vest'||boss;
          const braced=!superHit && (b.wind ? tough||b.tele>.76 : !!reach[b.pose] && (tough||b.t<.42));
          const reduction=braced ? boss ? .59 : .78 : 1;
          const knock=superHit?1220:heavy?615:164;
          damage(b,s.damage*power*reduction, (sign(dx)||1)*h.dir*knock, superHit?.56:heavy?.29:.17,braced);
          if (!superHit) energy(heavy?14:10);
          count++;
        }
        if (count) sound(heavy?'kick':'punch');
        else chain=0;
        return;
      }
      if (state(h).inv>0 || dist(h,a)>range+24 || (h.x-a.x)*a.dir<0) return;
      face(h,a);
      if (h.pose==='guard') {
        if (deflect>0) {
          deflect=0;
          sound('parry');
          onEvent('parry',h,0);
          energy(24);
          damage(a,power*18,-a.dir*520,.61);
          s.delay=.35;
          state(h).inv=.32;
        } else {
          energy(5);
          onEvent('guard',h,0);
          sound('block');
          damage(h,s.damage*.16,a.dir*1450,0,true);
        }
      } else {
        h.combo=chain=0;
        energy(s.damage*.76);
        sound(pose==='kick'||pose==='special'?'kick':'punch');
        damage(h,s.damage,a.dir*(pose==='jab'?370:630),.24);
        state(h).inv=.45;
      }
    }
    function advance(a,dt) {
      const s=state(a), from=a.t, pose=a.pose;
      a.t=min(1,from+dt/s.duration);
      if (pose==='down') return;
      if (pose==='wind') {
        a.tele=a.t;
        if (a.t===1) {
          start(a,s.action,s.length,s.damage,s.lunge);
          sound('swing');
        }
        return;
      }
      if (s.lunge) {
        const end=pose==='dodge'?.87:.42;
        const sweep=t=>1-Math.pow(max(0,1-t/end),2);
        move(a,(sweep(a.t)-sweep(from))*s.lunge);
      }
      if (reach[pose] && !s.hit && a.t>=.4) {
        s.hit=true;
        impact(a);
      }
      if (a.t>=1 && a.pose===pose) {
        if (a!==h && reach[pose]) {
          s.delay=(a.kind==='suit'?(a.enraged?.17:.32):.63)/speed;
          beat=.09;
        }
        start(a,'idle',1);
      }
    }
    function control(dt,held,pressed) {
      const b=nearest();
      if (!b) return;
      const axis=(held.right?1:0)-(held.left?1:0);
      const s=state(h);
      if (pressed.special && h.rage<100) onEvent('empty',h,0);
      const intent=pressed.special&&h.rage>=100?'special':pressed.dodge&&!h.dodgeCd?'dodge':
        pressed.kick?'kick':pressed.punch?'punch':'';
      if (pressed.guard) guardTap=.29;
      if (intent) { next=intent;buffer=intent==='special'?.33:.245;guardTap=0; }
      if (!buffer) next='';
      // After contact, defense can cut short the recovery of ordinary attacks.
      const cancel=reach[h.pose] && h.pose!=='special' && h.t>=.52;
      if (!free(h) && !(cancel && (held.guard||guardTap||next==='dodge'||next==='special'))) {
        advance(h,dt);
        return;
      }
      face(h,b);
      if (next==='special' && h.rage>=100) {
        h.rage=0;
        s.inv=.79;
        start(h,'special',.705,54,h.dir*min(147,max(0,dist(h,b)-83)));
        sound('special');
        onEvent('special',h,0);
      } else if (next==='dodge' && !h.dodgeCd) {
        h.dodgeCd=.73;
        s.inv=.324;
        start(h,'dodge',.36,0,(axis||-h.dir)*182);
        sound('dodge');
      } else if (held.guard||guardTap) {
        if (h.pose!=='guard' && !guardCd) {deflect=.29;guardCd=.52;}
        h.pose='guard'; h.t=0;
      } else if (next==='kick'||(!next && held.kick)) {
        start(h,'kick',.47,18,h.dir*min(36,max(0,dist(h,b)-115)));
        sound('swing');
        chain=0;
      } else if (next==='punch'||held.punch) {
        const lunge=min(49,max(0,dist(h,b)-96));
        start(h,['jab','cross','cross'][chain],[.275,.333,.443][chain],[11,14,21][chain],h.dir*lunge);
        chain=(chain+1)%3;
        chainTime=.73;
        sound('swing');
      } else walk(h,axis*(held.run?405:240),dt,held.run);
      next='';
    }
    function opponent(a,dt) {
      const s=state(a);
      if (!free(a)) { advance(a,dt);return; }
      face(a,h);
      const boss=a.kind==='suit', heavy=a.kind==='vest';
      const leader=nearest()===a, d=dist(a,h);
      const pressure=speed*(a.enraged?1.18:1);
      const action=boss?['cross','kick','jab','special'][s.turn%4]:
        heavy?(s.turn%2?'kick':'cross'):(s.turn%3===1?'cross':'jab');
      const lunging=action==='special';
      const range=(reach[action]-5)*(a.scale||1)+(lunging?89:boss?35:18);
      if (leader && d<=range && !s.delay && !beat &&
          !enemies.some(b=>b!==a && (b.wind||reach[b.pose]))) {
        const wind=(boss?(lunging?.78:action==='jab'?.47:.61):heavy?.78:.61)/pressure;
        const harm=(boss?(lunging?26:action==='jab'?13:action==='kick'?20:17):heavy?15:9)*speed;
        const thrust=a.dir*min(lunging?135:boss?58:39,max(0,d-86));
        s.action=action;
        s.length=(boss?.375:heavy?.51:.412)/pressure;
        start(a,'wind',wind,harm,thrust);
        beat=wind+.12;
        s.turn++;
      } else {
        const target=leader?range-18:194;
        const rate=(boss?222:heavy?129:163)*pressure;
        const v=d>target+4?rate:(!leader && d<target-28?-.46*rate:0);
        walk(a,v*a.dir,dt);
      }
    }
    function tick(dt,held,pressed) {
      chainTime=decay(chainTime,dt);
      if (!chainTime) chain=0;
      comboTime=decay(comboTime,dt);
      if (!comboTime) h.combo=0;
      beat=decay(beat,dt); foot=decay(foot,dt);
      guardCd=decay(guardCd,dt); guardTap=decay(guardTap,dt); deflect=decay(deflect,dt);
      buffer=decay(buffer,dt); h.dodgeCd=decay(h.dodgeCd,dt);
      for (const a of actors) {
        const s=state(a);
        a.flash=decay(a.flash,dt*6.7);
        s.delay=decay(s.delay,dt);
        s.inv=decay(s.inv,dt);
        move(a,s.vx*dt);
        s.vx*=Math.exp(-10.9*dt);
      }
      control(dt,held,pressed);
      for (const b of enemies) if (h.hp>0) opponent(b,dt);
      if (!h.hp || !nearest()) {result=h.hp>0?'win':'loss';return;}
      // Push bodies apart, but allow the hero to roll through an attacker.
      for (let j=1;j<actors.length;j++) for (let i=0;i<j;i++) {
        const a=actors[i], b=actors[j];
        if (!a.hp||!b.hp||a.pose==='dodge') continue;
        const overlap=(i?76:70)-dist(a,b);
        if (overlap<=0) continue;
        const side=sign(b.x-a.x)||a.dir;
        move(b,side*overlap*(i?.5:.78));
        move(a,-side*max(0,(i?76:70)-dist(a,b)));
        move(b,side*max(0,(i?76:70)-dist(a,b)));
      }
    }
    return { step(dt,held={},pressed={}) {
      dt=min(.15,max(0,dt));
      const n=ceil(dt*100);
      for (let i=0;i<n&&!result;i++) tick(dt/n,held,i?{}:pressed);
      return result;
    }};
  };
})();

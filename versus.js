// Both fighters use the same moves. Times are integer frames at 120 Hz.
(() => {
  'use strict';
  const {abs, sign, min, max, floor, round} = Math;
  const clamp = (x,l,r) => min(r,max(l,x));
  const moves = {
    jab:     {pose:'jab',     frames:36, contact:15, reach:142, step:31, damage:9,  push:1.7, stun:14, gain:12},
    cross:   {pose:'cross',   frames:42, contact:17, reach:160, step:33, damage:12, push:2.3, stun:17, gain:14},
    heavy:   {pose:'cross',   frames:56, contact:23, reach:160, step:41, damage:17, push:5.8, stun:23, gain:17},
    kick:    {pose:'kick',    frames:59, contact:24, reach:185, step:27, damage:15, push:6.1, stun:22, gain:17},
    special: {pose:'special', frames:84, contact:34, reach:199, step:127,damage:34, push:9.5, stun:30, gain:0}
  };
  const counter = {damage:14,push:5.2,stun:28,gain:24};
  const punches = ['jab','cross','heavy'];
  const timers = ['buffer','guardTap','guardWait','deflect','evadeWait','safe','chainTime','comboTime','foot'];
  const buttons = ['guard','punch','kick','dodge','special'];

  window.createDuel = function({players,lo,hi,onEvent=()=>{}}) {
    let result='', clock=0, side=sign(players[1].x-players[0].x)||players[0].dir||1;
    const states = players.map((a,i) => {
      Object.assign(a,{dir:i?-side:side,pose:'idle',t:0,combo:0,flash:0,dodgeCd:0,
                       rage:clamp(a.rage||0,0,100),wind:false,tele:0,enraged:false});
      const s={a,action:'',age:0,duration:1,step:0,cycle:0,velocity:0,chain:0,next:'',pressed:{}};
      for (const key of timers) s[key]=0;
      return s;
    });
    const events=[];
    const emit=(name,s,n=0)=>events.push([name,s.a,n]);
    const gain=(s,n)=>{s.a.rage=min(100,s.a.rage+n);};
    function start(s,action,frames,step=0) {
      s.action=action;
      s.age=0;
      s.duration=frames;
      s.step=step;
      s.a.pose=moves[action]?.pose||action||'idle';
      s.a.t=0;
    }
    function control(s,dir,distance,held) {
      const {a,pressed:p}=s;
      for (const k of timers) if (s[k]) s[k]--;
      if (!s.chainTime) s.chain=0;
      if (!s.comboTime) a.combo=0;
      a.flash=max(0,a.flash-1/18);
      a.dodgeCd=s.evadeWait/120;
      if (p.special && a.rage<100) emit('empty',s);
      const intent=p.special&&a.rage>=100?'special':p.dodge&&!s.evadeWait?'dodge':
                   p.guard?'guard':p.kick?'kick':p.punch?'punch':'';
      if (intent) {
        s.next=intent;
        s.buffer=intent==='special'?29:19;
        s.guardTap=0;
      }
      if (!s.buffer) s.next='';
      if (s.action && s.age>=s.duration) start(s,'',1);

      // A late defensive input can cancel recovery, but never the startup or impact.
      const defensive=held.guard||s.next==='guard'||s.next==='dodge';
      const cancel=moves[s.action] && s.action!=='special' &&
                   s.age>=s.duration*.72 && defensive;
      let dx=s.velocity;
      s.velocity*=.91;
      if (!s.action||cancel) {
        a.dir=dir;
        const axis=Number(!!held.right)-Number(!!held.left);
        if (s.next==='dodge' && !s.evadeWait) {
          start(s,'dodge',44,(axis||-dir)*179);
          s.evadeWait=96;
          a.dodgeCd=.8;
          s.chain=0;
          emit('dodge',s);
        } else if ((held.guard||s.next==='guard'||s.guardTap) && s.next!=='special') {
          if (a.pose!=='guard'&&!s.guardWait) {s.deflect=22; s.guardWait=69;}
          if (s.next==='guard') s.guardTap=22;
          start(s,'',1);
          a.pose='guard';
        } else {
          const key=s.next||(held.kick?'kick':held.punch?'punch':'');
          if (key) {
            const action=key==='punch'?punches[s.chain]:key;
            const move=moves[action];
            const ideal=action==='kick'?122:99;
            start(s,action,move.frames,dir*clamp(distance-ideal,0,move.step));
            if (key!=='punch') s.chain=0;
            if (action==='special') {a.rage=0;emit('special',s);}
            else emit('swing',s);
          } else if (axis) {
            const step=axis*(held.run?405:240)/120;
            dx+=step;
            a.pose=held.run?'run':'walk';
            a.t=s.cycle=(1+s.cycle+step/(held.run?180:123))%1;
            if (!s.foot) {emit('step',s);s.foot=held.run?27:30;}
          } else {a.pose='idle';a.t=0;}
        }
        s.next='';
      }
      if (s.action) {
        s.age++;
        a.t=s.age/s.duration;
        if (s.step) {
          const end=moves[s.action]?.contact||39;
          if (s.age<=end) dx+=s.step*(2*(end-s.age)+1)/(end*end);
        }
      }
      return dx;
    }

    // Read contact against one shared pre-hit state. No player gets priority.
    function contact(s,o,dx) {
      const move=moves[s.action];
      if (!move||s.age!==move.contact) return null;
      const superHit=s.action==='special';
      const outOfReach=abs(dx)>move.reach||(!superHit&&dx*s.a.dir<0);
      const evasive=o.action==='dodge'&&o.age<=32;
      const invincible=!superHit&&o.action==='special'&&o.age<=39;
      if (outOfReach||evasive||invincible||o.safe) {
        s.chain=0;
        return null;
      }
      const dir=sign(dx)||s.a.dir;
      if (o.a.pose==='guard') {
        s.chain=0;
        if (o.deflect) return {source:o,target:s,move:counter,dir:-dir,parry:true};
        return {source:s,target:o,move,dir,guard:true};
      }
      if (punches.includes(s.action)) {
        s.chain=(s.chain+1)%3;
        s.chainTime=84;
      }
      return {source:s,target:o,move,dir};
    }
    function apply(hit,trade) {
      const {source:s,target:o,move,dir,parry,guard}=hit;
      const a=o.a;
      const n=min(a.hp,guard?round(move.damage*.18):move.damage);
      a.hp-=n;
      a.flash=guard?.42:1;
      o.velocity=dir*(guard?move.push*.64:move.push);
      if (guard) {
        emit('guard',o);
        gain(o,7);
        gain(s,move.gain?4:0);
      } else {
        if (parry) {s.deflect=0;emit('parry',s);}
        s.a.combo++;
        s.comboTime=144;
        gain(s,move.gain);
        gain(o,round(n*.85));
        if (!trade) {a.combo=0;o.chain=0;}
        // The hurt animation ends before protection does, ensuring a response window.
        o.safe=move.stun+14;
        o.deflect=0;
        start(o,'hurt',move.stun);
      }
      emit('hit',o,n);
      if (a.hp<=0) {start(o,'down',60);emit('ko',o);}
    }
    function tick(held) {
      const [p,q]=states, [a,b]=players;
      const d=abs(a.x-b.x);
      const dx=control(p,side,d,held[0]||{});
      const dy=control(q,-side,d,held[1]||{});
      p.pressed={};q.pressed={};
      a.x=clamp(a.x+dx,lo,hi);
      b.x=clamp(b.x+dy,lo,hi);
      side=sign(b.x-a.x)||side;
      if (abs(b.x-a.x)<72 && p.action!=='dodge' && q.action!=='dodge') {
        const half=min(36,(hi-lo)/2);
        const mid=clamp((a.x+b.x)/2,lo+half,hi-half);
        a.x=mid-side*half;b.x=mid+side*half;
      }
      const first=contact(p,q,b.x-a.x), second=contact(q,p,a.x-b.x);
      if (first) apply(first,!!second);
      if (second) apply(second,!!first);
      if (!a.hp||!b.hp) result=!a.hp&&!b.hp?'draw':a.hp?'p1':'p2';
      for (const args of events) onEvent(...args);
      events.length=0;
    }
    return {step(dt,held=[],pressed=[]) {
      if (result) return result;
      // Preserve short key presses when a display frame is shorter than one game tick.
      for (let i=0;i<2;i++) for (const k of buttons)
        if (pressed[i]?.[k]) states[i].pressed[k]=true;
      clock+=clamp(dt,0,.25)*120;
      const frames=floor(clock+1e-9);
      clock-=frames;
      for (let j=0;j<frames&&!result;j++) tick(held);
      return result;
    }};
  };
})();

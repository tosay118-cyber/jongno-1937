(() => {
'use strict';
const $=id=>document.getElementById(id), show=(id,ok=true)=>$(id).hidden=!ok;
const canvas=$('street'), c=canvas.getContext('2d',{alpha:false}), mist=$('motes'), m=mist.getContext('2d');
const {min,max,sin,cos,abs,PI,round,floor,sign,random}=Math,clamp=(v,l,h)=>max(l,min(v,h)), sfx=n=>foley.play(n);
const portraits={hero:0,vendor:1,cap:2,press:3,vest:4,suit:5};
const names=['강태오','최 영감','갈매기','오정연','곽만철','도석진'];
const jobs=['인력거꾼','국밥집 주인','흑연회 행동대원','동명신문 기자','흑연회 행동대장','흑연회 두목'];
const bg=['market','tram','cinema'].map(name=>{const im=new Image();im.src='art/'+name+'.webp';return im});
const titles=['종로 시장','전차 정류장','명월극장'];
const saveKey='jongno1937.story.1',bestKey='jongno1937.best',sndKey='jongno1937.sound';
function get(k,f=null){try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}}
function put(k,v){try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
let gameSave=get(saveKey),best=Number(get(bestKey,0))||0,sound=get(sndKey,true),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let W=1280,H=720,unit=1,offset=0,cam=0,stage=0,mode='home',clock=0,story=true,wave=1,step=0,flags=[],wins=0,record=0;
let route='',actors=[],enemies=[],hero,npc,target=null,wish=null,queue=[],next=null,fight,won=false,elapsed=0,freeze=0,shake=0,flash=0,superTime=0;
let held={},pressed={},isModal=false,dialogClose=null,toastTimer,banTimer,foot=0,particles=[], bestThis=0,walkTime=0;
const touch=()=>matchMedia('(pointer:coarse),(max-width:850px)').matches;
const D=1680, floorY=590;
let duel=null,secondHeld={},secondPressed={};
function fit(){
 const sw=innerWidth,sh=innerHeight,r=Math.min(2,window.devicePixelRatio||1);
 W=clamp(720*sw/sh,480,1650);H=W*sh/sw;unit=W/sw;
 offset=H>720?(H-720)*.53:(H-720)*.74;
 for(const el of [mist,canvas]){el.width=round(sw*r);el.height=round(sh*r)}
 m.setTransform(r,0,0,r,0,0);
 cam=clamp(cam,0,D-W);
}
fit();addEventListener('resize',fit);
function release(){held={};pressed={};secondHeld={};secondPressed={};wish=null;walkTime=0;document.querySelectorAll('.pressed').forEach(x=>x.classList.remove('pressed'))}
function toast(t){clearTimeout(toastTimer);$('toast').textContent=t;$('toast').classList.add('show');toastTimer=setTimeout(()=>$('toast').classList.remove('show'),1650)}
function banner(t){
 clearTimeout(banTimer);const b=$('banner');b.classList.remove('show');b.textContent=t;
 if(t){void b.offsetWidth;b.classList.add('show');banTimer=setTimeout(()=>b.classList.remove('show'),1550)}
}
function setMode(v){
 mode=v;release();elapsed=0;banner('');
 show('share',v==='home'&&location.protocol==='https:');
 $('game').dataset.scene=v;
 show('home',v==='home');show('street',v!=='home');show('pause',v!=='home'&&v!=='over');
 show('gameui',v!=='home');show('talk',v==='talk');show('bars',v!=='talk');
 show('rightstats',v==='fight'||v==='over');show('task',v==='street');show('prompt',false);
 show('touch',v==='fight'||v==='street');show('chain',false);
 show('hints',v==='fight'||v==='street');
 foley.scene(v==='home'?'title':v==='fight'?'fight':v==='over'?'end':'street');
 if(v==='street'||v==='fight') hints();
}
function hints(){
 const tips=mode==='fight'?[['A D','이동'],['J','주먹'],['K','발차기'],['F','방어'],['Space','회피'],['L','필살기']]:[['◀ ▶','이동'],['Shift','달리기'],['E','목표로 이동'],['Esc','일시 정지']];
 $('hints').innerHTML=tips.map(([a,b])=>'<span>'+a.split(' ').map(k=>'<kbd>'+k+'</kbd>').join('')+b+'</span>').join('');
}
const big=(label,doit)=>[label,doit,'brush'],small=(label,doit)=>[label,doit,'simple'];
function close(){isModal=false;show('shade',false);release();dialogClose=null;foley.scene(mode==='home'?'title':mode==='fight'?'fight':mode==='over'?'end':'street')}
function panel(eyebrow,heading,body,buttons,back){
 release();isModal=true;dialogClose=back;foley.scene('pause');show('shade');
 const el=$('panel');el.innerHTML='<div class="overline">'+eyebrow+'</div><h2 id="heading">'+heading+'</h2>'+body;
 for(const [label,cb,cls] of buttons){
   const btn=document.createElement('button');btn.className=cls;btn.innerHTML=label;btn.onclick=()=>{close();cb()};el.append(btn)
 }
 if(back){
   const btn=document.createElement('button');btn.id='close';btn.setAttribute('aria-label','닫기');btn.innerHTML='<svg viewBox="0 0 24 24"><path d="M6 6l12 12M6 18L18 6"/></svg>';
   btn.onclick=back;el.append(btn);
 }
 el.scrollTop=0;el.querySelector('button')?.focus({preventScroll:true})
}
function help(back=close){
 let guide=[['A D','좌우 이동'],['Shift','달리기'],['E','목표로 이동 · 대화'],['J','주먹 연타'],['K','발차기'],['F','방어 · 순간 반격'],['Space','회피'],['L','필살기']];
 const grid=guide.map(([a,b])=>'<b>'+a.split(' ').map(k=>'<kbd>'+k+'</kbd>').join('')+'</b><span>'+b+'</span>').join('');
 panel('종로의 주먹','조작법','<div class="guide">'+grid+'</div><p class="fine">거리에서는 가고 싶은 곳이나 인물을 눌러도 돼요. 전투 중엔 주먹을 길게 눌러 연타하세요. 적의 붉은 표시가 차오른 직후 방어하면 반격합니다. 노란 기력이 가득 차면 필살기를 쓸 수 있어요.</p>'+(touch()?'<p class="fine">화면 아래 버튼을 누르세요. 거리에서 방향 버튼을 길게 누르면 달립니다.</p>':''),[big('확인',back)],back)
}
function pause(){
 if(duel){pauseDuel();return}
 if(isModal||mode==='home'||mode==='over')return;
 panel(story?'제'+(stage+1)+'장 · '+titles[stage]:'연속 대련 · '+wave+'전','일시 정지','',[big('계속하기',()=>{}),small('조작법',()=>help(()=>{close();pause()})),small(sound?'소리 끄기':'소리 켜기',()=>{toggleSound();pause()}),small('첫 화면',home)],close)
}
function home(){
 if(duel){const d=duel;duel=null;d.link?.close()}
 delete $('game').dataset.versus;show('duelClock',false);show('rageTwo',false);$('myname').textContent='강태오';
 if(isModal)close();setMode('home');hero=null;actors=[];enemies=[];particles=[];target=null;
 $('beginText').textContent=gameSave?'이어하기':'게임 시작';
}
function refreshSound(){foley.set(sound);$('sound').classList.toggle('off',!sound);$('sound').setAttribute('aria-label',sound?'소리 끄기':'소리 켜기');$('sound').title=$('sound').getAttribute('aria-label')}
function toggleSound(){sound=!sound;put(sndKey,sound);refreshSound();if(sound){foley.unlock();sfx('click')}}
refreshSound();
$('sound').onclick=toggleSound;
$('share').onclick=async()=>{
 const url=new URL('./',location.href).href;
 try{
  if(navigator.share){await navigator.share({title:'종로의 주먹 · 1937',text:'1937년 경성, 종로의 주먹에 도전해 봐!',url});return}
 }catch(e){if(e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(url);toast('게임 링크를 복사했습니다.')}catch{window.prompt('이 주소를 복사해서 공유하세요.',url)}
};
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('이 브라우저에서는 전체 화면을 지원하지 않아요.')}};
if(!document.fullscreenEnabled)show('expand',false);
document.addEventListener('fullscreenchange',()=>{$('expand').setAttribute('aria-label',document.fullscreenElement?'전체 화면 종료':'전체 화면');fit()});
$('help').onclick=()=>help();$('pause').onclick=pause;
$('arcade').onclick=()=>panel('개인 최고 기록  ·  '+best+'승','연속 대련','<p>쓰러질 때까지 흑연회와 맞붙습니다.<br>한 판 이길 때마다 체력이 25 회복됩니다.</p><div class="score">주먹 연타　·　순간 반격　·　필살기</div>',[big('대련 시작',startArcade)],close);
$('begin').onclick=()=>gameSave?panel('진행 중인 이야기','제'+(gameSave.stage+1)+'장 · '+titles[gameSave.stage],'<p>마지막으로 저장된 장면부터 시작합니다.</p>',[big('이어하기',()=>loadStory(gameSave)),small('처음부터',()=>panel('새 이야기','처음부터 시작할까요?','<p>지금까지 진행한 이야기는 사라집니다.</p>',[big('새 게임',()=>loadStory()),small('취소',home)],close))],close):loadStory();
function save(){
 if(!story)return;gameSave={stage,step,flags:[...flags],wins,record,hp:hero.hp,rage:hero.rage,x:hero.x};
 put(saveKey,gameSave);
}
function actor(kind,x,dir=1,hp=1){return {kind,x,y:floorY,dir,pose:'talk',scale:({hero:1.06,vest:1.11,suit:1.1,press:.95,vendor:.96})[kind]||1,t:0,hp,max:hp,rage:0}}
function loadStory(saved=null){
 story=true;stage=saved?.stage??0;flags=saved?.flags.slice()??[];wins=saved?.wins??0;record=saved?.record??0;
 hero=actor('hero',saved?.x??135,1,flags.includes('meal')?135:100);
 hero.hp=saved?.hp??100;hero.rage=saved?.rage??25;
 enter(saved?.step??0,!!saved)
}
function startArcade(){
 story=false;wave=1;stage=0;wins=record=0;flags=[];hero=actor('hero',560,1,100);hero.rage=30;startFight()
}
function resetFX(){freeze=flash=shake=superTime=0;particles=[];clock=max(clock,0);bestThis=0;hero.combo=0;hero.flash=0}
function enter(state,resuming=false){
 step=state;resetFX();enemies=[];actors=[hero];npc=null;target=null;hero.pose='talk';hero.t=0;
 setMode('street');
 function meet(x,kind,label,task,fn){
   npc=kind?actor(kind,x,-1):null;if(npc)actors.push(npc);
   target={x,label,fn};$('objective').textContent=task
 }
 $('where').textContent='제'+(stage+1)+'장  ·  '+titles[stage];
 if(stage===0){
   if(step===0)meet(412,'vendor','최 영감','국밥집 주인에게 다가가기',()=>say([
    [1,'태오야, 오늘은 국밥을 못 팔겠다. 흑연회 놈들이 시장 상인들 곗돈을 들고 튀었어.'],
    [0,'새벽마다 한 푼 두 푼 모으신 그 돈을요?'],
    [1,'장부까지 싹 가져갔어. 저 포목점 앞에 서 있는 빵모자가 한패야.']
   ],()=>enter(1)));
   if(step===1)meet(1100,'cap','빵모자 사내','포목점 앞 사내 추궁하기',()=>say([
     [2,'인력거꾼이 웬 참견이냐? 바퀴나 굴려.'],
     [0,'돈이랑 장부, 지금 내놓으면 오늘은 걸어서 집에 갈 수 있다.']
   ],startFight,'맞서기'));
   if(step===2)meet(330,'vendor','최 영감','최 영감에게 장부 한 장 전하기',()=>say([
     [1,'맞아, 이건 우리 장부에서 뜯은 거다. 뒤에 쓴 건… 전차표 번호 같은데?'],
     [0,'정류장에서 기자 한 분이 기다린답니다. 아직 늦지 않았어요.'],
     [1,'잠깐. 빈속에 어딜 그렇게 뛰어가. 국밥 한 그릇 먹고 가든가, 그 주먹에 붕대라도 다시 감아라.']
   ],choice,'선택하기'));
 }else if(stage===1){
   if(step===0)meet(695,'press','오정연 기자','정류장에서 오 기자 만나기',()=>say([
     [3,'강태오 씨죠? 흑연회가 곗돈을 어디에 쓰는지 알아냈어요. 오늘 밤 명월극장을 사들일 거래요.'],
     [0,'남의 돈으로 주인 행세를 하겠다 이거군요. 그걸 증명할 수 있습니까?'],
     [3,'차장이 장부를 빼돌렸어요. 가판대에 맡긴 호외 사이에 숨겼다는데, 누가 뒤를 밟고 있어요.']
   ],()=>enter(1)));
   if(step===1)meet(1490,null,'호외 묶음','신문 가판대에서 장부 찾기',()=>say([
     [0,'여기 있군. 장부 끝에 명월극장 매매 계약서까지…'],
     [2,'저놈 잡아! 그 종이 뺏기면 우린 다 죽는 거야!']
   ],startFight,'맞서기'));
   if(step===2)meet(760,'press','오정연 기자','오 기자와 장부를 확인하기',()=>say([
     [3,'도석진의 도장까지 찍혀 있어요. 이거면 사람들도 믿어 줄 거예요.'],
     [0,'기사를 내면 놈들도 가만있지 않을 텐데요.'],
     [3,'알아요. 그래도 제 이름으로 쓸 겁니다. 태오 씨, 장부를 저한테 맡기실래요?']
   ],choice,'선택하기'));
 }else{
   if(step===0)meet(695,'vest','곽만철','극장 앞을 지키는 곽만철과 대면하기',()=>say([
     [4,flags.includes('print')?'시장에서 몰려온 저 인간들, 네가 불렀지? 그깟 종이 한 장에 다들 목숨을 거는구나.':'장부 두고 돌아가. 그깟 종이 한 장에 목숨 걸지 말고.'],
     [0,'너한텐 종이 한 장이겠지. 누군가에겐 한겨울을 버틸 밑천이야.']
   ],startFight,'맞서기'));
   if(step===1)meet(1140,'suit','도석진','흑연회 두목 도석진에게 다가가기',()=>say([
     [5,'차라리 내 밑으로 들어와라. 인력거 백 대를 굴릴 돈을 주지.'],
     [0,'단골들 주머니 턴 돈으로 손님을 사라고?'],
     [5,'네 주먹이 이 극장보다 비싼지 어디 한 번 보자.']
   ],startFight,'최후의 결투'));
 }
 if(target){hero.dir=sign(target.x-hero.x)||1;if(npc)npc.dir=-hero.dir}
 if(resuming||step===0)cam=clamp(hero.x-W*(hero.dir===1?.32:.68),0,D-W);
 if(step===0)banner(['사라진 곗돈','호외 속의 장부','마지막 상영'][stage]);
 save();hud()
}
function say(lines,finish,end='계속'){
 setMode('talk');queue=lines.slice();next=finish;route=end;
 $('speech').dataset.count=String(lines.length);advance()
}
function advance(){
 if(!queue.length){finishTalk();return}
 const [id,line]=queue.shift();
 $('speech').querySelector('.portrait').className='portrait cast'+id;
 $('name').textContent=names[id];$('job').textContent=jobs[id];$('line').textContent=line;
 const n=Number($('speech').dataset.count);$('speechno').textContent=(n-queue.length)+' / '+n;
 $('nextlabel').textContent=queue.length?'다음':route;sfx('paper')
}
function finishTalk(){if(!next)return;const cb=next;next=null;queue=[];cb()}
$('speech').onclick=advance;$('skip').onclick=finishTalk;
$('talk').onclick=e=>{if(e.target===$('talk'))advance()};
function choice(){
 const pick=(title,info,id)=>['<strong>'+title+'</strong><span>'+info+'</span>',()=>{
  flags.push(id);sfx('coin');stage++;hero.max=flags.includes('meal')?135:100;
  hero.hp=hero.max;hero.rage=id==='keep'?100:max(35,hero.rage);
  hero.x=135;enter(0)
 },'choose'];
 if(stage===0)panel('첫 번째 선택','길을 나서기 전에','<p>다음 장부터 체력이 모두 회복됩니다.</p>',[pick('뜨끈한 국밥 한 그릇','최대 체력이 100에서 135로 늘어납니다.','meal'),pick('붕대 다시 감기','모든 공격이 25% 더 강해집니다.','wrap')]);
 else panel('두 번째 선택','장부를 누구 손에 맡길까?','<p>선택에 따라 종로의 내일이 달라집니다.</p>',[pick('오 기자에게 맡긴다','호외를 뿌려 상인들을 모읍니다. 기력이 35% 더 빨리 찹니다.','print'),pick('내가 직접 들고 간다','도석진과 직접 담판을 짓습니다. 필살기를 채운 채 시작합니다.','keep')])
}

function startFight(){
 resetFX();setMode('fight');target=npc=null;
 let pack,mid,subtitle;
 if(story){
  if(stage===0){pack=[['cap',60],['cap',60]];mid=1000;subtitle='포목점의 불청객'}
  if(stage===1){pack=[['cap',76],['vest',118]];mid=1040;subtitle='장부를 지켜라'}
  if(stage===2&&step===0){pack=[['vest',140],['cap',86]];mid=733;subtitle='극장을 지키는 문지기'}
  if(stage===2&&step===1){pack=[['suit',265]];mid=896;subtitle='최후의 결투'}
 }else{
  stage=(wave-1)%3;mid=D/2;subtitle='제 '+wave+' 전';
  const bonus=min(90,(wave-1)*5);
  pack=stage===0?[['cap',67+bonus],['cap',69+bonus]]:stage===1?[['vest',106+bonus],['cap',73+bonus]]:[['suit',176+bonus]];
  if(wave>=5&&stage!==0)pack.push(['cap',68+floor(bonus/2)])
 }
 hero.x=mid-min(W*.15,148);hero.dir=1;hero.y=floorY;
 enemies=pack.map(([kind,hp],i)=>{
   let a=actor(kind,i===0?mid+min(152,W*.26):i===1?mid-min(428,W*.46):mid+330,i===1?1:-1,hp);
   a.y=floorY+(i===1?-9:0);return a
 });
 actors=[hero,...enemies];cam=clamp(mid-W/2,0,D-W);
 fight=createFight({hero,enemies,lo:max(70,mid-620),hi:min(D-70,mid+620),
   power:flags.includes('wrap')?1.25:1,gain:flags.includes('print')?1.35:1,difficulty:story?[.9,1,1.05][stage]:min(1.8,.85+wave*.09),onEvent:impact});
 banner(subtitle);sfx('bell');hud();
}
function impact(name,a,n){
 if(name==='hit'){
   const heavy=n>=18,enemy=duel?(duel.local||a!==actors[duel.mine]):a!==hero,X=a.x+(random()-.5)*30,Y=a.y-(122+random()*44)*a.scale;
   shake=max(shake,heavy?9:5);freeze=max(freeze,heavy?.079:.044);
   if(!enemy)flash=.24;
   for(let i=0;i<(heavy?20:12);i++){
    const rad=random()*PI*2,v=95+random()*490;
    particles.push({x:X,y:Y,dx:cos(rad)*v,dy:sin(rad)*v,len:.11+random()*.24,age:0,color:!enemy?'#e03517':i%3?'#ffdb81':'#fff7d9',type:'spark'})
   }
   particles.push({x:X,y:Y,age:0,len:.16,type:'star',big:heavy});
   pop(X,Y-68,'−'+n,enemy?'#ffefcf':'#ff6541',heavy?37:29);
   bestThis=max(bestThis,hero.combo);
 }else if(name==='ko'){shake=11;freeze=.115}
 else if(name==='special'){superTime=.48;pop(a.x,a.y-247,'벼락 주먹','#ffc965',30)}
 else if(name==='parry'||name==='guard')pop(a.x-20,a.y-241,name==='guard'?'방어':'반격!','#9ef9ff',30)
 else if(name==='empty')toast('노란 기력이 가득 차야 쓸 수 있어요.')
 else if(name==='rage')banner('도석진의 맹공');
}
function pop(x,y,text,color,size){particles.push({x,y,age:0,len:.72,type:'label',text,color,size,dx:(random()-.5)*63,dy:-84})}
function finishFight(result){
 won=result==='win';setMode('over');banner(won?'승리':'패배');sfx(won?'win':'loss');
 for(const a of actors)if(a.hp>0){a.pose='idle';a.t=0;a.wind=false}
 if(won){wins++;record=max(record,bestThis);if(!story&&wins>best){best=wins;put(bestKey,best)}}
}
function battleResult(){
 if(!story){
   if(!won){panel('연속 대련 종료',wins+'승 달성','<div class="score">최고 기록 '+best+'승　·　최대 '+max(record,bestThis)+'연타</div><p>적이 주먹을 뒤로 당기면 붉은 표시를 보세요. 공격이 닿기 직전 방어하면 자동으로 반격합니다.</p>',[big('다시 도전',startArcade),small('첫 화면',home)]);return}
   wave++;hero.hp=min(hero.max,hero.hp+25);startFight();return
 }
 if(!won){
   panel('제'+(stage+1)+'장 · '+titles[stage],'다시 일어설 시간','<p>상대가 공격을 준비하면 회피하거나, 주먹이 날아오는 순간 막아서 반격해 보세요.</p><div class="score">재도전 시 체력 전부 회복</div>',[big('다시 도전',()=>{hero.hp=hero.max;hero.rage=max(gameSave.rage,35);startFight()}),small('첫 화면',home)]);return
 }
 if(stage===0){
   say([[2,'잠깐! 우린 장부만 날랐어. 전차 정류장에 웬 기자가 널 찾더군. 남은 건 이 종이 한 장이야.'],[0,'찢긴 자리에 잉크가 안 말랐군. 최 영감님이 알아보시겠지.']],()=>enter(2),'시장으로')
 }else if(stage===1){
   say([[4,'감히 흑연회 돈에 손을 대? 극장에서 기다리마.'],[0,'당신들 돈이 아니니까 이러는 거야.']],()=>enter(2),'기자에게 가기')
 }else if(step===0){
   hero.hp=hero.max;hero.x=665;
   say([[4,'이쯤 해 두지. 그래 봐야 저 양반한테는 한 주먹도 안 될걸.'],[0,'그건 직접 물어보지.']],()=>{enter(1);toast('결투를 앞두고 체력을 모두 회복했습니다.')},'결투 준비')
 }else{
   say(flags.includes('print')?[[5,'벌써 호외가 돌았나… 극장 앞에 사람이 왜 이렇게 많아.'],[3,'내일 아침 신문엔 곗돈을 돌려줬다는 소식도 실으면 좋겠군요.'],[1,'태오야, 오늘은 국밥 말고 잔칫국수 어떠냐?']]:[[5,'졌다. 금고 열쇠다. 장부에 적힌 만큼 가져가.'],[0,'한 푼도 더는 안 가져가. 그리고 내일은 직접 가서 사과해.'],[1,'태오 이놈, 국밥 한 그릇 먹이기가 이렇게 어렵구나.']],ending,'결말 보기')
 }
}
function ending(){
 const printed=flags.includes('print');
 gameSave=null;put(saveKey,null);
 panel('종로의 주먹  ◆  끝',printed?'호외가 울린 아침':'새벽 첫 손님','<p>'+(printed?'호외를 든 상인들이 극장 앞을 가득 메웠다. 곗돈을 되찾은 사람들은 이튿날 함께 시장을 지킬 상인회를 꾸렸다.':'태오는 장부를 펼쳐 집집마다 곗돈을 돌려주었다. 해가 뜰 무렵, 국밥집 첫 손님은 인력거를 세워 둔 태오였다.')+'</p><div class="score">결투 '+wins+'승 <span>최대 '+record+'연타</span> 결말 '+(printed?1:2)+' / 2</div>',[big('첫 화면',home),small('연속 대련',startArcade),small('다른 선택 해보기',()=>loadStory())])
}
function hud(){
 if(!hero)return;
 if(duel){duelHUD();return}
 $('life').textContent=hero.hp+' / '+hero.max;$('health').style.width=100*hero.hp/hero.max+'%';
 $('energy').style.width=hero.rage+'%';
 const ready=hero.rage>=100;
 $('ready').textContent=ready?(touch()?'필살기 준비':'필살기 준비  L'):'';
 document.querySelector('[data-key=special]').classList.toggle('charged',ready);
 if(mode==='fight'||mode==='over'){
   const e=enemies.filter(a=>a.hp).sort((a,b)=>abs(a.x-hero.x)-abs(b.x-hero.x))[0]||enemies[0];
   if(e){
    $('enemyLife').textContent=e.hp+' / '+e.max;
    $('enemyHealth').style.width=(100*e.hp/e.max)+'%';
    $('rightstats').querySelector('.portrait').className='portrait cast'+portraits[e.kind];
    $('foename').textContent=names[portraits[e.kind]];
    const left=enemies.filter(a=>a.hp).length;
    $('danger').textContent=(!story?wave+'전　':'')+(left>1?'상대 '+left+'명':e.enraged?'맹공':'')
   }
   show('chain',hero.combo>=2&&mode==='fight');
   if(hero.combo>=2)$('chain').innerHTML='<b>'+hero.combo+'</b>연타'
 }
}
const keys={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',ShiftLeft:'run',ShiftRight:'run',Space:'dodge',KeyF:'guard',KeyJ:'punch',KeyK:'kick',KeyL:'special',KeyE:'action',Enter:'action',Escape:'pause',KeyP:'pause'};
function keyDown(key){
 if(isModal)return;
 if(key==='pause'){pause();return}
 if(mode==='home'){if(key==='action')$('begin').click();return}
 if(mode==='talk'){if(key==='action'||key==='dodge')advance();return}
 if(key==='action'&&mode==='street'&&target){wish=target.x;return}
 if(key==='left'||key==='right')wish=null;
 pressed[key]=true;held[key]=true
}
function onGesture(){foley.unlock()}
addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 if(!isModal&&duel?.local&&mode==='fight'&&!['Escape','KeyP'].includes(e.code)){
  const first=duelKeys[0][e.code],second=duelKeys[1][e.code];
  if(first||second)e.preventDefault();
  if(!e.repeat){if(first)keyDown(first);if(second){secondHeld[second]=true;secondPressed[second]=true}}
  return
 }
 const key=keys[e.code];if(!key)return;
 if(duel&&key==='run')return;
 if(key==='pause'&&e.repeat)return;
 onGesture();
 if(isModal){
  if(e.code==='Escape'&&dialogClose){e.preventDefault();dialogClose()}
  return
 }
 if((e.code==='Enter'||e.code==='Space')&&document.activeElement?.matches('button:focus-visible')&&document.activeElement.offsetWidth>0&&mode==='home')return;
 e.preventDefault();if(!e.repeat)keyDown(key)
});
addEventListener('keyup',e=>{
 if(duel?.local){
  const k=duelKeys[0][e.code],q=duelKeys[1][e.code];
  if(k)held[k]=false;if(q)secondHeld[q]=false;return
 }
 const key=keys[e.code];if(key)held[key]=false
});
addEventListener('blur',()=>{release();if(mode==='fight'&&(!duel||duel.local))pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='fight')pause()});
document.addEventListener('pointerdown',onGesture,true);
document.addEventListener('mouseover',e=>{if(e.target.closest('button:not([data-key])')&&!touch())sfx('hover')});
document.addEventListener('click',e=>{if(e.target.closest('button:not([data-key])'))sfx('click')},true);
$('shade').addEventListener('click',e=>{if(e.target===$('shade')&&dialogClose)dialogClose()});
document.querySelectorAll('[data-key]').forEach(b=>{
 const k=b.dataset.key;
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('pressed');keyDown(k)};
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>{b.classList.remove('pressed');held[k]=false}
});
canvas.onpointerdown=e=>{
 if(mode==='street'&&target){
   const wx=cam+e.clientX*unit;
   wish=abs(wx-target.x)<105||abs(wx-clamp(target.x,cam+64,cam+W-64))<75?target.x:clamp(wx,60,D-60)
 }else if(mode==='fight'&&!duel?.local&&e.button===0){
   canvas.setPointerCapture(e.pointerId);keyDown('punch')
 }
};
canvas.onpointerup=canvas.onpointercancel=()=>{held.punch=false};
function walk(dt){
 const axis=Number(!!held.right)-Number(!!held.left);
 const auto=wish!==null&&abs(wish-hero.x)>4;
 if(!auto)wish=null;
 const dir=axis|| (auto?sign(wish-hero.x):0);
 if(dir){
   walkTime+=dt;const run=held.run||auto||touch()&&walkTime>.32;const distance=(run?400:215)*dt;
   hero.pose=run?'run':'walk';hero.dir=dir;hero.x=clamp(hero.x+dir*(auto?min(distance,abs(wish-hero.x)):distance),62,D-62);
   hero.t=(hero.t+distance/(run?171:127))%1;
   foot-=dt;if(foot<=0){sfx('step');foot=run?.221:.29}
 }else{hero.pose='talk';hero.t=0;walkTime=0}
 if(target&&abs(target.x-hero.x)<(npc?119:86)){hero.dir=sign(target.x-hero.x)||hero.dir;hero.pose='talk';if(npc)npc.dir=-hero.dir;target.fn()}
}

const dust=Array.from({length:82},(_,i)=>({x:random(),y:random(),z:.25+random()*.9,a:random()*6.28}));
function titleAir(){
 const w=innerWidth,h=innerHeight;
 m.clearRect(0,0,w,h);if(reduced)return;
 for(const p of dust){
   const t=clock*p.z;
   const x=((p.x+t*.012)%1)*w+sin(t+p.a)*11,y=((1+p.y-(t*.025)%1)%1)*h;
   if(x<w*.34&&y<h*.75)continue;
   m.save();m.translate(x,y);m.rotate(p.a+t*.64);
   m.fillStyle=p.a>4.6?'#9b1c12':'#ffcc7c';m.globalAlpha=(.45+sin(p.a+t*1.24)*.25)*p.z;
   m.beginPath();m.ellipse(0,0,p.z*3.4,p.z*1.1,0,0,PI*2);m.fill();m.restore()
 }
}
function atmosphere(fore=false){
 if(reduced)return;
 if(stage===0&&!fore){
   for(let i=0;i<6;i++){
    const age=(clock*.34+i/6)%1;
    c.fillStyle='rgba(255,232,196,'+((1-age)*.125)+')';c.beginPath();
    c.ellipse(242+sin(age*6)*10,394-age*92,6+age*13,9+age*15,age*3,0,PI*2);c.fill()
   }
 }
 if(stage===2){
   c.save();c.globalCompositeOperation='lighter';
   if(!fore){
    for(const x of [280,1400]){
     const g=c.createRadialGradient(x,252,0,x,252,76+sin(clock*2+x)*6);g.addColorStop(0,'#ffcf7777');g.addColorStop(1,'#fe9e2800');c.fillStyle=g;c.fillRect(x-90,162,180,180)
    }
   }
   c.strokeStyle=fore?'#d4eeee42':'#afccda26';c.lineWidth=fore?1.1:.75;c.beginPath();
   for(let i=0;i<dust.length;i++){
     const p=dust[i],t=clock*(fore?1.2:.77)*(.7+p.z*.52);
     const x=(D+p.x*D-(t*111)%D)%D,y=(t*650+p.y*800)%800;
     c.moveTo(x,y);c.lineTo(x-2.6*p.z,y+17*p.z)
   }
   c.stroke();c.restore();return
 }
 for(const p of dust){
   if((p.z>.99)!==fore)continue;
   const t=clock*p.z;
   const x=(p.x*D+t*44)%D+sin(t*1.76+p.a)*36,y=(p.y*750+t*49)%750+cos(t*1.6)*10;
   c.save();c.translate(x,y);c.rotate(p.a+t*2);
   c.scale(p.z,p.z*(.65+.34*sin(t*3+p.a)));
   c.globalAlpha=.69;c.fillStyle=p.a>4?'#e7ab5f':p.a>2?'#a53314':'#6a2312';
   c.beginPath();c.moveTo(-6,0);c.quadraticCurveTo(1,-6,6,0);c.quadraticCurveTo(0,4,-6,0);c.fill();c.restore()
 }
}
function vfx(dt){
 for(const p of particles){
   p.age+=dt;const k=min(1,p.age/p.len);if(k>=1)continue;
   p.x+=(p.dx||0)*dt;p.y+=(p.dy||0)*dt;
   c.save();c.translate(p.x,p.y);c.globalAlpha=min(1,(1-k)*2.3);
   if(p.type==='spark'){
     c.rotate(Math.atan2(p.dy,p.dx));c.fillStyle=p.color;
     c.fillRect(-26*(1-k),0,36*(1-k),2.6*(1-k));p.dy+=dt*520
   }else if(p.type==='star'){
     c.scale(1+k,1+k);c.fillStyle='#fff6cd';c.strokeStyle='#ff962b';c.lineWidth=2;c.beginPath();
     for(let j=0;j<20;j++){
       const a=j*PI/10,r=(j%2?7:29+13*sin(j*11))*(p.big?1.4:.84)*(1-k);
       c.lineTo(cos(a)*r,sin(a)*r)
     }
     c.closePath();c.fill();c.stroke()
   }else if(p.type==='label'){
     c.rotate(-.105);c.font='900 '+p.size+'px Batang,serif';c.textAlign='center';c.fillStyle=p.color;c.lineWidth=5;c.strokeStyle='#29180f';c.lineJoin='round';
     c.strokeText(p.text,0,0);c.fillText(p.text,0,0)
   }
   c.restore()
 }
 particles=particles.filter(p=>p.age<p.len)
}
function ground(a,opacity){
 c.save();c.translate(a.x,a.y);c.scale(a.scale,a.scale);
 c.globalAlpha=opacity;
 c.fillStyle='#160c086e';c.beginPath();c.ellipse(0,1,a.pose==='down'?105:63,10,-.03,0,PI*2);c.fill();
 c.fillStyle='#09070581';c.beginPath();c.ellipse(0,1,42,5,0,0,PI*2);c.fill();
 c.restore()
}
function putActor(a){
 const op=a.pose==='down'?1-.42*a.t:1;
 const sh= mode==='fight'&&(duel?duel.local||a===actors[duel.mine]:a===hero);
 ground(a,op);c.save();c.globalAlpha=op;
 if(sh){
  if(duel){
    c.textAlign='center';c.textBaseline='middle';c.font='900 18px Georgia';c.lineWidth=4;c.strokeStyle='#241711';
    c.fillStyle=a===hero?'#ffda79':'#a2e8ff';
    const text=a===hero?'1P':'2P',y=a.y-246;
    c.strokeText(text,a.x,y);c.fillText(text,a.x,y)
  }
  c.fillStyle='#ffdb78';c.strokeStyle='#7d3414';c.lineWidth=1;c.beginPath();c.moveTo(a.x-8,a.y+17);c.lineTo(a.x,a.y+9);c.lineTo(a.x+8,a.y+17);c.closePath();c.fill();c.stroke()
 }
 if(a.flash>.4)c.filter='brightness('+(1+a.flash*.78)+')';
 drawActor(c,a,clock);c.restore();
 if(mode!=='fight')return;
 if(['kick','cross','jab','special'].includes(a.pose)&&a.t>.2&&a.t<.65){
  const pct=(a.t-.2)/.45;
  c.save();c.translate(a.x,a.y-111);c.scale(a.dir,1);c.globalAlpha=sin(pct*PI)*.67;
  const r=a.pose==='kick'?147:121;
  c.strokeStyle=a===hero?'#ffebaf':'#ed5128';
  for(let j=0;j<3;j++){c.lineWidth=j?1.6:4;c.beginPath();c.arc(0,0,r+j*6,-.97-pct*.18,.05+pct*.4);c.stroke()}
  c.restore()
 }
 if(duel||a===hero||a.hp<=0)return;
 const x=a.x,y=a.y-a.scale*216-10;
 if(enemies.length>1){
   c.fillStyle='#251814';c.fillRect(x-34,y-5,68,7);c.fillStyle='#ef7b40';c.fillRect(x-33,y-4,66*a.hp/a.max,5)
 }
 if(a.wind){
   c.save();c.translate(x,y-32);c.fillStyle='#991910';c.strokeStyle='#ffdf9a';c.lineWidth=1.8;
   c.beginPath();c.arc(0,0,16,0,PI*2);c.fill();c.stroke();
   c.strokeStyle='#ff4117';c.lineWidth=5;c.beginPath();c.arc(0,0,20,-PI/2,PI*2*a.tele-PI/2);c.stroke();
   c.fillStyle='#fff5d7';c.textAlign='center';c.font='900 25px Georgia';c.fillText('!',0,9);c.restore()
 }
}
function marker(){
 const tx=target.x-cam,x=clamp(tx,86,W-86),d=sign(tx-x);
 const y=(npc?floorY-npc.scale*209-65:436)+sin(clock*3.9)*4;
 c.save();c.translate(x,y);
 c.font='bold 19px "Malgun Gothic",sans-serif';c.textAlign='center';c.textBaseline='middle';
 const text=target.label,tw=c.measureText(text).width+33;
 c.fillStyle='#1c130fef';c.fillRect(-tw/2,-19,tw,38);
 c.strokeStyle='#efcb8e';c.lineWidth=1.2;c.strokeRect(-tw/2,-19,tw,38);
 c.fillStyle='#ffebc4';c.fillText(text,0,0);
 c.translate(d?d*(tw/2+19):0,d?0:33);c.rotate(d?-d*PI/2:0);
 c.fillStyle='#be2a17';c.strokeStyle='#ffe3aa';c.lineWidth=2.5;c.beginPath();c.moveTo(-10,-6);c.lineTo(10,-6);c.lineTo(0,7);c.closePath();c.fill();c.stroke();c.restore()
}
function street(dt){
 if(!hero)return;
 const sx=canvas.width/W,sy=canvas.height/H;
 c.setTransform(sx,0,0,sy,0,0);
 c.fillStyle='#17110d';c.fillRect(0,0,W,H);
 c.save();c.translate(reduced?0:shake*(random()-.5),offset+(reduced?0:shake*(random()-.5)));
 c.save();c.translate(-cam,0);
 if(duel){
   const z=duel.zoom;
   c.translate(cam,floorY);c.scale(z,z);c.translate(-cam,-floorY);
 }
 const im=bg[stage];
 if(im.complete&&im.naturalWidth){
 const top=stage===2?-75:-16;
   const bh=stage===2?813:758;
   const screenTop=floorY-(offset+floorY)/(duel?.zoom||1),screenBottom=floorY+(H-offset-floorY)/(duel?.zoom||1);
   if(screenTop<top)c.drawImage(im,0,0,im.naturalWidth,5,0,screenTop,D,top-screenTop+1);
   if(screenBottom>top+bh)c.drawImage(im,0,im.naturalHeight-5,im.naturalWidth,5,0,top+bh-1,D,screenBottom-top-bh+1);
   c.drawImage(im,0,top,D,bh)
 }
 atmosphere();
 const edge=c.createLinearGradient(0,-offset,0,H-offset);edge.addColorStop(0,'#120e0929');edge.addColorStop(.58,'#110a0300');edge.addColorStop(1,'#0e0a073b');
 c.fillStyle=edge;c.fillRect(0,-offset,D,H);
 if(stage===1&&step===1&&mode==='street'){
   c.save();c.translate(1488,499);c.rotate(-.11);
   c.fillStyle='#ffe6b1';c.strokeStyle='#472512';c.lineWidth=2;
   c.fillRect(-29,-15,58,30);c.strokeRect(-29,-15,58,30);
   c.fillStyle='#8b2015';c.textAlign='center';c.font='bold 20px Batang';c.fillText('호외',0,7);c.restore()
 }
 if(superTime>0){
   c.fillStyle='rgba(20,9,4,'+min(.54,superTime*2)+')';c.fillRect(0,-offset,D,H);
   const x=duel?.specialX??hero.x,y=hero.y-109;
   c.save();c.translate(x,y);c.globalAlpha=min(.9,superTime*3);c.strokeStyle='#ffbd4e';c.lineWidth=2;
   for(let i=0;i<28;i++){
    c.rotate(PI/14);c.beginPath();c.moveTo(138+60*sin(i*5+superTime*18),0);c.lineTo(660,0);c.stroke()
   }c.restore()
 }
 for(const a of [...actors].sort((a,b)=>a.y-b.y||Number(a===hero)-Number(b===hero)))putActor(a);
 atmosphere(true);vfx(dt);c.restore();
 if(target&&mode==='street')marker();
 c.restore();
 if(flash>0){c.fillStyle='rgba(196,36,11,'+flash+')';c.fillRect(0,0,W,H)}
 if(H>800||duel?.zoom<.98){
  const z=duel?.zoom||1,base=offset+floorY;
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#100c09');g.addColorStop(max(0,(base-545*z)/H),'#140a0300');g.addColorStop(min(1,(base+60*z)/H),'#130c0600');g.addColorStop(1,'#100c09');
  c.fillStyle=g;c.fillRect(0,0,W,H)
 }
}
function camera(dt){
 if(duel){moveDuelCam(dt);return}
 let focus=hero.x;
 if(mode==='street'&&target)focus+=clamp(target.x-hero.x,-W*.26,W*.26)*.61;
 if(mode==='talk'&&npc)focus=(hero.x+npc.x)/2;
 if(mode==='fight'){
  const live=enemies.filter(a=>a.hp>0);
  if(live.length)focus+=clamp(live.reduce((s,a)=>s+a.x-hero.x,0)/live.length,-W*.34,W*.34)*.42
 }
 cam+=(clamp(focus-W/2,0,D-W)-cam)*(1-Math.exp(-dt*6.3));
}
let last=performance.now(),lastHud=0;
function tick(now){
 const dt=min(.055,max(0,(now-last)*.001));last=now;
 if(!isModal&&!document.hidden){
   clock+=dt;elapsed+=dt;
   if(mode==='home')titleAir();
   else{
    const frozen=freeze>0;
    freeze=max(0,freeze-dt);
    flash=max(0,flash-dt*1.75);shake=max(0,shake-dt*58);superTime=max(0,superTime-dt);
    if(duel)updateDuel(dt,frozen);
    else if(mode==='street')walk(dt);
    else if(mode==='fight'&&!frozen){
      const outcome=fight.step(dt,held,pressed);pressed={};
      if(outcome)finishFight(outcome)
    }else if(mode==='over'){
      for(const a of actors){if(a.hp<=0)a.t=min(1,a.t+dt*2.08);a.flash=max(0,a.flash-dt*8)}
      if(elapsed>1.33)battleResult()
    }
    camera(dt);street(dt);
    if(now-lastHud>=65){hud();lastHud=now}
   }
 }
 requestAnimationFrame(tick)
}
// Duels use their own state. No story progress or player identifiers cross the link.
const duelKeys=[
 {KeyA:'left',KeyD:'right',KeyF:'punch',KeyG:'kick',KeyS:'guard',KeyW:'dodge',KeyH:'special'},
 {ArrowLeft:'left',ArrowRight:'right',KeyJ:'punch',KeyK:'kick',ArrowDown:'guard',ArrowUp:'dodge',KeyL:'special'}
];
const moveNames=['left','right','punch','kick','guard','dodge','special'];
const packKeys=k=>moveNames.reduce((a,n,i)=>a|(k[n]?1<<i:0),0);
const unpackKeys=n=>Object.fromEntries(moveNames.map((k,i)=>[k,!!(n&(1<<i))]));
const vsNames=['강태오','도석진'];
const faces='<div class="duelFaces"><div><i class="portrait cast0"></i>1P 강태오</div><i>VS</i><div><i class="portrait cast5"></i>2P 도석진</div></div>';
const rules='<p class="lobbyhint">한 판 60초 · 두 판을 먼저 이기면 승리</p>';
const keyGrid='<div class="keyTable"><b>이동</b><b>주먹</b><b>발차기</b><b>방어</b><b>회피</b><b>필살</b>';
const twoKeys=keyGrid+'<strong>A D</strong><span>F</span><span>G</span><span>S</span><span>W</span><span>H</span><strong>← →</strong><span>J</span><span>K</span><span>↓</span><span>↑</span><span>L</span></div>';
const oneKeys=()=>touch()?'<p class="tip">화면 아래 버튼을 사용하세요. 방향키와 공격 버튼을 함께 누를 수 있어요.</p>':keyGrid+'<strong>A D</strong><span>J</span><span>K</span><span>F</span><span>Space</span><span>L</span></div>';
const lobbyTip='<p class="tip">온라인 대전은 두 기기가 직접 연결돼요. 신뢰하는 친구에게만 초대 링크를 보내세요.</p>';
const showCode=code=>code.slice(0,4)+' – '+code.slice(4);
function invite(){
 if(location.hash==='#vs'&&mode==='home'&&!duel){history.replaceState(null,'',location.pathname+location.search);duelMenu();return}
 const match=/^#duel=([A-Z0-9]{8})$/i.exec(location.hash||'');
 if(match&&mode==='home'&&!duel)joinUI(match[1].toUpperCase())
}
function stripInvite(){if(/^#duel=/i.test(location.hash||''))try{history.replaceState(null,'',location.pathname+location.search)}catch{}}
function duelMenu(){
 leaveDuel();
 panel('종로의 주먹','친구와 대결',faces+rules,[
  ['<strong>온라인 방 만들기</strong><span>초대 링크를 보내 각자의 기기에서 대결합니다.</span>',()=>connectDuel(true),'choose'],
  ['<strong>방 코드로 참가</strong><span>친구가 보낸 코드 8자리를 입력하세요.</span>',()=>joinUI(),'choose'],
  ['<strong>한 PC에서 대결</strong><span>키보드 하나로 두 사람이 함께 플레이합니다.</span>',localUI,'choose']
 ],home)
}
function localUI(){
 panel('한 PC에서 대결','키보드 조작법',faces+twoKeys+'<p class="tip">1P는 위쪽 줄의 A와 D로, 2P는 아래쪽 줄의 좌우 방향키로 이동합니다. 공격 직전에 막으면 반격합니다.</p>'+rules,
 [big('대결 시작',()=>{duel=newDuel(true,true);beginSet()}),small('돌아가기',duelMenu)],duelMenu)
}
function joinUI(code=''){
 function submit(){
  let raw=$('roomInput').value.trim().toUpperCase().split('#DUEL=').pop().replace(/[\s–-]/g,'');
  if(!/^[A-Z0-9]{8}$/.test(raw)){$('roomError').textContent='영문과 숫자로 된 코드 8자리를 확인해 주세요.';$('roomInput').focus();return}
  close();connectDuel(false,raw)
 }
 panel('온라인 대전 · 2P',code?'대결 초대장':'방 코드로 참가',
  '<p class="lobbyhint">'+(code?'친구가 기다리는 방에 참가하시겠어요?':'친구에게 받은 방 코드나 초대 링크를 입력하세요.')+'</p><input id="roomInput" aria-label="방 코드" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="260" placeholder="방 코드 8자리"><p class="tip" id="roomError" role="status"></p>'+lobbyTip,
  [big('방에 참가',()=>{}),small('돌아가기',duelMenu)],duelMenu);
 $('roomInput').value=code;
 $('panel').querySelector('.brush').onclick=submit;
 $('roomInput').onkeydown=e=>{if(e.code==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();submit()}};
 if(!code)$('roomInput').focus()
}
function newDuel(local,host){
 return {local,host,mine:host?0:1,link:null,phase:'link',round:0,points:[0,0],both:0,time:60,wait:0,remoteHeld:{},remotePress:{},effects:[],sendIn:0,previous:-1,remoteAge:0,paused:false,epoch:0,zoom:1}
}
function leaveDuel(){
 const old=duel;duel=null;old?.link?.close();stripInvite();home()
}
function connectDuel(host,code){
 if(!code){
  const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code=Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>chars[n%32]).join('')
 }
 const d=duel=newDuel(false,host);d.code=code;
 panel('온라인 대전',host?'방 만드는 중':'참가하는 중','<p class="pending">연결을 확인하고 있어요.</p>',[small('취소',duelMenu)],duelMenu);
 d.link=openMatch({host,code,
  onWaiting(){if(duel===d)waitingRoom(d)},
  onOpen(){if(duel!==d)return;d.phase='ready';stripInvite();sfx('bell');readyPanel()},
  onData(data){if(duel===d)receiveDuel(d,data)},
  onEnd(reason){
    if(duel!==d)return;
    const ended=d.phase==='end',score=d.points.join('  :  ');
    leaveDuel();
    panel('온라인 대전',ended?'대결 종료':'방 연결 종료',(ended?'<div class="score">'+score+'</div>':'')+'<p>'+reason+'</p>',
     [big(host?'새 방 만들기':'다시 참가',()=>host?connectDuel(true):joinUI(code)),small('첫 화면',home)],home)
  }
 })
}
function waitingRoom(d){
 const url=new URL('./',location.href);url.hash='duel='+d.code;
 const canShare=typeof navigator.share==='function';
 panel('온라인 대전 · 1P','친구 초대',
  '<span class="tip">방 코드</span><span id="inviteCode">'+showCode(d.code)+'</span><p class="lobbyhint">친구에게 링크나 코드를 보내고<br>이 방을 열어 두세요.</p><input aria-label="초대 링크" class="roomURL" id="inviteURL" readonly><button class="brush" id="copyLink">초대 링크 복사</button>'+
  (canShare?'<button class="simple" id="shareInvite">링크 공유</button>':'')+'<p class="pending">친구를 기다리는 중</p>'+lobbyTip,[small('방 나가기',duelMenu)],duelMenu);
 const input=$('inviteURL');input.value=url.href;input.onclick=()=>input.select();
 const copy=async()=>{
  try{await navigator.clipboard.writeText(url.href);toast('초대 링크를 복사했습니다.')}catch{
   input.focus();input.select();toast('선택된 링크를 복사해 보내세요.')
  }
 };
 $('copyLink').onclick=copy;
 if(canShare)$('shareInvite').onclick=async()=>{try{await navigator.share({url:url.href,title:'종로의 주먹',text:'한판 붙자! 1대1 대결 초대장'})}catch(e){if(e.name!=='AbortError')copy()}}
}
function readyPanel(){
 const d=duel,rematch=d.phase==='end',paused=d.paused;
 const title=paused?'일시 정지':rematch?(d.points[0]>d.points[1]?'강태오':'도석진')+' 승리':'상대가 입장했어요';
 const score='<div class="score">1P 강태오　'+d.points[0]+' : '+d.points[1]+'　도석진 2P</div>';
 const info=d.local?'한 PC에서 대결':'내 캐릭터  ·  '+(d.mine+1)+'P '+vsNames[d.mine];
 const act=paused?'계속하기':rematch?'다시 대결':'준비 완료';
 const body=(rematch?score:faces)+(paused||rematch?'':rules)+(d.local?(paused?twoKeys:''):(!rematch?oneKeys():'')+'<p id="peerState" class="pending"></p>');
 panel(info,title,body,[big(act,()=>{
   if(d.local){if(paused)resumeDuel();else beginSet();return}
   d.both|=1;d.link.send({k:'ready',epoch:d.epoch});
   if(!checkReady())readyPanel()
  }),small(d.local?'첫 화면':'방 나가기',leaveDuel)]);
 if(!d.local)statusReady()
}
function statusReady(){
 const d=duel;
 if(!$('peerState'))return;
 $('peerState').textContent=d.both&2?'친구가 준비를 마쳤어요.':d.both&1?'친구의 준비를 기다리는 중':'두 사람 모두 준비하면 시작합니다.';
 if(d.both&1){const btn=$('panel').querySelector('.brush');btn.textContent='준비 완료';btn.disabled=true;btn.style.opacity='.64'}
}
function checkReady(){
 const d=duel;if(!d.host||d.both!==3)return false;
 if(d.paused){d.link.send({k:'resume',epoch:d.epoch});resumeDuel()}
 else beginSet();
 return true
}
function pauseDuel(remote=false){
 const d=duel;
 if(!d||isModal||d.paused||!['count','play','ko'].includes(d.phase))return;
 if(!remote&&!d.host){d.link.send({k:'pause',epoch:d.epoch});return}
 if(d.host)d.link?.send({k:'hold',epoch:d.epoch});
 d.paused=true;d.both=0;readyPanel()
}
function resumeDuel(){
 const d=duel;d.paused=false;d.both=0;d.epoch++;clearDuelKeys();close();
 if(d.phase==='play'||d.phase==='count'){d.phase='count';d.wait=2;d.shown=0}
}
function clearDuelKeys(){
 release();duel.remoteHeld={};duel.remotePress={};duel.previous=-1;duel.remoteAge=0;duel.sendIn=0
}
function beginSet(){
 const d=duel;d.round=0;d.points=[0,0];startRound()
}
function startRound(){
 const d=duel;d.both=0;d.shown=0;d.phase='count';d.wait=3;d.time=60;d.round++;d.epoch++;d.effects=[];d.zoom=1;
 if(d.host)d.link?.send({k:'round',round:d.round,epoch:d.epoch,score:d.points.slice()});
 close();stripInvite();clearDuelKeys();story=false;step=-1;stage=(d.round+1)%3;target=npc=null;
 hero=actor('hero',690,1,120);const two=actor('suit',990,-1,120);
 for(const a of [hero,two]){a.scale=1.06;a.pose='idle';a.rage=25;a.combo=0;a.flash=0}
 enemies=[two];actors=[hero,two];resetFX();setMode('fight');cam=(D-W)/2;
 if(d.host)fight=createDuel({players:actors,lo:465,hi:1215,onEvent:(name,a,amount)=>{
   const i=a===hero?0:1;duelEffect(name,i,amount||0);
   if(!d.local)d.effects.push([name,i,amount||0])
 }});
 if(d.local)$('hints').innerHTML=[['A D','F','G','S','W','H'],['← →','J','K','↓','↑','L']].map((row,i)=>'<div><b>'+(i+1)+'P</b>'+row.map((k,j)=>'<span><kbd>'+k+'</kbd>'+['이동','주먹','발차기','방어','회피','필살'][j]+'</span>').join('')+'</div>').join('');
 $('game').dataset.versus=d.local?'local':'online';show('duelClock');show('rageTwo');
 $('rightstats').querySelector('.portrait').className='portrait cast5';
 $('myname').textContent='1P 강태오';$('foename').textContent='도석진 2P';duelHUD();
}

const poses=['idle','walk','run','guard','dodge','jab','cross','kick','special','hurt','down'];
function duelEffect(name,i,n){
 const d=duel,a=actors[i];
 if(!a)return;
 if(name==='empty'&&!d.local&&i!==d.mine)return;
 if(name==='special')d.specialX=a.x;
 impact(name,a,n);
 if(name==='hit')sfx(n>=15?'kick':'punch');
 else if(['swing','step','dodge','parry','special'].includes(name))sfx(name);
 else if(name==='ko')sfx('down');
 else if(name==='guard')sfx('block')
}
function duelHUD(){
 const d=duel,[a,b]=actors;if(!d||!a||!b)return;
 const compact=innerWidth<420;
 $('life').textContent=compact?String(a.hp):a.hp+' / '+a.max;$('enemyLife').textContent=compact?String(b.hp):b.hp+' / '+b.max;
 $('health').style.width=100*a.hp/a.max+'%';$('enemyHealth').style.width=100*b.hp/b.max+'%';
 $('energy').style.width=a.rage+'%';$('energyTwo').style.width=b.rage+'%';
 $('ready').textContent=(a.rage>=100?'필살 준비':a.combo>=2?a.combo+'연타':'')+(!d.local&&!d.mine?'　나':'');
 $('danger').textContent=(!d.local&&d.mine?'나　':'')+(b.rage>=100?'필살 준비':b.combo>=2?b.combo+'연타':'');
 $('pointsA').textContent=d.points[0];$('pointsB').textContent=d.points[1];
 $('round').textContent=d.round+'회전';$('seconds').textContent=String(Math.ceil(d.time)).padStart(2,'0');
 $('seconds').style.color=d.time<=10?'#ff8856':'';
 document.querySelector('[data-key=special]').classList.toggle('charged',actors[d.mine].rage>=100);
}
function announceCount(){
 const d=duel,k=Math.ceil(d.wait);
 if(k===d.shown)return;
 d.shown=k;banner(k>0?(k===3?d.round+'회전　3':String(k)):'시작!');
 sfx(k>0?'click':'bell')
}
function winRound(winner){
 const d=duel;
 d.phase='ko';d.wait=2.12;d.winner=winner;d.sendIn=0;
 if(winner>=0)d.points[winner]++;
 for(const a of actors)if(a.hp>0){a.pose='idle';a.t=0}
 banner(winner<0?'무승부':(winner+1)+'P '+vsNames[winner]+' 승리');
 sfx(winner<0?'bell':d.local||d.mine===winner?'win':'loss');duelHUD()
}
function endSet(){
 const d=duel;d.phase='end';d.both=0;
 d.link?.send({k:'end',epoch:d.epoch});
 readyPanel()
}
function netState(d){
 d.link.send({k:'state',epoch:d.epoch,p:d.phase,t:round(d.time*100),w:round(d.wait*100),win:d.winner,
  a:actors.map(a=>[round(a.x*10),a.dir,poses.indexOf(a.pose),round(a.t*100),a.hp,a.rage,a.combo,round(a.flash*100)]),fx:d.effects.splice(0)});
}
function receiveDuel(d,o){
 if(duel!==d||!o||typeof o.k!=='string')return;
 if(o.k==='round'&&!d.host&&((d.both&1)||d.phase==='ko')){
  if(o.epoch!==d.epoch+1||!Number.isInteger(o.round)||o.round<1||o.round>10000)return;
  if(!Array.isArray(o.score)||o.score.length!==2||!o.score.every(n=>n===0||n===1))return;
  d.round=o.round-1;d.points=o.score.slice();startRound();return
 }
 if(o.epoch!==d.epoch)return;
 if(o.k==='ready'&&(d.paused||d.phase==='ready'||d.phase==='end')){
  d.both|=2;if(!checkReady())statusReady();return
 }
 if(o.k==='pause'&&d.host)return pauseDuel();
 if(o.k==='hold'&&!d.host)return pauseDuel(true);
 if(d.paused){
   if(o.k==='resume'&&!d.host&&(d.both&1))resumeDuel();
   return
 }
 if(d.host){
   if(o.k==='input'&&d.phase==='play'&&Number.isInteger(o.h)&&Number.isInteger(o.p)){
     d.remoteHeld=unpackKeys(o.h&127);
     d.remotePress=unpackKeys((o.p|packKeys(d.remotePress))&127);d.remoteAge=0
   }
   return
 }
 if(o.k==='end'&&d.phase==='ko'&&max(...d.points)>=2)return endSetGuest();
 if(o.k!=='state'||!['play','count','ko'].includes(d.phase)||!['play','count','ko'].includes(o.p))return;
 if(!Number.isFinite(o.t)||!Number.isFinite(o.w)||!Array.isArray(o.a)||o.a.length!==2)return;
 if(!o.a.every(a=>Array.isArray(a)&&a.length===8&&a.every(Number.isFinite)&&Number.isInteger(a[2])&&poses[a[2]]))return;
 for(let i=0;i<2;i++){
  const [x,dir,pose,t,hp,rage,combo,flash]=o.a[i],a=actors[i];
  const targetX=clamp(x/10,465,1215);a.goal=targetX;if(abs(targetX-a.x)>80)a.x=targetX;
  Object.assign(a,{dir:dir===-1?-1:1,pose:poses[pose],t:clamp(t/100,0,1),hp:round(clamp(hp,0,120)),rage:clamp(rage,0,100),combo:round(clamp(combo,0,99)),flash:clamp(flash/100,0,1)})
 }
 d.time=clamp(o.t/100,0,60);d.wait=clamp(o.w/100,0,3);
 if(Array.isArray(o.fx))for(const event of o.fx.slice(0,20)){
   if(Array.isArray(event)&&[0,1].includes(event[1])&&Number.isFinite(event[2]))duelEffect(event[0],event[1],round(clamp(event[2],0,120)))
 }
 if(o.p==='ko'&&d.phase!=='ko'&&[-1,0,1].includes(o.win))winRound(o.win);
 if(o.p==='count')announceCount();
 if(o.p==='play'&&d.phase==='count'){d.wait=0;announceCount();pressed={};d.sendIn=0}
 d.phase=o.p
}
function endSetGuest(){duel.phase='end';duel.both=0;readyPanel()}
function updateDuel(dt,frozen){
 const d=duel;
 if(!d||d.paused||d.phase==='end')return;
 d.sendIn-=dt;
 if(!d.host){
  for(const a of actors)if(a.goal!==undefined)a.x+=(a.goal-a.x)*(1-Math.exp(-dt*62));
  if(d.phase==='play'){
   const h=packKeys(held),p=packKeys(pressed);
   if(h!==d.previous||p||d.sendIn<=0){d.link.send({k:'input',epoch:d.epoch,h,p});pressed={};d.previous=h;d.sendIn=.12}
  }
  return
 }
 if(d.phase==='count'){
  d.wait=max(0,d.wait-dt);announceCount();
  if(!d.wait){d.phase='play';pressed={};secondPressed={};d.sendIn=0}
 }else if(d.phase==='play'){
  d.remoteAge+=dt;
  if(d.remoteAge>.48)d.remoteHeld={};
  if(!d.local&&d.remoteAge>3.2){pauseDuel();return}
  if(!frozen){
    const result=fight.step(dt,[held,d.local?secondHeld:d.remoteHeld],[pressed,d.local?secondPressed:d.remotePress]);
    d.remotePress={};pressed={};secondPressed={};
    if(result)winRound(result==='draw'?-1:result==='p1'?0:1)
  }
  if(d.phase==='play'){
   d.time=max(0,d.time-dt);
   if(!d.time)winRound(actors[0].hp===actors[1].hp?-1:actors[0].hp>actors[1].hp?0:1)
  }
 }else if(d.phase==='ko'){
  for(const a of actors){if(!a.hp)a.t=min(1,a.t+dt*2);a.flash=max(0,a.flash-7*dt)}
  d.wait-=dt;
  if(d.wait<=0){if(max(...d.points)>=2)endSet();else startRound();return}
 }
 if(!d.local&&(d.sendIn<=0||d.effects.length)){netState(d);d.sendIn=1/32}
}
function moveDuelCam(dt){
 const d=duel;const [a,b]=actors;
 const targetWidth=abs(a.x-b.x)+174;
 const z=clamp(W/targetWidth,.48,1);
 d.zoom=min(z,d.zoom+(z-d.zoom)*(1-Math.exp(-dt*6)));
 const width=W/d.zoom;
 cam=clamp((a.x+b.x)/2-width/2,0,max(0,D-width))
}
$('versus').onclick=duelMenu;
addEventListener('hashchange',invite);
addEventListener('pagehide',()=>{if(duel&&!duel.local)leaveDuel()});

home();invite();requestAnimationFrame(tick);
})();

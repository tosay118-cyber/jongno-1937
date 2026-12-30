(() => {
  'use strict';
  const version='jongno1937v1', sources=[
    'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js',
    'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js'
  ];
  let loading;
  function load(src){
    return new Promise((resolve,reject)=>{
      const tag=document.createElement('script');
      const done=()=>{
        clearTimeout(timer);tag.onload=tag.onerror=null;
        if(window.Peer)resolve(window.Peer);
        else{tag.remove();reject();}
      };
      const timer=setTimeout(done,9000);
      tag.src=src;tag.async=true;tag.referrerPolicy='no-referrer';
      tag.onload=tag.onerror=done;document.head.append(tag);
    });
  }
  function library(){
    if(window.Peer)return Promise.resolve(window.Peer);
    return loading??=load(sources[0]).catch(()=>load(sources[1])).finally(()=>{loading=null});
  }
  const network='대전 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.';
  const lost='상대와 연결이 끊어졌어요. 방을 다시 만들어 주세요.';
  const timeout='접속 시간이 초과됐어요. 방 코드와 네트워크를 확인해 주세요.';
  const unavailable='방을 찾을 수 없어요. 방 코드와 방장의 접속 여부를 확인해 주세요.';
  const unsupported='이 브라우저에서는 온라인 대전을 지원하지 않아요.';
  const close=c=>{try{c?.close()}catch{}};
  window.openMatch=function({code,host,onWaiting,onOpen,onData,onEnd}){
    const room=version+'-'+code;
    let peer,conn,done=false,ready=false,waiting=false,beat,deadline,retry,lastSeen;
    function write(packet){
      if(done||!conn?.open)return false;
      try{conn.send(packet);return !done}catch{return false}
    }
    function stop(reason){
      if(done)return;
      if(!reason&&ready)write(['leave']);
      done=true;
      clearTimeout(deadline);clearTimeout(retry);clearInterval(beat);
      document.removeEventListener('visibilitychange',resume);
      close(conn);
      try{peer?.destroy()}catch{}
      if(reason)onEnd?.(reason);
    }
    function limit(ms,reason){
      clearTimeout(deadline);
      deadline=setTimeout(()=>stop(reason),ms);
    }
    function heartbeat(){
      if(done||!ready)return;
      if(!document.hidden&&Date.now()-lastSeen>45000)return stop(lost);
      if(!write(['ping']))stop(lost);
    }
    function resume(){
      if(done||document.hidden)return;
      if(ready){lastSeen=Date.now();heartbeat()}
      else if(waiting&&!conn&&peer.disconnected)recover();
    }
    function recover(){
      if(done||ready||conn||!waiting||document.hidden)return;
      clearTimeout(retry);
      retry=setTimeout(()=>{
        if(done||conn||!peer.disconnected||document.hidden)return;
        try{limit(15000,network);peer.reconnect()}catch{stop(network)}
      },1200);
    }
    function bind(channel){
      if(!channel)return stop(network);
      if(done)return close(channel);
      conn=channel;limit(30000,timeout);
      channel.on('error',()=>stop(lost));
      channel.on('close',()=>stop(ready?'상대가 대전에서 나갔어요.':lost));
      channel.on('open',()=>{if(!host&&!write(['join']))stop(lost)});
      channel.on('data',msg=>{
        if(done||!Array.isArray(msg))return;
        lastSeen=Date.now();
        const [type,payload]=msg;
        if(!ready){
          if(type==='busy')return stop('이미 두 명이 대전 중이에요.');
          if(type!==(host?'join':'welcome'))return;
          if(host&&!write(['welcome']))return stop(lost);
          ready=true;clearTimeout(deadline);
          beat=setInterval(heartbeat,3000);
          onOpen?.();
        }else if(type==='leave')stop('상대가 대전에서 나갔어요.');
        else if(type==='data'&&payload&&typeof payload==='object')onData?.(payload);
      });
    }
    function connect(Peer){
      if(done)return;
      if(!/^[A-Z0-9]{8}$/.test(code))return stop('방 코드 여덟 자리를 확인해 주세요.');
      const options={secure:true};
      try{peer=host?new Peer(room,options):new Peer(options)}catch{return stop(unsupported)}
      limit(18000,network);
      document.addEventListener('visibilitychange',resume);
      peer.on('open',()=>{
        if(done||conn)return;
        clearTimeout(deadline);
        if(host){
          if(!waiting){waiting=true;onWaiting?.()}
        }else{
          try{bind(peer.connect(room,{label:version,reliable:true,serialization:'json'}))}
          catch{stop(network)}
        }
      });
      peer.on('connection',c=>{
        if(done||!host||c.label!==version)return close(c);
        if(!conn)return bind(c);
        // Never replace a reserved slot, including during the initial handshake.
        const expiry=setTimeout(()=>close(c),8000);
        c.on('open',()=>{try{c.send(['busy'])}catch{}setTimeout(()=>close(c),350)});
        c.on('close',()=>clearTimeout(expiry));
        c.on('error',()=>close(c));
      });
      peer.on('call',close);
      peer.on('close',()=>stop(ready?lost:network));
      peer.on('disconnected',()=>{
        if(done||ready)return;
        if(waiting&&!conn)recover();
        else if(!conn)stop(network);
      });
      peer.on('error',err=>{
        if(done||ready)return;
        if(err.type==='peer-unavailable'&&!host)return stop(unavailable);
        if(err.type==='unavailable-id')return stop('이미 사용 중인 방 코드예요. 새 방을 만들어 주세요.');
        if(err.type==='browser-incompatible')return stop(unsupported);
        if(err.type==='network'&&waiting&&!conn)return recover();
        if(err.type==='peer-unavailable'&&host)return;
        stop(network);
      });
    }
    library().then(connect,()=>stop('대전 기능을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'));
    return {send:payload=>ready&&write(['data',payload]),close:()=>stop()};
  };
})();

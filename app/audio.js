"use strict";

function createHarborAudio(){
  const prefix="rig-arcade.steel-stack.v2.";
  function preference(key,initial){
    try{return JSON.parse(localStorage.getItem(prefix+key))??initial;}catch{return initial;}
  }
  let effectsOn=preference("sound",true)===true, musicOn=preference("music",effectsOn)===true;
  const path=name=>"assets/audio/"+name+".wav?v=steel-strike-1";
  const names=["click","impact","drop","hoist-up","hoist-down","start","cut","miss","perfect","combo","milestone","record"];
  const music=new Audio();music.preload="none";music.loop=true;music.volume=.36;
  const samples=new Map(),clips=new Map(),delayed=new Set();
  let ctx,master,entered=false,motorName=null,stopMotor;
  try{
    const Context=window.AudioContext||window.webkitAudioContext;
    if(Context&&location.protocol!=="file:"){
      ctx=new Context({latencyHint:"interactive"});
      master=ctx.createGain();master.gain.value=.87;master.connect(ctx.destination);
    }
  }catch{ctx=null;}
  function media(name){
    if(!clips.has(name)){
      const clip=new Audio(path(name));clip.preload="auto";clips.set(name,clip);
    }
    return clips.get(name);
  }
  for(const name of names){
    if(ctx){
      fetch(path(name)).then(r=>{if(!r.ok)throw new Error();return r.arrayBuffer();})
        .then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>samples.set(name,buffer)).catch(()=>media(name));
    }else media(name);
  }
  function resumeContext(){
    if(ctx&&(ctx.state==="suspended"||ctx.state==="interrupted"))ctx.resume().catch(()=>{});
  }
  function voice(name,volume=1,pitch=1,offset=0){
    resumeContext();
    const buffer=samples.get(name);
    if(buffer){
      if(offset>=buffer.duration)return;
      const source=ctx.createBufferSource(),gain=ctx.createGain();
      source.buffer=buffer;source.playbackRate.value=pitch;gain.gain.value=volume;
      source.connect(gain);gain.connect(master);source.onended=()=>{source.disconnect();gain.disconnect();};
      source.start(ctx.currentTime,offset);
      return ()=>{
        gain.gain.setTargetAtTime(0,ctx.currentTime,.004);
        source.stop(ctx.currentTime+.015);
      };
    }
    const clip=media(name);
    clip.volume=Math.min(1,volume*.87);clip.playbackRate=pitch;
    clip.currentTime=offset;clip.play().catch(()=>{});
    return ()=>clip.pause();
  }
  function play(name,volume=1,pitch=1,delayMs=0){
    if(!effectsOn||document.hidden)return;
    if(!delayMs){voice(name,volume,pitch);return;}
    const timer=setTimeout(()=>{
      delayed.delete(timer);
      if(effectsOn&&!document.hidden)voice(name,volume,pitch);
    },delayMs);
    delayed.add(timer);
  }
  // Start once per movement. When a paused movement resumes, continue at its
  // current visual position instead of replaying the motor's starting transient.
  function move(name,elapsed=0){
    if(!effectsOn||document.hidden)name=null;
    if(motorName===name)return;
    stopMotor?.();stopMotor=undefined;motorName=name;
    if(name)stopMotor=voice(name,name==="hoist-up"?.46:.60,1,elapsed);
  }
  function updateMusic(){
    if(entered&&musicOn&&!document.hidden){
      if(!music.hasAttribute("src"))music.src=music.canPlayType("audio/mpeg")?"assets/audio/harbor-shift.mp3":"assets/audio/harbor-shift.wav";
      if(music.paused)music.play().catch(()=>{});
    }else music.pause();
  }
  music.addEventListener("error",()=>{
    if(music.getAttribute("src")==="assets/audio/harbor-shift.mp3"){
      music.src="assets/audio/harbor-shift.wav";updateMusic();
    }
  });
  function silence(allowClickTail=false){
    move(null);
    for(const timer of delayed)clearTimeout(timer);
    delayed.clear();
    for(const [name,clip] of clips)if(!allowClickTail||name!=="click")clip.pause();
    if(master){
      master.gain.cancelScheduledValues(ctx.currentTime);
      if(allowClickTail)master.gain.setTargetAtTime(0,ctx.currentTime+.082,.003);
      else master.gain.value=0;
    }
  }
  function unmute(){
    if(master){master.gain.cancelScheduledValues(ctx.currentTime);master.gain.value=.87;}
  }
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden)silence();
    else if(effectsOn){unmute();if(entered)resumeContext();}
    updateMusic();
  });
  return {
    get effectsOn(){return effectsOn;},get musicOn(){return musicOn;},play,move,
    enter(){entered=true;if(effectsOn)resumeContext();updateMusic();},
    setEffects(enabled){
      if(!enabled)play("click");
      effectsOn=enabled;
      if(enabled){unmute();play("click");}else silence(true);
    },
    setMusic(enabled){musicOn=enabled;updateMusic();}
  };
}

"use strict";

(() => {
  const get=id=>document.getElementById(id);
  const progress=get("load-progress"), status=get("load-status");
  const enter=get("enter-game"), retry=get("retry-load"), game=get("game-frame");
  const audio=typeof createHarborAudio==="function"?createHarborAudio():null;
  let assets, loaded=0;
  const meter=createLoadingMeter(progress,get("load-percent"));

  // Display decoded-asset progress at a readable pace, including on cache hits.
  function createLoadingMeter(bar,percentage){
    const millisecondsToFill=1500;
    let target=0, displayed=0, previousFrame=null, frame=0, finish;
    const finished=new Promise(resolve=>{finish=resolve;});
    bar.max=100;bar.value=0;percentage.textContent="0%";
    function draw(now){
      const elapsed=previousFrame===null?0:Math.min(80,now-previousFrame);
      previousFrame=now;
      displayed=Math.min(target,displayed+100*elapsed/millisecondsToFill);
      const value=Math.floor(displayed);
      if(value!==bar.value){bar.value=value;percentage.textContent=value+"%";}
      if(value===100){finish();return;}
      frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
    return {
      update(done,total){target=done===total?100:Math.floor(100*done/total);},
      finished,
      cancel(){cancelAnimationFrame(frame);finish();}
    };
  }

  function loadImage(src){
    const img=new Image();
    img.src=src;
    return img.decode().then(()=>img);
  }
  async function track(loading,total){
    const result=await loading;
    meter.update(++loaded,total);
    return result;
  }
  function showError(){
    meter.cancel();
    status.textContent="載入中斷，請重試";
    enter.disabled=true;enter.hidden=true;retry.hidden=false;
  }
  async function prepare(){
    try{
      if(typeof window.startSteelGame!=="function" || typeof window.createSteelScene!=="function" ||
         !window.SteelRules || typeof createSteelLeaderboard!=="function" || typeof createHarborAudio!=="function")throw new Error("Game scripts unavailable");
      const resources=[loadImage("assets/harbor-dusk.webp"),loadImage("assets/harbor-crane.webp"),
        get("arrival-art").decode(),document.fonts.load('24px "Harbor Pixel"',"吊掛人生")];
      const [background,craneArt]=await Promise.all(resources.map(resource=>track(resource,resources.length)));
      assets={background,craneArt};
      await meter.finished;
      status.textContent="載入完成";
      enter.disabled=false;enter.hidden=false;
    }catch{showError();}
  }
  // Include buttons created later by the stake picker and leaderboard forms.
  // The drop and sound switches handle their own accepted action and mute timing.
  document.addEventListener("click",event=>{
    const button=event.target.closest("button:enabled");
    if(button&&button.id!=="action"&&button.id!=="menu-sound")audio?.play("click");
  },true);
  enter.addEventListener("click",()=>{
    if(!assets||enter.disabled)return;
    enter.disabled=true;
    try{
      audio.enter();
      window.startSteelGame(assets,audio);
      game.inert=false;
      get("arrival").hidden=true;
      get("field").focus({preventScroll:true});
    }catch{showError();}
  });
  retry.addEventListener("click",()=>{retry.disabled=true;setTimeout(()=>location.reload(),110);});
  prepare();
})();

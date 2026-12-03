"use strict";

window.startSteelGame = function(assets,audio) {
  const $ = id => document.getElementById(id);
  const frameSlot=$("frame-slot");
  function fitFrame(){
    const {width,height}=frameSlot.getBoundingClientRect();
    const frame=$("game-frame");
    frame.style.setProperty("--fit",width/1080);
    frame.style.setProperty("--touch-target",(44*1080/Math.max(width,1))+"px");
    // Native modal dialogs live in the top layer, outside the scaled frame.
    const zoom=Math.max(1,width/465);
    const dialog=$("modal");
    const viewport=window.visualViewport;
    dialog.style.zoom=zoom;
    dialog.style.width=(width*.90/zoom)+"px";
    dialog.style.maxHeight=(Math.min(height*.87,(viewport?.height??height)-16)/zoom)+"px";
    if(viewport){
      dialog.style.top=(viewport.offsetTop/zoom)+"px";
      dialog.style.bottom=(Math.max(0,document.documentElement.clientHeight-viewport.height-viewport.offsetTop)/zoom)+"px";
    }
  }
  new ResizeObserver(fitFrame).observe(frameSlot);
  window.visualViewport?.addEventListener("resize",fitFrame);
  window.visualViewport?.addEventListener("scroll",()=>{if($("modal").open)fitFrame();});
  fitFrame();
  // One cell is one pixel; every HUD and menu icon uses the same eight-cell grid.
  const pixels={
    hook:["..###...","...#....","...#....","..##....",".##...#.",".##..##.","..####..","........"],
    trophy:[".######.","##.##.##","##.##.##",".######.","..####..","...##...","...##...","..####.."],
    pin:["..####..",".##..##.",".#....#.",".##..##.","..####..","..####..","...##...","...##..."],
    drop:["...##...","...##...","...##...",".#.##.#.","..####..","...##...","#......#","########"],
    play:["..#.....","..##....","..###...","..####..","..####..","..###...","..##....","..#....."],
    menu:["........",".######.",".######.","........",".######.","........",".######.","........"],
    meter:["..####..",".#....#.","#...#..#","#..#...#","#.##...#","##.....#",".######.","........"],
    layers:["...##...","..####..","###..###","..####..","#..##..#",".##..##.","...##...","........"],
    info:["..####..",".#....#.","#..##..#","#......#","#..##..#","#..##..#",".#....#.","..####.."],
    align:[".######.",".#....#.",".######.","........",".######.",".#....#.",".######.","........"],
    target:["..####..",".#....#.","#..##..#","#.#..#.#","#.#..#.#","#..##..#",".#....#.","..####.."],
    cut:["######..","#....#..","######..","........","..######","..#....#","..######","........"],
    miss:["........",".#....#.","..#..#..","...##...","...##...","..#..#..",".#....#.","........"],
    mute:["...#....","..##....","####.#.#","####..#.","####.#.#","..##....","...#....","........"],
    sound:["...#....","..##..#.","####.#.#","####.#.#","####.#.#","..##..#.","...#....","........"],
    music:["..######","..#....#","..######","..#....#","..#....#",".##...##","###..###",".#....#."]
  };
  function icon(el,key) {
    if(el.firstElementChild && el.dataset.icon===key)return;
    el.dataset.icon=key;el.setAttribute("aria-hidden","true");
    const img=document.createElement("canvas");img.width=8;img.height=8;
    const c=img.getContext("2d");c.fillStyle=getComputedStyle(el).color;
    pixels[key].forEach((row,y)=>{for(let x=0;x<row.length;x++)if(row[x]==="#")c.fillRect(x,y,1,1);});
    el.replaceChildren(img);
  }
  document.querySelectorAll("[data-icon]").forEach(el=>icon(el,el.dataset.icon));

  const cfg=SteelRules.config, scene=createSteelScene($("field"),assets);
  const prefix="rig-arcade.steel-stack.v2.";
  function read(key,initial) {try{return JSON.parse(localStorage.getItem(prefix+key))??initial;}catch{return initial;}}
  function save(key,value) {try{localStorage.setItem(prefix+key,JSON.stringify(value));return true;}catch{return false;}}
  const scoreOK=v=>Number.isSafeInteger(v)&&v>=0;
  function records(key){
    const all=read(key,[]);return Array.isArray(all)?all.filter(r=>r && scoreOK(r.floor)&&Number.isFinite(r.date)&&typeof r.name==="string"): [];
  }
  const two=n=>String(n).padStart(2,"0");
  const texts={perfect:"PERFECT",good:"GOOD",cut:"切邊",miss:"落空"};
  const numberFormat=new Intl.NumberFormat("zh-TW",{maximumFractionDigits:2});
  const hudFormat=new Intl.NumberFormat("zh-TW",{minimumFractionDigits:2,maximumFractionDigits:2});
  const points=cents=>numberFormat.format(cents/100);
  const wallet={credit:cfg.initialCredit,stake:10,round:0,pending:null,totalStaked:0,totalPaid:0,shots:[],unclaimed:0,roundingRemainder:0};
  const modal=$("modal"), content=$("dialog-content"), action=$("action");
  let best=read("best",0), sound=audio.effectsOn, music=audio.musicOn;
  if(!scoreOK(best))best=0;
  let history=records("history");
  best=history.reduce((highest,tower)=>Math.max(highest,tower.floor),best);
  const board=createSteelLeaderboard(read,save);
  if(best>0||history.length)board.restore(best);
  const fieldRanks=$("field-ranking-list"), rankStatus=$("field-ranking-status");
  const rankAction=$("field-ranking-action");
  let ownStanding=null;
  // A number (including zero) keeps the first finished score until the invitation opens.
  let firstInvite=read("first-ranking-invite",null);
  let firstResultOpen=false;
  const hadSavedResult=best>0||history.length>0;
  function canEnroll(){return board.available&&!board.player&&!scoreOK(firstInvite)&&(firstInvite==="shown"||hadSavedResult);}
  function showRankAction(){
    rankAction.hidden=!board.available||(!board.player&&!canEnroll());
    rankAction.textContent=board.player
      ? (ownStanding?"我的名次 · 第 "+ownStanding.rank+" 名":"查看我的名次")
      : "首次登榜 · "+best+"F";
  }
  const fieldSides=$("field-sides"),rail=$("inspection-rail"),scale=$("inspection-scale"),award=$("inspection-award");
  const rankingPanel=fieldRanks.closest("aside");
  function placeRail(){
    rail.classList.toggle("on-right",rankingPanel.offsetHeight+20>fieldSides.clientHeight-rail.offsetHeight);
  }
  const sideResize=new ResizeObserver(placeRail);
  sideResize.observe(fieldSides);sideResize.observe(rankingPanel);
  const ticks=Array.from({length:cfg.milestone},(_,index)=>{
    const tick=document.createElement("i");tick.setAttribute("aria-hidden","true");
    tick.dataset.count=(index+1)+"/"+cfg.milestone;scale.append(tick);return tick;
  });
  scale.setAttribute("aria-valuemax",cfg.milestone);
  let awardTime=0;
  let rankingRevision=0, updateOpenStandings=null;
  let recordTimer, recordAtGround=null;
  function celebrateRecord(floor,improvedRank){
    if(s.mode==="miss"||s.mode==="returning"){
      if(!recordAtGround||floor>=recordAtGround.floor)recordAtGround={floor,improvedRank};
      return;
    }
    const note=$("record-notice");
    note.textContent="恭喜，刷新個人最高紀錄！ "+floor+"F"+(improvedRank?" · 升至第 "+improvedRank+" 名":"");
    note.hidden=false;cue("record");
    clearTimeout(recordTimer);recordTimer=setTimeout(()=>{note.hidden=true;},3200);
  }
  function paintFieldRanking(result,queriedId=board.player){
    rankingRevision++;
    const player=board.player;
    if(player){
      if(queriedId&&board.clean(queriedId).toLowerCase()===player.toLowerCase())ownStanding=result.mine;
      else ownStanding=result.top.find(row=>row.name.toLowerCase()===player.toLowerCase())??ownStanding;
    }
    showRankAction();
    const rows=result.top.slice(0,10).map(player=>{
      const row=document.createElement("li");
      const rank=document.createElement("span"), id=document.createElement("span"), floor=document.createElement("b");
      rank.className="rank-number";rank.textContent=two(player.rank);
      id.className="rank-id";id.textContent=player.name;id.title=player.name;
      floor.textContent=player.floor+"F";row.append(rank,id,floor);return row;
    });
    fieldRanks.replaceChildren(...rows);fieldRanks.hidden=!rows.length;
    rankStatus.textContent=rows.length?"":"尚無登榜成績";rankStatus.hidden=rows.length>0;
  }
  async function refreshFieldRanking(){
    if(!board.available){
      rankStatus.textContent="共用榜尚未開放";rankStatus.hidden=false;return;
    }
    if(document.hidden)return;
    const revision=++rankingRevision;
    try{
      const result=await board.sync(celebrateRecord);
      if(revision===rankingRevision){
        paintFieldRanking(result);
        if(modal.open&&updateOpenStandings)await updateOpenStandings(result);
      }
    }catch(error){
      if(revision===rankingRevision){
        rankStatus.textContent=board.pending?"成績待同步 · "+error.message:"暫時無法更新排行榜";rankStatus.hidden=false;
      }
    }
  }
  let activeDock=null, lastTime=performance.now(), cameraAtMiss=0;
  const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
  const s={mode:"aim",floor:0,top:{x:0,width:cfg.maxWidth},stack:[],camY:0,craneFloor:0,x:0,
    beamWidth:cfg.maxWidth,combo:0,tier:0,age:0,last:"",impact:0,clip:null,contact:null,fallTime:cfg.dropDuration,releaseFloor:0};
  const stakeButtons=cfg.stakes.map(stake=>{
    const b=button(String(stake),event=>{
      if (wallet.pending || s.mode!=="aim" || stake*100>wallet.credit) return;
      wallet.stake=stake;refresh();
      if(event.detail>0)$("field").focus({preventScroll:true});
    });
    b.dataset.stake=stake;$("stakes").append(b);return b;
  });
  const multiplier=rate=>(rate/100).toFixed(2)+"×";
  const liveCells=document.querySelectorAll("[data-live]");
  const rateRows=SteelRules.speeds.map(speed=>{
    const row=document.createElement("tr");
    const header=document.createElement("th");header.scope="row";header.textContent=speed.label;row.append(header);
    for(const grade of ["perfect","good","cut","miss"]){
      const cell=document.createElement("td");cell.textContent=multiplier(speed.rates[grade]);row.append(cell);
    }
    $("speed-rates").append(row);return row;
  });
  let displayedTier=-1;
  function showSpeed(){
    if(displayedTier===s.tier)return;
    displayedTier=s.tier;
    const speed=SteelRules.speeds[s.tier];
    $("speed-name").textContent=speed.label;$("speed-name").dataset.tier=s.tier;
    for(const cell of liveCells)cell.textContent=multiplier(speed.rates[cell.dataset.live]);
    rateRows.forEach((row,i)=>row.classList.toggle("current",i===s.tier));
  }
  function outOfCredit(){return wallet.credit<cfg.stakes[0]*100;}
  function cue(key){audio.play(key);}
  function soundUI() {
    $("menu-sound").setAttribute("aria-pressed",String(sound));
    $("menu-sound").setAttribute("aria-label",sound?"關閉音效":"開啟音效");
    $("menu-sound").lastElementChild.textContent=sound?"音效開":"音效關";
    icon($("menu-sound").firstElementChild,sound?"sound":"mute");
    $("menu-music").setAttribute("aria-pressed",String(music));
    $("menu-music").setAttribute("aria-label",music?"關閉音樂":"開啟音樂");
    $("menu-music").lastElementChild.textContent=music?"音樂開":"音樂關";
  }
  function setSound(value){sound=value;save("sound",sound);audio.setEffects(sound);soundUI();}
  function showInspectionProgress(){
    const floor=s.mode==="miss"||s.mode==="returning"?0:s.floor;
    const paid=!award.hidden;
    const count=paid?cfg.milestone:floor%cfg.milestone;
    const target=floor-count+cfg.milestone;
    $("next-inspection").textContent=target+"F";
    $("bank-label").textContent=paid?"已領":"待領";
    $("pending-bonus").textContent=points(paid?wallet.shots[0].bonus:wallet.unclaimed);
    rail.classList.toggle("paid",paid);
    scale.setAttribute("aria-valuenow",count);
    scale.setAttribute("aria-valuetext",target+"F 驗收，本段已完成 "+count+" 層，共 "+cfg.milestone+" 層");
    ticks.forEach((tick,i)=>{
      tick.classList.toggle("filled",i<count);
      tick.classList.toggle("current",i===count-1);
    });
  }
  function refresh(){
    showRankAction();
    $("floor").textContent=two(s.floor);$("floor-live").textContent=two(s.floor);$("best").textContent=two(best);
    const width=Math.round(s.top.width*10)/10;
    $("width").textContent=String(width);$("width-bar").style.transform="scaleX("+s.top.width/cfg.maxWidth+")";
    $("combo").textContent=s.combo;
    const locked=s.mode!=="aim";
    if (!locked && !outOfCredit() && wallet.stake*100>wallet.credit) {
      wallet.stake=cfg.stakes.filter(n=>n*100<=wallet.credit).at(-1);
    }
    for(const b of stakeButtons){
      const stake=Number(b.dataset.stake);
      b.disabled=locked||stake*100>wallet.credit;
      b.setAttribute("aria-pressed",String(stake===wallet.stake));
    }
    $("round-id").textContent=String(Math.max(1,wallet.round)).padStart(3,"0");
    $("stake-value").textContent=wallet.stake;
    showInspectionProgress();
    const prize=wallet.pending?0:(wallet.shots[0]?.payout??0);
    $("prize").textContent=hudFormat.format(prize/100);
    $("balance").textContent=hudFormat.format(wallet.credit/100);
    $("actual-return").textContent=wallet.totalStaked?(wallet.totalPaid/wallet.totalStaked*100).toFixed(1)+"%":"—";
    $("zone").textContent=s.floor<10?"日落港區":s.floor<30?"港區上空":"雲端工地";
    const modes={
      aim:["吊掛中","押 "+wallet.stake+" 點落梁","點擊工地或按空白鍵下注落梁"],
      fall:["落梁中","已押 "+wallet.stake+" 點","鋼梁已鬆鉤，落地結算"],
      balance:["鋼梁搖晃中","等待鋼梁站穩","正在判定支撐是否穩定"],
      slip:["鋼梁滑落","鋼梁滑落","本發未能站穩"],
      settle:["鋼梁就位","已派彩","下一根鋼梁準備中"],
      miss:["吊掛工程失敗","本發派回 0 點","即將自動回到地面"],
      returning:["回到最下層","回到最下層","抵達 0F 後可再次落梁"]
    };
    const [status,label,hint]=!locked&&outOfCredit()
      ? ["點數不足","免費補充 1,000 點","補充模擬點數再繼續吊裝"] : modes[s.mode];
    $("status").textContent=status;action.lastElementChild.textContent=label;action.title=hint;
    action.disabled=locked;
    icon(action.firstElementChild,s.mode==="aim"?"drop":"play");
  }
  function beginAim(){
    s.mode="aim";s.age=0;s.beamWidth=s.top.width;s.contact=null;
    SteelRules.startSwing(s,s.floor);showSpeed();s.clip=null;
    $("verdict").className="verdict";refresh();
  }
  function resetTower(){
    Object.assign(s,{floor:0,top:{x:0,width:cfg.maxWidth},stack:[],camY:0,craneFloor:0,combo:0,last:""});
    wallet.unclaimed=0;beginAim();
  }
  function release(){
    const stake=wallet.stake, debit=stake*100;
    if(s.mode!=="aim"||wallet.pending||wallet.credit<debit)return;
    award.hidden=true;awardTime=0;
    wallet.round++;
    wallet.pending={round:wallet.round,stake,floor:s.floor+1,tier:s.tier};
    wallet.credit-=debit;
    s.mode="fall";s.releaseFloor=s.floor;s.age=0;cue("drop");refresh();
    $("announce").textContent="落梁已押 "+stake+" 點，餘額 "+points(wallet.credit)+" 點。";
  }
  function settleBet(kind){
    const bet=wallet.pending;
    if(!bet) return;
    let bonus=0;
    if(kind==="miss")wallet.unclaimed=0;
    else {
      wallet.unclaimed=wallet.unclaimed*cfg.bonusGrowth+bet.stake*100*cfg.contribution;
      if(bet.floor%cfg.milestone===0){
        const exact=wallet.unclaimed+wallet.roundingRemainder;
        bonus=Math.round(exact);wallet.roundingRemainder=exact-bonus;wallet.unclaimed=0;
      }
    }
    const payout=bet.stake*SteelRules.speeds[bet.tier].rates[kind]+bonus, debit=bet.stake*100;
    wallet.pending=null;
    wallet.credit+=payout;wallet.totalStaked+=debit;wallet.totalPaid+=payout;
    wallet.shots.unshift({...bet,kind,payout,bonus,net:payout-debit});
    wallet.shots.length=Math.min(3,wallet.shots.length);
    const rows=wallet.shots.map(shot=>{
      const row=document.createElement("div");row.className="bet-row";
      const speed=SteelRules.speeds[shot.tier];
      const fields=["#"+String(shot.round).padStart(3,"0")+" · "+shot.floor+"F",texts[shot.kind],speed.label+" "+multiplier(speed.rates[shot.kind]),"押 "+shot.stake,"派 "+points(shot.payout),"淨 "+(shot.net>0?"+":"")+points(shot.net)];
      fields.forEach((value,i)=>{
        const cell=document.createElement("span");cell.textContent=value;
        if(i===1)cell.className=shot.kind;
        if(i===5)cell.className=shot.net>=0?"good":"cut";
        row.append(cell);
      });
      if(shot.bonus){
        const detail=document.createElement("small");detail.className="bonus-detail";
        detail.textContent=shot.floor+"F 驗收獎金 +"+points(shot.bonus)+" 點（含於本注派彩）";row.append(detail);
      }
      return row;
    });
    $("shots").replaceChildren(...rows);
    $("announce").textContent=texts[kind]+"，押 "+bet.stake+" 點，派回 "+points(payout)+" 點，餘額 "+points(wallet.credit)+" 點。";
    return payout;
  }
  function land(){
    if(s.mode!=="fall"||!wallet.pending)return;
    const result=SteelRules.judge(s.top,s.x);
    if(result.width>0&&result.width<=cfg.balanceWidth){
      s.contact=result;s.mode="balance";s.age=0;
      const verdict=$("verdict");
      verdict.className="verdict show";verdict.firstElementChild.textContent="鋼梁搖晃中";
      verdict.lastElementChild.textContent="支撐 "+result.width+" / "+s.beamWidth+" 像素";
      $("announce").textContent="鋼梁已接觸塔頂，等待站穩。";
      audio.play("impact",.78,1.05);
      if(!reducedMotion.matches)navigator.vibrate?.(20);
      refresh();return;
    }
    finishLanding(result);
  }
  function finishLanding(result){
    const speed=SteelRules.speeds[wallet.pending.tier];
    const payout=settleBet(result.kind);
    s.last=result.kind;s.age=0;
    if(result.kind==="miss"){
      s.mode="miss";s.combo=0;cameraAtMiss=s.camY;
      const verdict=$("verdict");
      verdict.className="verdict show failed";verdict.firstElementChild.textContent="吊掛工程失敗";
      verdict.lastElementChild.textContent=(s.contact?"鋼梁滑落 · ":"")+"本塔 "+s.floor+"F"+(board.player?" · 個人最高 "+best+"F":"")+" · 本發派回 0 點";
      $("announce").textContent="吊掛工程失敗。本塔 "+s.floor+" 層，本發派回 0 點。";
      history=[{name:"本機",floor:s.floor,date:Date.now()},...history].slice(0,20);save("history",history);
      if(board.available&&!board.player&&firstInvite===null){
        firstInvite=read("first-ranking-invite",null)??s.floor;
        save("first-ranking-invite",firstInvite);
      }
      if(board.finish(s.floor))refreshFieldRanking();
      cue("miss");refresh();return;
    }
    s.floor++;s.mode="settle";
    const widthRatio=s.beamWidth/cfg.maxWidth;
    s.impact=(.65+.35*widthRatio)*(result.kind==="cut"?.75:1);
    if(!s.contact)audio.play("impact",.87+.13*s.impact,1.08-.16*widthRatio);
    s.combo=result.kind==="perfect"?s.combo+1:0;
    s.clip=result.clip??null;
    s.top={x:result.x,width:result.width};s.stack.push({...s.top,n:s.floor});
    if(s.stack.length>64)s.stack.shift();
    if(s.floor>best){best=s.floor;save("best",best);}
    const big=s.combo>=5;
    const verdict=$("verdict");verdict.className="verdict show"+(big?" combo":"");
    const grade=result.kind==="good"?"GOOD · 修邊":texts[result.kind];
    verdict.firstElementChild.textContent=grade+(big?" ×"+s.combo:"");
    const bonus=wallet.shots[0].bonus;
    verdict.lastElementChild.textContent=speed.label+" "+multiplier(speed.rates[result.kind])+" · 派回 "+points(payout)+" 點";
    if(bonus){
      verdict.className="verdict";
      $("award-floor").textContent=s.floor+"F 驗收通過";
      $("award-points").textContent="+"+points(bonus);
      $("award-detail").textContent=grade+" · 本發合計派回 "+points(payout)+" 點";
      award.hidden=false;awardTime=2.4;
      $("announce").textContent="恭喜玩家！"+s.floor+" 樓驗收通過，驗收獎金 "+points(bonus)+" 點已入帳。本發合計派回 "+points(payout)+" 點。";
    }
    if(!s.contact&&!reducedMotion.matches)navigator.vibrate?.(Math.round(23*s.impact));
    if(result.kind==="cut")audio.play("cut",.68,1,85);
    if(bonus)audio.play("milestone",.82,1,150);
    else if(result.kind==="perfect")audio.play(big?"combo":"perfect",.78,1,150);
    refresh();
  }
  function advanceReturn(elapsed){
    if(firstResultOpen&&modal.open)return;
    s.age+=elapsed;
    if(s.age<cfg.missDuration)return;
    if(s.mode==="miss"){
      if(scoreOK(firstInvite)){
        s.age=cfg.missDuration;
        if(modal.open||offerFirstResult())return;
      }
      s.mode="returning";
      const verdict=$("verdict");
      verdict.className="verdict show";verdict.firstElementChild.textContent="回到最下層";
      verdict.lastElementChild.textContent="目的樓層 0F";
      $("announce").textContent="回到最下層。";refresh();
    }
    const progress=Math.min(1,(s.age-cfg.missDuration)/cfg.returnDuration);
    const remaining=reducedMotion.matches?0:1-progress*progress*(3-2*progress);
    s.camY=cameraAtMiss*remaining;s.craneFloor=s.floor*remaining;
    if(progress===1){
      resetTower();
      $("announce").textContent="已抵達 0F。";
      if(recordAtGround){celebrateRecord(recordAtGround.floor,recordAtGround.improvedRank);recordAtGround=null;}
    }
  }
  function advance(now){
    const elapsed=Math.max(0,(now-lastTime)/1000);lastTime=now;
    if(document.hidden)return;
    if(s.mode==="miss"||s.mode==="returning"){advanceReturn(elapsed);return;}
    if(modal.open||activeDock)return;
    const dt=Math.min(.05,elapsed);
    if(!award.hidden){
      awardTime-=dt;
      if(awardTime<=0){award.hidden=true;showInspectionProgress();}
    }
    if(s.mode==="aim"){
      SteelRules.advanceSwing(s,s.floor,dt);showSpeed();
    }else{
      s.age+=dt;
      if(s.mode==="fall"&&s.age>=s.fallTime)land();
      else if(s.mode==="balance"&&s.age>=cfg.balanceDuration){
        if(SteelRules.holdsAfterRock(s.contact.width,s.beamWidth))finishLanding(s.contact);
        else{
          s.mode="slip";s.age=0;
          $("verdict").firstElementChild.textContent="鋼梁滑落";
          $("announce").textContent="鋼梁失去支撐，正在滑落。";
          refresh();
        }
      }else if(s.mode==="slip"&&s.age>=cfg.slipDuration)finishLanding({kind:"miss"});
      else if(s.mode==="settle"&&s.age>=cfg.settleDuration)beginAim();
      if(s.mode==="miss")return;
    }
    if(s.mode==="settle"){
      const t=Math.min(1,s.age/cfg.cameraDuration);
      s.craneFloor=s.floor-1+t*t*(3-2*t);
    }
    const targetCamera=s.craneFloor-Math.min(s.craneFloor*.35,2);
    s.camY+=(targetCamera-s.camY)*(1-Math.exp(-dt*6));
  }
  function act(){
    if(modal.open||activeDock||document.hidden||s.mode!=="aim")return;
    cue("click");
    if(outOfCredit()){wallet.credit+=cfg.initialCredit;refresh();}
    else release();
    scene.render(s);
  }
  function closeDock(restoreFocus=false){
    if(!activeDock)return;
    const trigger=activeDock;
    $(trigger.getAttribute("aria-controls")).hidden=true;
    trigger.setAttribute("aria-expanded","false");
    activeDock=null;
    lastTime=performance.now();
    if(restoreFocus)trigger.focus({preventScroll:true});
  }
  function toggleDock(trigger){
    const wasOpen=activeDock===trigger;
    closeDock();
    if(wasOpen)return;
    advance(performance.now());
    if(modal.open||trigger.disabled)return;
    activeDock=trigger;
    const panel=$(trigger.getAttribute("aria-controls"));
    panel.hidden=false;trigger.setAttribute("aria-expanded","true");
    const first=panel.querySelector("button:enabled");
    first?.focus({preventScroll:true});
  }
  function paragraph(text){const el=document.createElement("p");el.textContent=text;return el;}
  function button(label,handler,klass=""){const el=document.createElement("button");el.type="button";el.textContent=label;el.className=klass;el.addEventListener("click",handler);return el;}
  function listRows(target,rows,ranking=false,personalRank=0) {
    if(!rows.length){target.append(paragraph(ranking?"還沒有玩家登榜。":"第一局結束後，成績會記錄在這裡。"));return;}
    rows.forEach((r,i)=>{
      const row=document.createElement("div");row.className="list-row";
      const no=document.createElement("b"),name=document.createElement("span"),score=document.createElement("b");
      no.textContent=two(ranking?r.rank:i+1);name.textContent=ranking?r.name:new Date(r.date).toLocaleString("zh-TW",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});
      if(ranking&&r.rank===personalRank)row.classList.add("mine");
      score.textContent=r.floor+" F";row.append(no,name,score);target.append(row);
    });
  }
  function rankPanel(forResult,score,firstResult=false){
    const form=document.createElement("form");form.className="submit";
    const input=document.createElement("input");input.maxLength=16;input.required=true;
    input.setAttribute("aria-label","玩家 ID");input.placeholder="輸入玩家 ID";input.autocomplete="nickname";
    input.value=board.player;
    const send=document.createElement("button");send.type="submit";send.textContent=forResult?"首次登榜":"查詢名次";
    const output=document.createElement("div");output.setAttribute("aria-live","polite");
    form.append(input,send);content.append(form,output);
    let lastView="";
    function renderStandings(id,result){
      const mine=result.mine;
      const snapshot=JSON.stringify([id,mine,result.top,result.local,result.persistent]);
      if(lastView===snapshot)return;
      lastView=snapshot;output.replaceChildren();
      if(id){
        const mineLine=paragraph(mine?mine.name+"　｜　第 "+mine.rank+" 名　·　個人最高 "+mine.floor+"F":id+" 尚無登榜成績。");
        mineLine.className="personal-rank";output.append(mineLine);
      }
      const caption=document.createElement("small");caption.textContent=(result.local?"本機玩家榜":"玩家總榜")+" · 前十名";
      output.append(caption);listRows(output,result.top,true,mine?.rank);
      if(result.persistent===false)output.append(paragraph("此瀏覽器無法保存本機成績。"));
    }
    async function display(id,posting){
      updateOpenStandings=null;lastView="";
      send.disabled=true;input.readOnly=true;output.replaceChildren(paragraph("讀取排名中…"));
      try{
        const revision=rankingRevision;
        const result=posting?await board.enroll(id,score):await board.standings(id);
        if(posting||revision===rankingRevision)paintFieldRanking(result,id);
        if(posting)refreshFieldRanking();
        if(posting&&firstResult&&form.isConnected&&modal.open){
          modal.close();
          return;
        }
        renderStandings(id,result);
        if(form.isConnected){
          const follow=async shared=>{
            let current=shared;
            if(id&&id!==board.player){
              const mine=shared.top.find(row=>row.name.toLowerCase()===id.toLowerCase());
              current=mine?{...shared,mine}:await board.standings(id);
            }
            if(updateOpenStandings===follow)renderStandings(id,id?current:{...current,mine:null});
          };
          updateOpenStandings=follow;
        }
        if(posting)send.textContent="已登榜";
      }catch(error){output.replaceChildren(paragraph(error.message));}
      finally{
        const locked=forResult&&Boolean(board.player);send.disabled=locked;input.readOnly=locked;
      }
    }
    form.addEventListener("submit",e=>{
      e.preventDefault();if(send.disabled)return;
      const id=board.clean(input.value);if(!id){input.focus();output.replaceChildren(paragraph("請輸入玩家 ID。"));return;}
      display(id,forResult);
    });
    if(!forResult)display(input.value,false);
  }
  function show(kind,score=best,firstResult=false){
    closeDock(true);
    firstResultOpen=firstResult;
    updateOpenStandings=null;
    const titles={metrics:["SITE GAUGES","施工儀表"],payouts:["PAYTABLE","本發派彩"],ledger:["DROP LOG","落梁帳本"],info:["FIELD MANUAL","吊掛人生玩法"],ranking:["LEADERBOARD","玩家排行榜"],history:["SHIFT HISTORY","遊玩紀錄"],result:["LEADERBOARD","首次登榜"]};
    content.replaceChildren();$("dialog-kicker").textContent=titles[kind][0];$("dialog-title").textContent=titles[kind][1];
    $("dismiss").textContent=firstResult?"略過，繼續吊裝":kind==="result"?"繼續吊裝":"關閉";
    for(const name of ["metrics","payouts","ledger"])$(name+"-view").hidden=kind!==name;
    if(kind==="info"){
      const ol=document.createElement("ol");
      for(const text of [
        "選擇 10、20、50 或 100 點。鋼梁會繞吊臂末端左右擺動，同一趟也會加速和減速。對齊塔頂時按落梁、點工地或按空白鍵，鬆鉤時才扣點。",
        "鬆鉤時鎖定畫面上的位置和速度。三種速度使用相同的落點判定，派彩依鬆鉤速度與接合結果計算。完整倍率可在「本發派彩」查看。",
        "兩側邊緣對齊是 PERFECT，保留當前寬度。突出 1 個遊戲像素是 GOOD，修掉 1 像素。突出 2 像素以上算切邊，只留下有支撐的部分。沒有重疊就直接落空。重疊 1～4 像素會先左右搖晃，穩住機率等於重疊寬度除以本根梁寬。完全對齊一定穩住。滑落派回 0 點。下一根沿用留下的寬度。",
        "落空時會在原樓層停留 "+cfg.missDuration+" 秒。首局會先邀請你輸入名稱登榜，送出或略過後，吊車才會回到 0F。登榜後，每座塔結束時會自動同步新紀錄。已入帳點數保留，餘額低於 10 點可免費補充 1,000 點。"
      ]){const li=document.createElement("li");li.textContent=text;ol.append(li);}
      content.append(ol,paragraph("每成功一層，待領獎金乘 1.25，再加本次押注的 10%。每十層全數派回，落空則清除這段待領獎金。每次押 10 點並連成十層，可額外領約 33.25 點。"),paragraph("參考模型假設慢速、標準、快速各占投注額 25%、50%、25%，各速度最終精準／穩定／切邊／失敗（含滑落）占 25%、25%、30%、20%，每注獨立。基礎派彩 "+SteelRules.baseReturn+"% 加驗收獎金 "+SteelRules.bonusReturn+"%，合計 "+(SteelRules.baseReturn+SteelRules.bonusReturn)+"%。個人返還依實際落點計算。"));
    }else if(kind==="result"){
      if(scoreOK(firstInvite)){
        firstInvite="shown";save("first-ranking-invite",firstInvite);
      }
      if(firstResult)$("dialog-title").textContent="首局完成！把成績登上排行榜";
      const total=document.createElement("div");total.className="end-score";total.textContent=two(score);
      const unit=document.createElement("small");unit.textContent="F";total.append(unit);
      content.append(total,paragraph(firstResult
        ?"這一局搭到 "+score+"F。輸入玩家名稱登榜後，吊車會自動回到起點。之後突破最高樓層會自動更新。"
        :"這是你在此瀏覽器的最高樓層。輸入玩家名稱登榜，之後突破紀錄會自動更新。"));
      rankPanel(true,score,firstResult);
    }else if(kind==="ranking"){
      if(board.available){
        if(canEnroll())content.append(button("首次登榜 · "+best+"F",()=>show("result")));
        rankPanel(false);
      }else content.append(paragraph("共用排行榜尚未開放。你可以在「遊玩紀錄」查看這台裝置的成績。"));
    }else if(kind==="history")listRows(content,history);
    if(!modal.open)modal.showModal();
  }
  function offerFirstResult(){
    const saved=read("first-ranking-invite",firstInvite);
    if(scoreOK(saved)&&board.available&&!board.player){
      show("result",saved,true);
      return true;
    }
    firstInvite="shown";
    return false;
  }
  rankAction.addEventListener("click",()=>show(canEnroll()?"result":"ranking"));
  $("field").addEventListener("pointerdown",e=>{if(e.isPrimary&&e.button===0&&s.mode==="aim"&&!outOfCredit()){e.preventDefault();$("field").focus({preventScroll:true});act();}});
  action.addEventListener("click",act);
  document.addEventListener("keydown",e=>{
    if(e.code==="Escape"&&activeDock){e.preventDefault();closeDock(true);return;}
    if(modal.open||activeDock||e.altKey||e.ctrlKey||e.metaKey||!(e.code==="Space"||e.code==="Enter"))return;
    if(e.target.closest("button,input,a") && e.target!==action)return;
    if(e.repeat){e.preventDefault();return;}
    e.preventDefault();act();
  });
  $("menu-sound").addEventListener("click",()=>setSound(!sound));
  $("menu-music").addEventListener("click",()=>{
    music=!music;save("music",music);audio.setMusic(music);soundUI();
  });
  document.querySelectorAll("[data-open]").forEach(b=>b.addEventListener("click",()=>show(b.dataset.open)));
  const menuTrigger=$("menu-button");
  menuTrigger.addEventListener("click",()=>toggleDock(menuTrigger));
  document.addEventListener("click",e=>{
    if(!activeDock||e.target.closest(".menu-wrap"))return;
    closeDock();
    if(e.target.closest("#field,#action")){e.preventDefault();e.stopPropagation();}
  },true);
  $("dismiss").addEventListener("click",()=>modal.close());
  modal.addEventListener("close",()=>{lastTime=performance.now();});
  document.addEventListener("visibilitychange",()=>{lastTime=performance.now();refreshFieldRanking();});
  window.addEventListener("storage",event=>{if(event.key===prefix+"rank")refreshFieldRanking();});
  window.addEventListener("online",refreshFieldRanking);
  async function pollRankings(){
    await refreshFieldRanking();
    if(board.available)setTimeout(pollRankings,5000);
  }
  function frame(now){
    const wasReturning=s.mode==="returning";
    advance(now);
    // Recover the invitation if the previous session ended during the two-second hold.
    if(scoreOK(firstInvite)&&s.mode==="aim"&&!document.hidden&&!modal.open&&!activeDock)offerFirstResult();
    const visible=!document.hidden&&!modal.open;
    if(visible&&(!activeDock||s.mode==="miss"||s.mode==="returning"||wasReturning))scene.render(s);
    if(visible&&!activeDock&&s.mode==="settle"&&s.age<cfg.cameraDuration)audio.move("hoist-up",s.age);
    else if(visible&&!activeDock&&s.mode==="returning"&&s.floor>0&&!reducedMotion.matches)
      audio.move("hoist-down",s.age-cfg.missDuration);
    else audio.move(null);
    requestAnimationFrame(frame);
  }
  soundUI();beginAim();pollRankings();cue("start");requestAnimationFrame(frame);
};

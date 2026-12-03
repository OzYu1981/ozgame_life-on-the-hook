"use strict";

// File previews keep a device board. Web players use the shared ranking service.
function createSteelLeaderboard(read,save) {
  const clean=id=>id.normalize("NFKC").trim();
  const key=id=>clean(id).toLowerCase();
  const local=location.protocol==="file:";
  const onPages=location.hostname.endsWith(".github.io");
  const endpoint=onPages?document.querySelector('meta[name="pages-ranking-api"]')?.content.trim():"";
  const available=!onPages||Boolean(endpoint);
  let entries=read("rank",[]);
  if(!Array.isArray(entries))entries=[];
  let owner=read("rank-owner","");
  if(typeof owner!=="string"||!/^[a-f0-9]{48}$/.test(owner)){
    owner=Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,"0")).join("");
    save("rank-owner",owner);
  }
  function localBoard(id,score){
    const stored=read("rank",entries);
    const rows=(Array.isArray(stored)?stored:entries).filter(r=>r&&typeof r.name==="string"&&Number.isSafeInteger(r.floor)&&r.floor>=0&&Number.isFinite(r.date));
    if(score!==undefined)rows.push({name:id,floor:score,date:Date.now()});
    rows.sort((a,b)=>b.floor-a.floor||a.date-b.date);
    const best=new Map();
    for(const row of rows)if(!best.has(key(row.name)))best.set(key(row.name),row);
    entries=Array.from(best.values());
    const persistent=score===undefined||save("rank",entries);
    const ranked=entries.map((r,i)=>({...r,rank:i+1}));
    return {top:ranked.slice(0,10),mine:ranked.find(r=>key(r.name)===key(id)),local:true,persistent};
  }
  async function standings(id="",score){
    id=clean(id);
    if(local)return localBoard(id,score);
    const posting=score!==undefined;
    if(!available)throw new Error("共用排行榜尚未開放。");
    const url=new URL(endpoint||"api/ranking",location.href);
    if(!posting)url.searchParams.set("id",id);
    const options=posting?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,score,owner})}:{};
    let response;
    try{response=await fetch(url,{...options,cache:"no-store",signal:AbortSignal.timeout(6000)});}
    catch{throw new Error("暫時連不上排行榜，請再試一次。");}
    if([404,405,501].includes(response.status))throw new Error("共用排行榜尚未連線，請稍後再試。");
    if(response.status===409)throw new Error("這個 ID 已在另一個瀏覽器使用。可以查詢它的名次，或換個 ID 提交。");
    if(!response.ok)throw new Error("排行榜暫時無法讀寫，請稍後再試。");
    return response.json();
  }
  // The previous version saved this ID only after a successful submission.
  let player=read("player-id","");
  if(typeof player!=="string")player="";
  let recordFloor=-1, confirmedFloor=-1, awaitingNotice=-1, enrolling=null, refreshing=null;
  function activePlayer(){
    if(!player){
      const saved=read("player-id","");
      if(typeof saved==="string")player=saved;
    }
    return player;
  }
  function completedKey(){return "finished-best."+key(player);}
  function bestFinished(){
    const cached=read(completedKey(),-1);
    return Math.max(recordFloor,Number.isSafeInteger(cached)?cached:-1);
  }
  function remember(floor){
    const old=bestFinished();
    recordFloor=Math.max(old,floor);
    if(floor>old)save(completedKey(),floor);
  }
  // This high-water mark remains available after a reload or a lost response.
  function finish(floor){
    if(activePlayer()){
      if(floor>bestFinished()){
        remember(floor);
        awaitingNotice=floor;
      }
      return true;
    }
    if(enrolling){enrolling.floor=Math.max(enrolling.floor,floor);return true;}
    return false;
  }
  async function enroll(id,floor){
    if(activePlayer()||enrolling)throw new Error("登錄資料更新中。");
    enrolling={floor};
    try{
      const result=await standings(id,floor);
      player=result.mine.name;save("player-id",player);
      confirmedFloor=result.mine.floor;
      if(enrolling.floor>confirmedFloor)awaitingNotice=enrolling.floor;
      remember(Math.max(enrolling.floor,result.mine.floor));
      return result;
    }finally{enrolling=null;}
  }
  async function sync(onRecord){
    if(!activePlayer())return standings();
    if(refreshing)return refreshing;
    async function update(){
      let result=await standings(player);
      const previousRank=result.mine?.rank;
      confirmedFloor=result.mine?.floor??-1;
      if(confirmedFloor>=0)remember(confirmedFloor);
      while(bestFinished()>confirmedFloor){
        const goal=bestFinished();
        result=await standings(player,goal);
        confirmedFloor=result.mine.floor;
        remember(confirmedFloor);
      }
      if(awaitingNotice>=0&&confirmedFloor>=awaitingNotice){
        if(confirmedFloor===awaitingNotice){
          const rank=result.mine.rank;
          onRecord(confirmedFloor,rank<previousRank?rank:null);
        }
        awaitingNotice=-1;
      }
      return result;
    }
    refreshing=update();
    try{return await refreshing;}finally{refreshing=null;}
  }
  return {standings,clean,enroll,finish,sync,available,
    restore(floor){if(activePlayer())remember(floor);},
    get pending(){return Boolean(activePlayer())&&bestFinished()>confirmedFloor;},
    get player(){return activePlayer();}};
}

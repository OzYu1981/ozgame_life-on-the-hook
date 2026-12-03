"use strict";

globalThis.SteelRules = (() => {
  const config = Object.freeze({
    maxWidth:158, swing:187, floorHeight:22,
    dropDuration:.56, cameraDuration:.64, settleDuration:.72, missDuration:2, returnDuration:1,
    balanceWidth:4, balanceDuration:1.05, slipDuration:.32,
    initialCredit:100000, stakes:Object.freeze([10,20,50,100]),
    milestone:10, bonusGrowth:1.25, contribution:.10
  });
  // Each rate is cents returned per whole point wagered, inclusive of the stake.
  const speeds = [
    {label:"慢速",weight:.25,rates:{perfect:170,good:100,cut:35,miss:0}},
    {label:"標準",weight:.50,rates:{perfect:190,good:110,cut:40,miss:0}},
    {label:"快速",weight:.25,rates:{perfect:210,good:120,cut:45,miss:0}}
  ];
  const distribution={perfect:.25,good:.25,cut:.30,miss:.20};
  const baseReturn=speeds.reduce((total,speed)=>total+speed.weight*
    Object.entries(distribution).reduce((sum,[grade,weight])=>sum+weight*speed.rates[grade],0),0);
  const bonusReturn=100*(1-distribution.miss)*config.contribution;
  function newSweep(motion){
    let next=1+Math.random()*2.65;
    if(Math.abs(next-motion.drive)<.50)next=next<2.3?next+.72:next-.72;
    motion.sweep={from:motion.drive,to:next,age:0,duration:.55+Math.random()*.90};
  }
  function sample(motion,floor){
    const direction=floor%2?-1:1;
    const velocity=Math.abs(config.swing*Math.cos(motion.phase)*motion.drive);
    motion.tier=velocity<250?0:velocity<390?1:2;
    motion.x=direction*config.swing*Math.sin(motion.phase);
  }
  function startSwing(motion,floor){
    motion.drive=1+Math.random()*2.65;newSweep(motion);
    motion.phase=(Math.random()<.5?Math.PI/2:Math.PI*1.5)+(Math.random()-.5)*.7;
    sample(motion,floor);
  }
  function advanceSwing(motion,floor,dt){
    while(dt>0){
      const sweep=motion.sweep, step=Math.min(dt,sweep.duration-sweep.age), previous=motion.drive;
      sweep.age+=step;
      const t=Math.min(1,sweep.age/sweep.duration);
      motion.drive=sweep.from+(sweep.to-sweep.from)*t*t*(3-2*t);
      motion.phase=(motion.phase+step*(previous+motion.drive)/2)%(2*Math.PI);
      dt-=step;
      if(t>=1)newSweep(motion);
    }
    sample(motion,floor);
  }
  // All beams inherit the supporting width. Snap the left edge once on the
  // canvas pixel grid, including when an odd width puts the centre on a half pixel.
  function beamLeft(x,width){return Math.round(x-width/2);}
  function judge(top,x){
    const left=beamLeft(x,top.width), support=beamLeft(top.x,top.width);
    const sharedLeft=Math.max(left,support), sharedRight=Math.min(left,support)+top.width;
    const overlap=sharedRight-sharedLeft;
    if(overlap<=0)return {kind:"miss",x,width:0};
    const offset=left-support, overhang=Math.abs(offset);
    if(!overhang)return {kind:"perfect",x:top.x,width:top.width};
    return {
      kind:overhang===1?"good":"cut",
      x:sharedLeft+overlap/2,width:overlap,
      clip:{dir:Math.sign(offset),width:overhang,x:offset<0?left+overhang/2:left+top.width-overhang/2}
    };
  }
  function holdsAfterRock(supported,width,random=Math.random){
    return supported===width||random()<supported/width;
  }
  return {config,speeds,baseReturn,bonusReturn,startSwing,advanceSwing,beamLeft,judge,holdsAfterRock};
})();

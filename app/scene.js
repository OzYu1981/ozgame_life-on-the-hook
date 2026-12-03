"use strict";

window.createSteelScene = function(canvas, {background,craneArt}) {
  const ctx = canvas.getContext("2d");
  const harbor = document.createElement("canvas");
  harbor.width=background.naturalWidth;harbor.height=background.naturalHeight;
  const g=harbor.getContext("2d");g.drawImage(background,0,0);
  const fade=g.createLinearGradient(0,0,0,harbor.height*.13);
  fade.addColorStop(0,"transparent");fade.addColorStop(1,"black");
  g.globalCompositeOperation="destination-in";g.fillStyle=fade;g.fillRect(0,0,harbor.width,harbor.height);
  const cfg = SteelRules.config;
  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  const W = 560;
  let H = 860;
  const iron = "#303436", dark = "#413627", gold = "#e8a546", light = "#ffdc87";
  function resize() {
    // A single logical pixel grid keeps sprites, rigging and the port in register.
    H = Math.max(1,Math.round(W*canvas.clientHeight/Math.max(1,canvas.clientWidth)));
    canvas.width=W;canvas.height=H;
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function rect(x,y,w,h,color) {
    if(w<=0 || h<=0)return;
    ctx.fillStyle=color;
    ctx.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));
  }
  function poly(points,color) {
    ctx.beginPath(); ctx.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  function line(x,y,x2,y2,color,width=1) {
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function stripe(x,y,w,h,base="#e7b454") {
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();rect(x,y,w,h,base);
    for(let i=x-h;i<x+w;i+=12)poly([i,y,i+6,y,i+6-h,y+h,i-h,y+h],iron);
    ctx.restore();
  }
  function backdrop(height) {
    const scroll=height*cfg.floorHeight;
    const sky=ctx.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,"#374866");sky.addColorStop(.55,"#817c9d");sky.addColorStop(1,"#d5a1a0");
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    // Low buildings slide away slowly. The upper sky continues above the image.
    const harborY=scroll*.48;
    ctx.globalAlpha=Math.max(0,1-height/38);
    rect(0,0,W,H,"#ab8295");ctx.globalAlpha=1;
    if(harborY<H && background.complete && background.naturalWidth){
      const sw=Math.min(harbor.width,harbor.height*W/H);
      ctx.imageSmoothingEnabled=true;
      ctx.drawImage(harbor,(harbor.width-sw)*.48,0,sw,harbor.height,0,harborY,W,H);
      ctx.imageSmoothingEnabled=false;
    }
    ctx.globalAlpha=Math.min(.7,height/48);
    for(let i=0;i<27;i++){
      const y=((i*97+scroll*.1)%(H+12))-6;
      rect(W*((i*47+13)%101)/101,y,i%6===0?2:1,1,"#fff3dd");
    }
    ctx.globalAlpha=Math.min(.55,height/30);
    for(let i=0;i<8;i++){
      const y=((i*131+scroll*.68)%(H+90))-45;
      const x=W*(((i*37+13)%103)/103)-42,w=37+(i%4)*21;
      rect(x,y,w,3,"#f6d9c3");rect(x+8,y-3,w*.68,3,"#f6d9c3");
      rect(x-8,y+3,w+17,2,"#d7c3c5");
    }
    ctx.globalAlpha=1;
  }
  function crane(top, groundY, pivotX) {
    if(!craneArt.complete||!craneArt.naturalWidth)return;
    // Join two matching truss bays. This keeps the cab, sheave and lattice
    // at their original scale while moving the jib tip to the field centre.
    const unit=W/2110, tip=pivotX-10, nose=180, removed=960;
    const left=tip-removed*unit, imageY=top+21-424*unit;
    const seam=612, pitch=73;
    const mastX=left+1722*unit, mastY=imageY+seam*unit;
    const bottom=Math.min(groundY,H+4);
    ctx.save();ctx.imageSmoothingEnabled=true;
    for(let y=mastY;y<bottom;y+=pitch*unit){
      ctx.drawImage(craneArt,1722,seam,153,pitch,mastX,y,153*unit,pitch*unit+.35);
    }
    ctx.drawImage(craneArt,0,0,nose,seam,tip,imageY,nose*unit+.25,seam*unit+.4);
    const joint=nose+removed;
    ctx.drawImage(craneArt,joint,0,2136-joint,seam,tip+nose*unit,imageY,(2136-joint)*unit,seam*unit+.4);
    ctx.restore();
  }
  function girder(cx,y,w,active=false) {
    const x=SteelRules.beamLeft(cx,w), h=cfg.floorHeight;
    y=Math.round(y);
    const edge=active?"#53392e":"#293b40", face=active?"#a15536":"#547073";
    const highlight=active?"#ffcf84":"#c6cbbb", mid=active?"#db8d51":"#82948b";
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    rect(x,y,w,h,edge);
    poly([x,y,x+w-3,y,x+w,y+2,x+3,y+3],highlight);
    rect(x+1,y+3,w-2,2,mid);
    rect(x+3,y+6,w-6,11,face);
    rect(x+3,y+6,w-6,2,edge);
    rect(x+3,y+15,w-6,2,mid);
    for(let n=0,px=x+8;px<x+w-6;px+=27,n++){
      poly([px,y+7,px+3,y+8,px+4,y+16,px,y+16],edge);
      rect(px,y+8,1,7,highlight);
      rect(px+7,y+10,2,2,edge);
      rect(px+7,y+10,1,1,mid);
      if(n%2===0)rect(px+12,y+12,6,1,mid);
    }
    rect(x,y+17,w,2,highlight);rect(x+1,y+19,w-2,2,mid);
    if(w>35){
      for(const end of [x+3,x+w-12]){rect(end,y+3,9,2,edge);rect(end+2,y+3,3,1,highlight);}
    }
    ctx.restore();
  }
  function hoist(pivot,rail,hookX,hookY) {
    const steel="#43424a", glint="#ccb89a", shadow="#563d34";
    for(const offset of [-3,3]){
      line(pivot+offset,rail,hookX+offset,hookY-7,steel,1.9);
      line(pivot+offset-.65,rail,hookX+offset-.65,hookY-7,glint,.55);
    }
    rect(pivot-7,rail-3,14,5,shadow);rect(pivot-6,rail-4,12,2,"#ecc080");
    ctx.beginPath();ctx.arc(pivot,rail,4.5,0,2*Math.PI);
    ctx.fillStyle=steel;ctx.fill();rect(pivot-1,rail-2,3,3,glint);
    poly([hookX-5,hookY-10,hookX+4,hookY-10,hookX+7,hookY-6,hookX+5,hookY+1,hookX,hookY+4,hookX-6,hookY],shadow);
    poly([hookX-4,hookY-9,hookX+4,hookY-9,hookX+5,hookY-5,hookX+1,hookY,hookX-4,hookY-1],"#d6934c");
    rect(hookX-1,hookY-7,3,3,"#53494a");rect(hookX,hookY-7,2,1,"#ffd18d");
    ctx.beginPath();ctx.moveTo(hookX,hookY+1);ctx.lineTo(hookX-1,hookY+5);
    ctx.bezierCurveTo(hookX-1,hookY+10,hookX+6,hookY+10,hookX+6,hookY+4);ctx.strokeStyle=steel;ctx.lineWidth=2.7;ctx.stroke();
  }
  function foundation(cx,y) {
    const x=cx-85, low=H+15;
    if(y>low)return;
    rect(x+7,y+7,156,low-y,"#38454a");
    for(let py=y+13;py<low;py+=37){
      for(let px=x+12;px<x+150;px+=48){
        rect(px,py,45,31,"#29353c");line(px,py,px+43,py+31,"#748078",3);
        line(px+43,py,px,py+31,"#526365",3);rect(px+9,py+7,4,2,"#bc9c55");
      }
      rect(x+7,py+31,156,6,"#516165");rect(x+6,py+31,158,2,"#82908a");
    }
    const deckLeft=SteelRules.beamLeft(cx,cfg.maxWidth);
    rect(deckLeft,y+3,cfg.maxWidth,9,"#3d4747");stripe(deckLeft,y+3,cfg.maxWidth,5);
    rect(deckLeft,y,cfg.maxWidth,3,"#c9c5a9");rect(x+7,y+9,156,2,iron);
  }
  function ground(camY) {
    const y=H-22+camY;
    if(y>H)return;
    rect(0,y,W,22,"#303b40");rect(0,y,W,3,"#8e8776");rect(0,y+4,W,2,"#55594f");
    for(let x=0;x<W;x+=45){rect(x,y+9,22,2,"#69706a");rect(x+12,y+15,19,1,"#4d5a5c");}
    for(const x of [W*.065,W*.13,W*.82]){
      poly([x,y,x+4,y-13,x+33,y-13,x+38,y],iron);
      stripe(x+4,y-10,29,7,"#c8a55d");
    }
  }
  function render(s) {
    ctx.setTransform(1,0,0,1,0,0);backdrop(s.camY);
    const reduce=motionPreference.matches;
    const strong=s.combo>=5&&s.last==="perfect";
    // The steelwork takes the load, rebounds, then settles. Keep the distant
    // harbor and DOM controls steady so the player can read the next landing.
    const impact=!reduce&&s.mode==="settle"&&s.age<.27?s.impact*Math.exp(-s.age*14):0;
    const shakeY=impact*4.8*Math.cos(s.age*75);
    const shakeX=impact*(s.last==="cut"?2.8:.85)*Math.sin(s.age*89);
    ctx.save();ctx.translate(Math.round(shakeX),Math.round(shakeY));
    const center=Math.round(W*.49), row=cfg.floorHeight;
    const cx=x=>center+x;
    const baseY=H*.73+s.camY*row;
    const boomTop=116+(s.camY-s.craneFloor)*row;
    crane(boomTop,H-22+s.camY*row,center);
    ground(s.camY*row);
    foundation(cx(0),baseY);
    for(let i=Math.max(0,s.stack.length-Math.ceil(H/row)-1);i<s.stack.length;i++){
      const slab=s.stack[i], slabY=baseY-slab.n*row;
      if(s.mode==="returning"&&slab.n>Math.ceil(s.craneFloor))continue;
      girder(cx(slab.x),slabY,slab.width);
      if(slab.n%5===0){
        const signX=W-87;
        rect(signX,slabY,30,13,"#363d39");
        ctx.fillStyle=light;ctx.font="bold 9px Consolas, monospace";ctx.fillText(slab.n+"F",signX+3,slabY+10);
      }
    }
    const flyX=cx(SteelRules.beamLeft(s.x,s.beamWidth)+s.beamWidth/2), boomY=boomTop+21, rope=H*.29;
    const hangY=boomY+Math.sqrt(rope*rope-s.x*s.x)+37;
    const detached=s.mode!=="aim";
    // Recover the unloaded hook towards its fixed sheave after release.
    const afterMiss=s.mode==="returning"?Math.max(0,s.age-cfg.missDuration):0;
    const missed=s.mode==="miss"||s.mode==="returning";
    let freeAge=s.mode==="fall"?s.age:s.fallTime+(missed?afterMiss:s.age);
    if(s.contact&&s.mode!=="balance")freeAge+=cfg.balanceDuration+(missed?cfg.slipDuration:0);
    const dx=detached?s.x*Math.exp(-freeAge*4):s.x;
    const length=rope-(detached?Math.min(20,freeAge*65):0);
    const hookX=center+dx,hookY=boomY+Math.sqrt(length*length-dx*dx)+7;
    hoist(center,boomY,hookX,hookY);
    if(!detached){
      const half=s.beamWidth*.34;
      for(const end of [flyX-half,flyX+half]){
        line(hookX+2,hookY+7,end,hangY-1,"#56443d",2.2);
        line(hookX+2,hookY+6,end,hangY-2,"#dab486",.7);
        rect(end-2,hangY-2,4,3,"#d6a45e");
      }
      girder(flyX,hangY,s.beamWidth,true);
    }else if(s.contact&&(s.mode==="balance"||s.mode==="slip"||missed)){
      const pivotX=cx(s.contact.x),pivotY=Math.round(baseY-s.releaseFloor*row);
      const dir=s.contact.clip?.dir??(s.floor%2?-1:1);
      const rocking=s.mode==="balance";
      const t=rocking?Math.min(1,s.age/cfg.balanceDuration):0;
      const slip=rocking?0:s.mode==="slip"?Math.min(1,s.age/cfg.slipDuration):1;
      const angle=dir*(Math.sin(t*Math.PI*4)*(.22-.08*t)+.55*slip*slip+.7*afterMiss);
      ctx.save();
      ctx.translate(pivotX+dir*slip*(s.contact.width+9),pivotY+17*slip*slip+420*afterMiss+460*afterMiss*afterMiss);
      ctx.rotate(reduce?angle*.16:angle);ctx.translate(-pivotX,-pivotY);
      girder(flyX,pivotY-row,s.beamWidth,true);ctx.restore();
    }else if(s.mode==="fall"||missed){
      const target=baseY-s.releaseFloor*row-row;
      const y=s.mode==="fall"?hangY+Math.max(0,target-hangY)*Math.min(1,s.age/s.fallTime)**2:target+420*afterMiss+460*afterMiss*afterMiss;
      if(s.mode!=="returning")girder(flyX,y,s.beamWidth,true);
      else{
        ctx.save();ctx.translate(flyX,y);ctx.rotate(Math.sign(s.x-s.top.x)*afterMiss*.7);girder(0,0,s.beamWidth,true);ctx.restore();
      }
    }
    if(s.mode==="settle"){
      const y=baseY-s.floor*row, t=s.age;
      if(s.clip){
        ctx.save();ctx.translate(cx(s.clip.x)+s.clip.dir*t*44,y+430*t*t);
        ctx.rotate(s.clip.dir*t*1.85);girder(0,0,s.clip.width,true);ctx.restore();
      }
      if(!reduce && t<.36){
        for(let i=0;i<(strong?17:8);i++){
          const d=i%2===0?1:-1;
          const px=cx(s.top.x)+d*(s.top.width*.45+t*(27+(i%5)*13));
          rect(px,y+row-4-t*(55+(i%4)*16)+180*t*t,2+(i%2),2,i%3?"#ffdf91":"#ffab55");
        }
      }
    }
    ctx.restore();
  }
  return {render};
};

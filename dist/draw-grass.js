(function(){
'use strict';

const CELL=26;
const FLOWERS=[['#f3df8a','#e2a94b'],['#fdfbf2','#e2a94b'],['#f4cdd4','#e6b35a'],['#c9ddf0','#e7c268'],['#dfd1ec','#e5b962']];
let drawMode=false,drawBlades=[],drawStrokes=[],grid=null,gridW=1,gridH=1,claimMap=null;
let activePointer=null,lastPt=null,travel=0,stroke=null,downT=0,downPt=null,moved=0,petTarget=null;
const drawBtn=document.getElementById('drawMode');

function isDrawMode(){return drawMode;}
function hasDrawGrass(){return drawBlades.some(b=>!b.dying);}
function clearDrawGrass(){drawBlades.length=0;drawStrokes.length=0;}

function addDrawBlade(x,y){
  if(drawBlades.length>2400)drawBlades.splice(0,150);
  const hue=78+Math.random()*18,sat=(20+Math.random()*10).toFixed(0);
  const lig=(44+Math.random()*12).toFixed(0),alp=(0.65+Math.random()*0.20).toFixed(2);
  drawBlades.push({
    x,y,h:7+Math.random()*7.5,bend:(Math.random()-0.5)*8.5,phase:Math.random()*Math.PI*2,
    w:1.45+Math.random()*0.5,growth:0,speed:1.5+Math.random()*1.7,
    color:`hsla(${hue.toFixed(0)},${sat}%,${lig}%,${alp})`,
    seed:Math.random()<0.2,flower:Math.random()<0.065?(1+((Math.random()*5)|0)):0,
    fallDir:0,next:null,dying:false
  });
}

function seedDrawAt(x,y,count){
  for(let i=0;i<count;i++){
    const a=Math.random()*6.284,r=Math.random()*14;
    const bx=x+Math.cos(a)*r,by=y+Math.sin(a)*r*0.5;
    addDrawBlade(Math.min(w-4,Math.max(4,bx)),Math.min(h-4,Math.max(4,by)));
  }
}

function cellIdx(x,y){
  let cx=(x/CELL)|0,cy=(y/CELL)|0;
  if(!(cx>=0))cx=0;if(!(cy>=0))cy=0;
  if(cx>=gridW)cx=gridW-1;if(cy>=gridH)cy=gridH-1;
  return cy*gridW+cx;
}

function rebuildDrawGrid(){
  gridW=Math.max(1,Math.ceil(w/CELL));
  gridH=Math.max(1,Math.ceil(h/CELL));
  const n=gridW*gridH;
  if(!grid||grid.length!==n)grid=new Array(n);
  for(let i=0;i<n;i++)grid[i]=null;
  for(let k=0;k<drawBlades.length;k++){
    const b=drawBlades[k];
    b.next=null;
    if(b.dying)continue;
    const idx=cellIdx(b.x,b.y);
    b.next=grid[idx];grid[idx]=b;
  }
}

function buildDrawClaims(list){
  const n=gridW*gridH;
  if(!claimMap||claimMap.length!==n)claimMap=new Array(n);
  for(let i=0;i<n;i++)claimMap[i]=0;
  for(let k=0;k<list.length;k++){
    const s=list[k];
    if(s.leaving||s.gone||!s.target||!s.target.isDraw)continue;
    claimMap[cellIdx(s.target.x,s.target.y)]++;
  }
}

function cellScan(px,py,radius,fn){
  if(!grid)return;
  const x0=Math.max(0,((px-radius)/CELL)|0),x1=Math.min(gridW-1,((px+radius)/CELL)|0);
  const y0=Math.max(0,((py-radius)/CELL)|0),y1=Math.min(gridH-1,((py+radius)/CELL)|0);
  for(let gy=y0;gy<=y1;gy++){
    const row=gy*gridW;
    for(let gx=x0;gx<=x1;gx++){
      let b=grid[row+gx];
      while(b){fn(b);b=b.next;}
    }
  }
}

function drawBladeNear(px,py,radius){
  let hit=false;const r2=radius*radius;
  cellScan(px,py,radius,b=>{
    if(hit||b.dying||b.growth<0.4)return;
    const dx=b.x-px,dy=b.y-py;
    if(dx*dx+dy*dy<=r2)hit=true;
  });
  return hit;
}

function biteDrawPatch(px,py,radius){
  const r2=radius*radius;let n=0;
  cellScan(px,py,radius,b=>{
    if(b.dying||b.growth<0.4)return;
    const dx=b.x-px,dy=b.y-py;
    if(dx*dx+dy*dy<=r2){b.dying=true;b.fallDir=b.x<px?-1:1;n++;}
  });
  return n;
}

function findDrawGrass(s){
  if(!grid||!drawBlades.length)return null;
  let best=null,bestScore=1e9,flower=null,bestFlowerScore=1e9;
  const ccx=Math.max(0,Math.min(gridW-1,(s.x/CELL)|0));
  const ccy=Math.max(0,Math.min(gridH-1,(s.y/CELL)|0));
  const fx=Math.cos(s.a),fy=Math.sin(s.a);
  for(let ring=1;ring<=14&&!best;ring++){
    for(let oy=-ring;oy<=ring;oy++){
      const gy=ccy+oy;if(gy<0||gy>=gridH)continue;
      for(let ox=-ring;ox<=ring;ox++){
        const gx=ccx+ox;if(gx<0||gx>=gridW)continue;
        const idx=gy*gridW+gx;
        let b=grid[idx];
        while(b){
          if(!b.dying&&b.growth>=0.6){
            const d=Math.hypot(b.x-s.x,b.y-s.y);
            let score=d+(claimMap?claimMap[idx]||0:0)*130+Math.random()*50;
            if((b.x-s.x)*fx+(b.y-s.y)*fy>0)score-=45;
            if(b.flower){if(score+300<bestFlowerScore){bestFlowerScore=score+300;flower={x:b.x,y:b.y,isDraw:true};}}
            else if(score<bestScore){bestScore=score;best={x:b.x,y:b.y,isDraw:true};}
          }
          b=b.next;
        }
      }
    }
  }
  return best||flower;
}

function updateDrawGrass(dt){
  for(let i=drawBlades.length-1;i>=0;i--){
    const b=drawBlades[i];
    if(b.dying){b.growth-=dt*5.6;if(b.growth<=0)drawBlades.splice(i,1);}
    else if(b.growth<1)b.growth=Math.min(1,b.growth+dt*b.speed);
  }
  rebuildDrawGrid();
  buildDrawClaims(flock);
}

function renderDrawStrokes(ctx,now){
  for(let i=drawStrokes.length-1;i>=0;i--){
    const st=drawStrokes[i],age=(now-st.t0)/1100;
    if(age>=1){drawStrokes.splice(i,1);continue;}
    const a=(1-age)*0.22,pts=st.points;
    ctx.strokeStyle=`rgba(130,152,95,${a.toFixed(3)})`;
    ctx.lineWidth=1.6;ctx.lineCap='round';ctx.lineJoin='round';
    if(pts.length<2){
      ctx.beginPath();ctx.arc(pts[0][0],pts[0][1],1.1,0,6.284);
      ctx.fillStyle=`rgba(130,152,95,${a.toFixed(3)})`;ctx.fill();continue;
    }
    ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
    for(let k=1;k<pts.length-1;k++){
      ctx.quadraticCurveTo(pts[k][0],pts[k][1],(pts[k][0]+pts[k+1][0])/2,(pts[k][1]+pts[k+1][1])/2);
    }
    const lastP=pts[pts.length-1];ctx.lineTo(lastP[0],lastP[1]);ctx.stroke();
  }
}

function drawSmallFlower(ctx,x,y,type,phase,scale=1){
  const pal=FLOWERS[(type-1)%FLOWERS.length]||FLOWERS[0];
  ctx.fillStyle=pal[0];
  ctx.strokeStyle='rgba(145,136,108,0.22)';
  ctx.lineWidth=0.65*scale;
  for(let pk=0;pk<4;pk++){
    const pa=pk*1.5708+phase;
    ctx.beginPath();ctx.arc(x+Math.cos(pa)*2.3*scale,y+Math.sin(pa)*2.3*scale,1.95*scale,0,6.284);ctx.fill();ctx.stroke();
  }
  ctx.fillStyle=pal[1];ctx.beginPath();ctx.arc(x,y,1.45*scale,0,6.284);ctx.fill();
}

function renderDrawGrass(ctx,now){
  for(let i=0;i<drawBlades.length;i++){
    const b=drawBlades[i],g=b.growth;
    if(g<=0.01)continue;
    const e=g<1?(1-Math.pow(1-g,3)):1;
    const sway=Math.sin(now*0.0013+b.phase)*b.h*0.1*e,bh=b.h*e;
    const tipX=b.x+b.bend+sway,tipY=b.y-bh;
    ctx.beginPath();ctx.moveTo(b.x,b.y);
    ctx.quadraticCurveTo(b.x+b.bend*0.45+sway*0.5,b.y-bh*0.55,tipX,tipY);
    ctx.lineWidth=b.w;ctx.strokeStyle=b.color;ctx.lineCap='round';ctx.stroke();
    if(b.seed&&e>0.8){ctx.beginPath();ctx.arc(tipX,tipY,b.w*0.85,0,6.284);ctx.fillStyle=b.color;ctx.fill();}
    if(b.flower&&e>0.9)drawSmallFlower(ctx,tipX,tipY,b.flower,b.phase);
  }
}

function resizeDrawGrass(sx,sy,nw,nh){
  for(let i=0;i<drawBlades.length;i++){
    const b=drawBlades[i];
    b.x=Math.min(nw-4,Math.max(4,b.x*sx));
    b.y=Math.min(nh-4,Math.max(4,b.y*sy));
  }
}

function sheepAtPoint(x,y){
  let best=null,bd=1e9;
  for(let i=0;i<flock.length;i++){
    const s=flock[i];if(s.leaving||s.gone)continue;
    const r=32*s.scale,d=Math.hypot(x-s.x,y-s.y);
    if(d<r&&d<bd){bd=d;best=s;}
  }
  return best;
}

function localPt(e){const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};}

canvas.addEventListener('pointerdown',e=>{
  if(!drawMode||document.body.classList.contains('mode-open')||activePointer!==null)return;
  e.preventDefault();
  activePointer=e.pointerId;
  const p=localPt(e);downT=performance.now();downPt=p;lastPt=p;moved=0;travel=0;stroke=null;
  petTarget=sheepAtPoint(p.x,p.y);
  try{canvas.setPointerCapture(e.pointerId);}catch(err){}
});

canvas.addEventListener('pointermove',e=>{
  if(!drawMode||activePointer!==e.pointerId)return;
  const p=localPt(e),dx=p.x-lastPt.x,dy=p.y-lastPt.y,d=Math.hypot(dx,dy);
  if(d<1.2)return;
  moved+=d;
  if(!stroke){
    if(petTarget||moved<10){lastPt=p;return;}
    stroke={points:[[lastPt.x,lastPt.y],[p.x,p.y]],t0:performance.now()};
    drawStrokes.push(stroke);travel=0;lastPt=p;return;
  }
  travel+=d;stroke.points.push([p.x,p.y]);
  if(travel>5.5){
    travel=0;const nx=-dy/(d||1),ny=dx/(d||1),off=(Math.random()-0.5)*11;
    addDrawBlade(p.x+nx*off,p.y+ny*off);
    addDrawBlade(p.x-nx*off*0.85,p.y-ny*off*0.85);
    if(Math.random()<0.5)addDrawBlade(p.x+(Math.random()-0.5)*10,p.y+(Math.random()-0.5)*6);
  }
  lastPt=p;
});

function endDraw(e){
  if(activePointer!==e.pointerId)return;
  activePointer=null;
  if(drawMode&&downPt&&(performance.now()-downT)<420&&moved<10){
    if(petTarget)petTarget.pet=t+1.2;
    else{seedDrawAt(downPt.x,downPt.y,12);if(typeof hint!=='undefined')hint.classList.add('quiet');}
  }
  stroke=null;petTarget=null;downPt=null;
  try{canvas.releasePointerCapture(e.pointerId);}catch(err){}
}
canvas.addEventListener('pointerup',endDraw);
canvas.addEventListener('pointercancel',endDraw);
canvas.addEventListener('pointerleave',e=>{if(activePointer===e.pointerId&&!e.buttons)endDraw(e);});
function preventDrawTouch(e){if(drawMode&&!document.body.classList.contains('mode-open'))e.preventDefault();}
canvas.addEventListener('touchstart',preventDrawTouch,{passive:false});
canvas.addEventListener('touchmove',preventDrawTouch,{passive:false});
canvas.addEventListener('contextmenu',preventDrawTouch);
canvas.addEventListener('selectstart',preventDrawTouch);

function setDrawMode(on){
  drawMode=!!on;
  document.body.classList.toggle('draw-mode',drawMode);
  if(drawBtn){
    drawBtn.setAttribute('aria-pressed',String(drawMode));
    drawBtn.setAttribute('aria-label',drawMode?'切换回打字版':'切换到涂画版');
    drawBtn.title=drawMode?'切换回打字版':'切换到涂画版';
  }
  if(drawMode){
    if(typeof writing!=='undefined'&&writing.value.trim()&&typeof plant==='function')plant();
    if(typeof writing!=='undefined')writing.blur();
    if(window.getSelection){try{window.getSelection().removeAllRanges();}catch(err){}}
    if(typeof voiceOn!=='undefined'&&voiceOn&&typeof stopVoice==='function')stopVoice();
    if(typeof showVoiceTip==='function')showVoiceTip('涂画版：滑动或轻点地面长草');
  }else if(typeof showVoiceTip==='function'){
    showVoiceTip('打字版：点击地面输入文字');
  }
}

if(drawBtn)drawBtn.addEventListener('click',()=>setDrawMode(!drawMode));

window.isDrawMode=isDrawMode;
window.setDrawMode=setDrawMode;
window.hasDrawGrass=hasDrawGrass;
window.clearDrawGrass=clearDrawGrass;
window.findDrawGrass=findDrawGrass;
window.drawBladeNear=drawBladeNear;
window.biteDrawPatch=biteDrawPatch;
window.updateDrawGrass=updateDrawGrass;
window.renderDrawStrokes=renderDrawStrokes;
window.renderDrawGrass=renderDrawGrass;
window.drawSmallFlower=drawSmallFlower;
window.resizeDrawGrass=resizeDrawGrass;
})();

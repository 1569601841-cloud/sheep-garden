const moreButton=document.querySelector('#more');
const modeMenu=document.querySelector('#mode-menu');
const readerPanel=document.querySelector('#reader');
const chatPanel=document.querySelector('#chat');
const readerText=document.querySelector('#reader-text');
const chatList=document.querySelector('#chat-list');
const sheepInput=document.querySelector('#sheep-input');
const sheepCount=document.querySelector('#sheep-count');
const sendSheep=document.querySelector('#send-sheep');
let sheepSpawnGeneration=0,typedSheep=0,lastChatScroll=-10,sendFallbackTimer=null;
const composeField=document.createElement("div");composeField.className="compose-field";sheepInput.before(composeField);composeField.append(sheepInput);const composer=document.createElement("div");composer.className="sheep-composer";composeField.append(composer);
let currentMode='garden',chatTimers=[],chatComplete=false,chatSent=false,cleanupStage=0,exitStarted=false;

const reading=[
  '在统计力学的描述中，宏观状态并不指定每个粒子的精确位置与动量。同一个宏观状态通常对应大量可能的微观排列。玻尔兹曼熵将这种可能性的数目与热力学量联系起来：当约束条件改变时，可实现的微观态集合也随之改变。我们看到的稳定，并不是微观世界停止了变化，而是许多变化在宏观尺度上呈现出相近的结果。',
  '语言学中的指示词提醒我们，句子的意义并不总能脱离说话现场独立确定。“这里”“现在”和“我”所指向的对象，会随着说话者、时间和地点而变化。即使字面形式完全相同，两次发言仍可能具有不同的指称。阅读因此不仅是在辨认符号，也是在重建一句话被说出时所依赖的语境。',
  '认知研究常将感知理解为感官信息与已有经验之间的持续协调。大脑并非逐像素复制外部世界；它会依据输入修正对环境的判断。当预期与实际信号不一致时，注意力可能转向那些差异。于是，一页纸上看似确定的文字，也会在不同读者的记忆、期待与问题意识中，展开并不完全相同的理解。'
];
const conversation=[
  ['left','你又不回我消息'],['right','我刚刚在开会'],
  ['left','你每次都这么说'],['right','我不是故意不理你'],
  ['left','可你连一句“等会儿说”都没有'],['right','我知道，这件事是我没做好'],
  ['left','我现在真的不想再解释了'],['right','随你怎么说吧']
];

function makeChars(text,container){
  for(const char of Array.from(text)){
    const span=document.createElement('span');
    span.className='char';span.textContent=char;
    container.appendChild(span);
  }
}
function clearModes(){
  clearTimeout(sendFallbackTimer);sendFallbackTimer=null;
  sheepSpawnGeneration++;
  readerPanel.querySelectorAll(".char").forEach(el=>{el.style.transition="";el.style.transitionDelay="";el.classList.remove("eaten","grassy")});
  chatTimers.forEach(clearTimeout);chatTimers=[];
  readerPanel.hidden=true;chatPanel.hidden=true;modeMenu.hidden=true;
  const pp=document.querySelector('#posterPanel'),pf=document.querySelector('#posterFrame');if(pp&&!pp.hidden){pp.hidden=true;if(pf)pf.src='about:blank';}
  document.body.classList.remove('mode-open','reading-green','chat-green');
  grasses.length=0;flock.length=0;if(typeof clearDrawGrass==='function')clearDrawGrass();cleanupStage=0;exitStarted=false;document.querySelectorAll('.consumed').forEach(el=>el.classList.remove('consumed'));readerText.querySelectorAll('.eaten').forEach(el=>el.classList.remove('eaten')); 
  writing.value='';draftLayout=null;
}
function openMode(mode){
  clearModes();currentMode=mode;document.body.classList.add('mode-open');
  writing.blur();
  if(mode==='reader'){
    readerPanel.hidden=false;readerPanel.scrollTop=0;
    document.querySelector('#eyeMode').setAttribute('aria-pressed','false');
  }else{
    chatPanel.hidden=false;startConversation();
  }
}
function returnGarden(){
  clearModes();currentMode='garden';addSheep();updateHint();
}
function growWords(root,patchSelector){
  grasses.length=0;
  const patches=Array.from(root.querySelectorAll(patchSelector));
  patches.forEach((patch,index)=>{
    patch.querySelectorAll('.char').forEach((span,i)=>{
      const rect=span.getBoundingClientRect();
      if(!rect.width||!rect.height||!span.textContent.trim())return;
      span.classList.add('grassy');
      grasses.push({x:rect.left+rect.width/2,y:rect.top+rect.height*.8,
        char:span.textContent,width:rect.width,born:t-2.5-index*.01,
        growAt:t+i*.015,eaten:false,el:span});
    });
  });
}
function spawnSheep(count,fromInput){
  const generation=++sheepSpawnGeneration;
  flock.length=0;
  const inputRect=sheepInput.getBoundingClientRect();
  for(let i=0;i<count;i++){
    setTimeout(()=>{
      if(generation!==sheepSpawnGeneration)return;
      if((fromInput&&currentMode!=='chat')||(!fromInput&&currentMode!=='reader'))return;
      addSheep();const a=flock[flock.length-1];
      if(fromInput){
        a.x=inputRect.left+inputRect.width*(.2+.6*Math.random());
        a.y=inputRect.top+inputRect.height/2;
        const panel=chatPanel.getBoundingClientRect();a.entering={x:panel.left+40+Math.random()*Math.max(1,panel.width-80),y:panel.top+130+Math.random()*Math.max(1,panel.height*.4)};
      }else{
        const rect=readerPanel.getBoundingClientRect(),side=Math.floor(Math.random()*4),px=rect.left+30+Math.random()*(rect.width-60),py=rect.top+85+Math.random()*(rect.height-140);const from=side===0?{x:rect.left-28,y:py}:side===1?{x:rect.right+28,y:py}:side===2?{x:px,y:rect.top-28}:{x:px,y:rect.bottom+28};a.x=from.x;a.y=from.y;a.entering={x:Math.max(rect.left+25,Math.min(rect.right-25,px)),y:Math.max(rect.top+115,Math.min(rect.bottom-25,py))};
      }
      a.a=Math.atan2(a.entering.y-a.y,a.entering.x-a.x);
    },i*190);
  }
}
function addMessage(side,message){
  const row=document.createElement('div');row.className='chat-row '+side;
  const avatar=document.createElement('div');avatar.className='avatar';avatar.innerHTML=portrait(side);
  const bubble=document.createElement('div');bubble.className='bubble';
  const text=document.createElement('div');text.className='chat-text';makeChars(message,text);bubble.appendChild(text);
  if(side==='left'){row.append(avatar,bubble)}else{row.append(bubble,avatar)}
  chatList.appendChild(row);chatList.scrollTop=chatList.scrollHeight;
  return row;
}
function startConversation(){
  chatList.replaceChildren();chatComplete=false;chatSent=false;
  sheepInput.disabled=false;sheepInput.readOnly=true;sheepInput.value='';sheepInput.placeholder='';
  typedSheep=0;composer.replaceChildren();sheepCount.textContent='';sendSheep.disabled=true;
  conversation.slice(0,2).forEach(([side,message])=>addMessage(side,message));
  conversation.slice(2).forEach(([side,message],i)=>{
    chatTimers.push(setTimeout(()=>{
      if(currentMode!=='chat')return;
      addMessage(side,message);
      if(i===conversation.length-3){chatComplete=true;chatTimers.push(setTimeout(typeSheep,2200));}
    },1400+i*1600));
  });
}

reading.push('信息论中的熵刻画概率分布的不确定性，而不是某条消息的语义深度。在离散情形下，若事件的概率为零，其对熵的贡献按极限约定取为零。条件熵描述在已知另一随机变量之后仍然保留的不确定性；互信息则度量联合分布偏离两个边缘分布乘积的程度。这些量为通信与统计推断提供了共同语言，但并不自动回答一段话究竟意味着什么。','在微分几何中，曲面的内蕴性质可以通过曲面上的距离与度量来讨论。局部坐标提供计算的入口，却不应被误认为几何对象本身。坐标表达会随着参数化发生改变，而某些几何量仍保持一致。我们由此需要区分描述系统的选择，以及那些不依赖这种选择的结构。地图可以更换，地图试图表达的关系却未必随之改变。','生态系统中的稳定性并非单一概念。一个群落面对扰动时保持原有状态的程度，与扰动之后恢复的速度，可以分别讨论。种间相互作用、环境条件与空间尺度都会影响我们观察到的变化。因而，在谈论一个系统是否稳定之前，必须先说明所研究的状态、扰动的形式以及观察持续的时间。','在历史研究中，材料的保存并不等于过去经验的完整呈现。档案的形成受到制度、书写习惯与保存条件的共同影响。研究者既需要辨析记录所陈述的内容，也需要追问是谁在何种条件下留下了这份记录。不同材料之间的相互参照，能够约束解释的范围，却很少使解释彻底摆脱选择。','数值计算中的近似并不意味着任意。离散化误差、舍入误差与模型误差来自不同环节，需要分别识别。一个算法在某组输入上产生精确结果，也不保证它对输入的微小扰动保持稳定。讨论计算的可靠性时，问题本身的条件与算法传播误差的方式同样重要。');
document.querySelectorAll('.reader-book h1').forEach(el=>{const text=el.textContent;el.textContent='';makeChars(text,el)});
reading.forEach(paragraph=>{const p=document.createElement('p');makeChars(paragraph,p);readerText.appendChild(p)});
function positionModeMenu(){
  if(modeMenu.hidden)return;
  const button=moreButton.getBoundingClientRect();
  modeMenu.style.bottom=Math.max(8,innerHeight-button.top+12)+'px';
  modeMenu.style.right=Math.max(8,innerWidth-button.right)+'px';
}
moreButton.addEventListener('click',()=>{modeMenu.hidden=!modeMenu.hidden;positionModeMenu()});
addEventListener('resize',positionModeMenu);
modeMenu.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>openMode(button.dataset.mode)));
document.querySelectorAll('.back').forEach(button=>button.addEventListener('click',returnGarden));
document.querySelector('#eyeMode').addEventListener('click',()=>{
  const enabled=document.body.classList.toggle('reading-green');
  document.querySelector('#eyeMode').setAttribute('aria-pressed',String(enabled));
  const letters=readerPanel.querySelectorAll('.char');
  if(enabled){
    letters.forEach(el=>{el.style.transition='';el.style.transitionDelay='';el.classList.remove('eaten','grassy')});
    growWords(document.querySelector('.reader-book'),'h1,p');spawnSheep(9,false);
  }else{
    sheepSpawnGeneration++;
    grasses.length=0;
    letters.forEach((el,i)=>{el.style.transition='color 1.4s, opacity 1.8s';el.style.transitionDelay=((i%53)/53*.9)+'s';el.classList.remove('eaten','grassy')});
    flock.forEach(a=>{
      a.target=null;a.bite=0;a.entering=null;a.exitSpeed=95;
      a.leaving=panelExit(a);
    });
  }
});
sheepInput.addEventListener('input',()=>{
  const count=Array.from(sheepInput.value).length;
  sheepCount.textContent=count+'/5';
  sendSheep.disabled=chatSent||!chatComplete||typedSheep!==5;
});
sheepInput.addEventListener('keydown',e=>{if(e.key==='Enter'&&!sendSheep.disabled){e.preventDefault();sendSheep.click()}});
sendSheep.addEventListener('click',()=>{
  if(chatSent||!chatComplete||typedSheep!==5)return;
  clearTimeout(sendFallbackTimer);sendFallbackTimer=null;
  chatSent=true;sendSheep.disabled=true;sheepInput.disabled=true;
  const row=addMessage('right','');
  const holder=document.createElement('div');holder.className='sheep-line';row.querySelector('.bubble').append(holder);
  for(let i=0;i<5;i++)holder.append(makeSheepGlyph(i+1));
  sheepInput.value='';sheepCount.textContent='';composer.replaceChildren();
  chatList.scrollTop=chatList.scrollHeight;
  chatTimers.push(setTimeout(()=>{
    if(currentMode!=='chat')return;
    document.body.classList.add('chat-green');
    growWords(chatList,'.chat-row:not(:last-child)');
    flock.length=0;
    holder.querySelectorAll('canvas').forEach((icon,i)=>{
      const r=icon.getBoundingClientRect();addSheep();const a=flock[flock.length-1];
      a.x=r.left+r.width/2;a.y=r.top+r.height/2;a.scale=.30;a.growStart=t;a.growTo=.6;a.a=-Math.PI/2+(i-2)*.18;a.entering=null;
      a.wander={x:a.x,y:a.y-90};icon.style.visibility='hidden';
    });
  },800));
});

function portrait(side){return side==='left'?`<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><rect width="40" height="40" fill="#f3e6d1"/><ellipse cx="20" cy="29" rx="14" ry="3" fill="#d8bea0"/><path d="M9 24Q8 12 20 10q12 2 11 14Z" fill="#dca461" stroke="#986b3d" stroke-width="1"/><path d="M9 23h22v5H9z" fill="#fcf1ce"/><path d="M10 25l7 3 5-3 8 2" fill="none" stroke="#7f995f" stroke-width="2"/><path d="M12 29h16" stroke="#986b3d" stroke-width="2" stroke-linecap="round"/><path d="M17 15l2-1m5 1 2 1" stroke="#fff1d1" stroke-width="1.5" stroke-linecap="round"/></svg>`:`<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"><rect width="40" height="40" fill="#eee1d2"/><ellipse cx="20" cy="33" rx="10" ry="2" fill="#d1b9a1"/><path d="M11 11h18l-2 22H13Z" fill="#b9483e" stroke="#7a4237" stroke-width="1"/><path d="M12 19q8-4 16 0v7q-8-4-16 0" fill="#fff5e7"/><ellipse cx="20" cy="11" rx="10" ry="3" fill="#faf7ec" stroke="#bdb5a4"/><ellipse cx="20" cy="11" rx="7" ry="1.5" fill="#664638"/><path d="M22 11l3-7h5" fill="none" stroke="#e8c27e" stroke-width="2.5" stroke-linecap="round"/></svg>`}
function makeSheepGlyph(id){const icon=document.createElement('canvas');icon.className='sheep-glyph';icon.width=108;icon.height=120;const ctx=icon.getContext('2d');ctx.scale(4,4);sheepDraw({id,x:13.5,y:15,scale:.29,a:-Math.PI/2,pet:0},false,false,ctx);return icon;}
function typeSheep(){if(currentMode!=='chat'||chatSent)return;sheepInput.focus();const caret=document.createElement('span');caret.className='compose-caret';composer.append(caret);const type=()=>{if(currentMode!=='chat')return;composer.insertBefore(makeSheepGlyph(typedSheep+1),caret);typedSheep++;if(typedSheep<5)chatTimers.push(setTimeout(type,420));else{sendSheep.disabled=false;sendFallbackTimer=setTimeout(()=>{if(currentMode==='chat'&&!chatSent&&!sendSheep.disabled)sendSheep.click();},3000);chatTimers.push(sendFallbackTimer);}};type();}
function panelExit(a){const r=(currentMode==='reader'?readerPanel:chatPanel).getBoundingClientRect(),side=Math.floor(Math.random()*4);return side===0?{x:r.left-45,y:a.y}:side===1?{x:r.right+45,y:a.y}:side===2?{x:a.x,y:r.top-45}:{x:a.x,y:r.bottom+45};}
function clipModeCanvas(){if(currentMode==='garden')return;const r=(currentMode==='reader'?readerPanel:chatPanel).getBoundingClientRect();c.beginPath();c.roundRect(r.left,r.top,r.width,r.height,innerWidth>=600?24:0);c.clip();}
function constrainModeSheep(){if(currentMode==='garden')return;const r=(currentMode==='reader'?readerPanel:chatPanel).getBoundingClientRect();flock.forEach(a=>{if(a.entering||a.leaving)return;const pad=18;a.x=Math.max(r.left+pad,Math.min(r.right-pad,a.x));a.y=Math.max(r.top+pad,Math.min(r.bottom-pad,a.y));if(!a.target)a.wander={x:Math.max(r.left+35,Math.min(r.right-35,a.wander.x)),y:Math.max(r.top+95,Math.min(r.bottom-100,a.wander.y))};});}
function queueObjects(elements){elements.forEach((el,index)=>{let bites=3;for(let j=0;j<3;j++){const r=el.getBoundingClientRect();grasses.push({x:r.left+r.width*(.25+j*.25),y:r.top+r.height/2,width:10,char:'',born:t-3-index*.001,growAt:t,eaten:false,el,object:true,onEaten:()=>{el.style.clipPath=`inset(0 ${Math.max(0,(3-bites)*12)}% 0 0 round 8px)`;if(--bites===0){el.classList.add('consumed');el.style.clipPath='';}}});}});}
chatPanel.addEventListener('click',()=>{if(exitStarted&&!flock.length)returnGarden()});
function queueMessage(row){
  row.dataset.queued='true';const bubble=row.querySelector('.bubble');let bites=3;
  for(let j=0;j<3;j++){const r=bubble.getBoundingClientRect();grasses.push({x:r.left+r.width/2,y:r.top+r.height/2,width:10,char:'',born:t-3-j*.001,growAt:t,eaten:false,el:bubble,object:true,onEaten:()=>{
    bites--;bubble.style.clipPath=`inset(0 ${Math.min(25,(3-bites)*8)}% 0 0 round 7px)`;
    if(!bites){row.classList.add('consumed');bubble.style.clipPath='';}
  }});}
}
function modeTick(){
  if(currentMode==='garden')return;
  flock.forEach(a=>{if(a.growTo){const progress=Math.min(1,(t-a.growStart)/1.8);a.scale=.30+(a.growTo-.30)*(progress*progress*(3-2*progress));if(progress===1)delete a.growTo;}});
  for(const g of grasses){if(!g.el)continue;const r=g.el.getBoundingClientRect();g.x=r.left+r.width/2;g.y=r.top+r.height*.8;const bounds=(currentMode==='reader'?readerPanel:chatPanel).getBoundingClientRect();const head=(currentMode==='reader'?readerPanel:chatPanel).querySelector('.mode-head').getBoundingClientRect();g.hidden=!g.object&&(r.bottom<=head.bottom||r.top>=bounds.bottom-(currentMode==='chat'?90:0));}
  if(currentMode!=='chat'||!chatSent||!flock.length)return;
  const remainingWords=grasses.filter(g=>!g.object&&!g.eaten);
  if(remainingWords.length&&remainingWords.every(g=>g.hidden)&&!grasses.some(g=>g.object)&&t-lastChatScroll>1.5){
    const target=remainingWords[0].el.closest('.chat-row');
    chatList.scrollTo({top:chatList.scrollTop+target.getBoundingClientRect().top-chatList.getBoundingClientRect().top-70,behavior:'smooth'});lastChatScroll=t;
  }
  const rows=[...chatList.querySelectorAll('.chat-row')];
  rows.forEach(row=>{if(row.dataset.queued)return;const chars=[...row.querySelectorAll('.char')];if(chars.every(el=>el.classList.contains('eaten')))queueMessage(row);});
  if(!grasses.length&&rows.every(row=>row.classList.contains('consumed'))){
    if(cleanupStage===0){cleanupStage=1;queueObjects([chatPanel.querySelector('.mode-head'),chatPanel.querySelector('.chat-input-bar')]);}
    else if(!exitStarted){exitStarted=true;flock.forEach(a=>{a.target=null;a.entering=null;a.leaving=panelExit(a)});}
  }
}

// Grass uses the same visible reading area as the DOM text underneath the sticky header.
function clipModeGrass(){
  if(currentMode==='garden')return;
  const panel=currentMode==='reader'?readerPanel:chatPanel;
  const bounds=panel.getBoundingClientRect(),header=panel.querySelector('.mode-head').getBoundingClientRect();
  const top=Math.max(bounds.top,header.bottom),bottom=currentMode==='chat'?Math.min(bounds.bottom,chatPanel.querySelector('.chat-input-bar').getBoundingClientRect().top):bounds.bottom;
  c.beginPath();c.rect(bounds.left,top,bounds.width,Math.max(0,bottom-top));c.clip();
}

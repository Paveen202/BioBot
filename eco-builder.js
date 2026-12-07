(()=> {
  const stage=document.getElementById("ecoWorldStage");
  const canvas=document.getElementById("ecoWorldCanvas");
  if(!stage||!canvas)return;
  const paletteNode=document.getElementById("ecoBlockPalette");
  const statusNode=document.getElementById("ecoWorldStatus");
  const loadingNode=document.getElementById("ecoWorldLoading");
  const fallbackNode=document.getElementById("ecoWorldFallback");
  const progressNode=document.getElementById("ecoBuildProgress");
  const progressBar=document.getElementById("ecoBuildProgressBar");
  const challengeNode=document.getElementById("ecoBuildChallenge");
  const worldSelect=document.getElementById("ecoWorldSelect");
  const newWorldButton=document.getElementById("ecoCreateWorld");
  const claimKey="biobot-eco-world-challenge-claimed-v1";
  const worldsKey="biobot-wildscape-worlds-v1";
  const activeWorldKey="biobot-wildscape-active-world-v1";
  const legacyStorageKey="biobot-eco-world-v1";
  const goal=12;
  const limit=32;
  const maxHeight=32;
  const blockTypes={
    grass:{label:"Grass",emoji:"🌱",side:0x658748,top:0x83b44c,bottom:0x74523a,swatch:"#83b44c"},
    soil:{label:"Soil",emoji:"🟫",side:0x805a3d,top:0x936843,bottom:0x68482f,swatch:"#936843"},
    stone:{label:"Stone",emoji:"🪨",side:0x858d8b,top:0xa5aaa3,bottom:0x6f7776,swatch:"#858d8b"},
    cobblestone:{label:"Cobblestone",emoji:"🧱",side:0x656e6c,top:0x818987,bottom:0x535c5a,swatch:"#818987"},
    brick:{label:"Bricks",emoji:"🧱",side:0x984f42,top:0xb5624e,bottom:0x743c35,swatch:"#b5624e"},
    planks:{label:"Oak planks",emoji:"🪵",side:0xa97c48,top:0xc49a5e,bottom:0x805c37,swatch:"#c49a5e"},
    wood:{label:"Oak log",emoji:"🪵",side:0x775030,top:0xb1844c,bottom:0x68462d,swatch:"#986a3e"},
    birch:{label:"Birch wood",emoji:"🌳",side:0xd5c28d,top:0xe7d9a9,bottom:0xb19d6a,swatch:"#d5c28d"},
    sand:{label:"Sand",emoji:"🏖️",side:0xc3a96c,top:0xe0ce8b,bottom:0xb59459,swatch:"#e0ce8b"},
    gravel:{label:"Gravel",emoji:"🪨",side:0x898780,top:0xa9a398,bottom:0x706d68,swatch:"#a9a398"},
    clay:{label:"Clay",emoji:"🟤",side:0x988878,top:0xb6a391,bottom:0x7b6d63,swatch:"#b6a391"},
    leaves:{label:"Leaves",emoji:"🍃",side:0x4f8a48,top:0x72a94c,bottom:0x3d7545,swatch:"#72a94c"},
    moss:{label:"Moss",emoji:"🌿",side:0x426f42,top:0x63924d,bottom:0x355d3c,swatch:"#63924d"},
    water:{label:"Water",emoji:"💧",side:0x318fa8,top:0x54c2d2,bottom:0x26778e,swatch:"#54c2d2",transparent:true,opacity:.76,roughness:.3},
    glass:{label:"Glass",emoji:"🔹",side:0x8fd8df,top:0xc4f2ef,bottom:0x71bac7,swatch:"#a8e7e6",transparent:true,opacity:.34,roughness:.12},
    ice:{label:"Ice",emoji:"🧊",side:0x70b9d1,top:0xb5e7ee,bottom:0x5d9fb4,swatch:"#b5e7ee",transparent:true,opacity:.64,roughness:.16},
    snow:{label:"Snow",emoji:"❄️",side:0xcbdce1,top:0xf4fbf8,bottom:0xb0c5ca,swatch:"#f4fbf8"},
    cactus:{label:"Cactus",emoji:"🌵",side:0x327c4c,top:0x54a95e,bottom:0x28633e,swatch:"#54a95e"},
    flower:{label:"Flowers",emoji:"🌼",side:0x568645,top:0x8bbd53,bottom:0x47703c,swatch:"#c56fa0"},
    mushroom:{label:"Mushroom",emoji:"🍄",side:0x785b45,top:0xb74b40,bottom:0x5d483b,swatch:"#b74b40"},
    pumpkin:{label:"Pumpkin",emoji:"🎃",side:0xd47728,top:0xf39a34,bottom:0xa95425,swatch:"#f39a34"}
  };
  let THREE=null,renderer=null,scene=null,camera=null,world=null,ground=null,raycaster=null,mouse=null;
  let flowerStemGeometry=null,flowerPetalGeometry=null,flowerCenterGeometry=null;
  let yaw=.72,pitch=.76,distance=18,drag=null,selectedType="grass",mode="place",buildCount=0,challengeClaimed=false;
  let blocks=new Map(),undoStack=[],materials={},blockGeometry=null,groundMaterial=null,flowerStemMaterial=null,flowerPetalMaterial=null,flowerCenterMaterial=null;
  let mushroomStemMaterial=null,mushroomCapMaterial=null,cactusGeometry=null,mushroomStemGeometry=null,mushroomCapGeometry=null;
  let worlds=[],activeWorldId="",saveAvailable=true,targetX=0,targetZ=0;

  const key=(x,y,z)=>x+","+y+","+z;
  function safeRead(keyName=legacyStorageKey){
    try{return JSON.parse(localStorage.getItem(keyName)||"null")}catch{return null}
  }
  function currentWorld(){return worlds.find(item=>item.id===activeWorldId)||worlds[0]||null;}
  function currentWorldName(){return currentWorld()?.name||"Wildscape";}
  function writeSave(){
    const active=currentWorld();
    if(active){active.blocks=[...blocks.values()].map(item=>({x:item.x,y:item.y,z:item.z,type:item.type}));active.buildCount=buildCount;}
    try{
      const savedWorlds=worlds.map(item=>({id:item.id,name:item.name,buildCount:item.buildCount,blocks:item.blocks}));
      localStorage.setItem(worldsKey,JSON.stringify({version:1,activeWorldId,worlds:savedWorlds}));
      localStorage.setItem(activeWorldKey,activeWorldId);
      if(active)localStorage.setItem(legacyStorageKey,JSON.stringify({version:1,buildCount,blocks:active.blocks}));
      saveAvailable=true;return true;
    }catch{saveAvailable=false;return false}
  }
  function withinWorld(x,y,z){return Number.isInteger(x)&&Number.isInteger(y)&&Number.isInteger(z)&&x>=-limit&&x<=limit&&z>=-limit&&z<=limit&&y>=0&&y<=maxHeight;}
  function makeBlockMaterials(){
    Object.entries(blockTypes).forEach(([type,info])=>{
      const transparent=Boolean(info.transparent),opacity=info.opacity??1,roughness=info.roughness??.92;
      const side=new THREE.MeshStandardMaterial({color:info.side,roughness,transparent,opacity,depthWrite:!transparent});
      const top=new THREE.MeshStandardMaterial({color:info.top,roughness,transparent,opacity,depthWrite:!transparent});
      const bottom=new THREE.MeshStandardMaterial({color:info.bottom,roughness,transparent,opacity,depthWrite:!transparent});
      materials[type]=[side,side,top,bottom,side,side];
    });
    flowerStemMaterial=new THREE.MeshStandardMaterial({color:0x347645,roughness:.9});
    flowerPetalMaterial=new THREE.MeshStandardMaterial({color:0xe997b8,roughness:.82});
    flowerCenterMaterial=new THREE.MeshStandardMaterial({color:0xffd35e,roughness:.75});
    mushroomStemMaterial=new THREE.MeshStandardMaterial({color:0xf4e9cf,roughness:.9});
    mushroomCapMaterial=new THREE.MeshStandardMaterial({color:0xb94e3d,roughness:.85});
    groundMaterial=new THREE.MeshStandardMaterial({color:0xd7cfad,roughness:1});
  }
  function makeVisual(info){
    const group=new THREE.Group();
    group.position.set(info.x,info.y,info.z);
    const baseType=info.type==="flower"?"grass":info.type==="mushroom"?"moss":info.type;
    const baseGeometry=info.type==="cactus"?cactusGeometry:blockGeometry;
    const base=new THREE.Mesh(baseGeometry,materials[baseType]);
    base.position.y=.5;base.castShadow=true;base.receiveShadow=true;base.userData.ecoCell=key(info.x,info.y,info.z);group.add(base);
    if(info.type==="flower"){
      const stem=new THREE.Mesh(flowerStemGeometry,flowerStemMaterial);
      stem.position.set(0,1.16,0);stem.userData.ecoCell=base.userData.ecoCell;group.add(stem);
      const flower=new THREE.Group();flower.position.set(0,1.4,0);
      const head=new THREE.Mesh(flowerPetalGeometry,flowerPetalMaterial);head.userData.ecoCell=base.userData.ecoCell;flower.add(head);
      const center=new THREE.Mesh(flowerCenterGeometry,flowerCenterMaterial);center.position.y=.07;center.userData.ecoCell=base.userData.ecoCell;flower.add(center);
      group.add(flower);
    }else if(info.type==="mushroom"){
      const stem=new THREE.Mesh(mushroomStemGeometry,mushroomStemMaterial);stem.position.set(0,.92,0);stem.userData.ecoCell=base.userData.ecoCell;group.add(stem);
      const cap=new THREE.Mesh(mushroomCapGeometry,mushroomCapMaterial);cap.position.set(0,1.22,0);cap.userData.ecoCell=base.userData.ecoCell;group.add(cap);
    }
    return group;
  }
  function addRecord(info){
    if(!withinWorld(info.x,info.y,info.z)||!blockTypes[info.type])return false;
    const cellKey=key(info.x,info.y,info.z);
    if(blocks.has(cellKey))return false;
    const record={x:info.x,y:info.y,z:info.z,type:info.type,mesh:makeVisual(info)};
    blocks.set(cellKey,record);world.add(record.mesh);return true;
  }
  function removeRecord(cellKey){
    const record=blocks.get(cellKey);if(!record)return null;
    world.remove(record.mesh);blocks.delete(cellKey);return {x:record.x,y:record.y,z:record.z,type:record.type};
  }
  function pushUndo(entry){undoStack.push(entry);if(undoStack.length>40)undoStack.shift();}
  function starterBlockList(){
    const result=[];
    for(let z=-4;z<=4;z++)for(let x=-4;x<=4;x++){
      let type="grass";
      const pond=(x===1||x===2)&&(z===0||z===1);
      const shore=!pond&&x>=0&&x<=3&&z>=-1&&z<=2&&(x===0||x===3||z===-1||z===2);
      if(pond)type="water";else if(shore)type="sand";
      result.push({x,y:0,z,type});
    }
    [[-2,1,0,"wood"],[-2,2,0,"wood"],[-2,3,0,"wood"],[-2,4,0,"leaves"],[-3,3,0,"leaves"],[-1,3,0,"leaves"],[-2,3,-1,"leaves"],[-2,3,1,"leaves"],[3,1,-2,"flower"],[2,1,-2,"flower"],[3,1,-1,"flower"]].forEach(([x,y,z,type])=>result.push({x,y,z,type}));
    return result;
  }
  function starterWorld(){
    blocks.clear();world.clear();
    starterBlockList().forEach(addRecord);
    buildCount=0;
  }
  function loadWorldData(saved){
    blocks.clear();world.clear();
    if(saved&&Array.isArray(saved.blocks))saved.blocks.forEach(item=>addRecord({x:Number(item.x),y:Number(item.y),z:Number(item.z),type:item.type}));
    else starterWorld();
    buildCount=Math.max(0,Math.min(100000,Number(saved?.buildCount)||0));
  }
  function normalizeWorld(item,index){
    if(!item||typeof item!=="object")return null;
    const fallbackId="wildscape-"+(index+1);
    const id=String(item.id||fallbackId).slice(0,80);
    const name=String(item.name||("Wildscape "+(index+1))).slice(0,40);
    const savedBlocks=Array.isArray(item.blocks)?item.blocks:starterBlockList();
    return {id,name,buildCount:Math.max(0,Math.min(100000,Number(item.buildCount)||0)),blocks:savedBlocks};
  }
  function renderWorldSelect(){
    if(!worldSelect)return;
    worldSelect.replaceChildren();
    worlds.forEach(item=>{
      const option=document.createElement("option");option.value=item.id;option.textContent=item.name;worldSelect.append(option);
    });
    worldSelect.value=activeWorldId;
  }
  function loadWorld(){
    const savedSet=safeRead(worldsKey);
    const savedList=Array.isArray(savedSet?.worlds)?savedSet.worlds:[];
    worlds=savedList.map(normalizeWorld).filter(Boolean);
    if(!worlds.length){
      const legacy=safeRead(legacyStorageKey);
      worlds=[{id:"wildscape-1",name:"Wildscape 1",buildCount:Math.max(0,Number(legacy?.buildCount)||0),blocks:Array.isArray(legacy?.blocks)?legacy.blocks:starterBlockList()}];
    }
    let remembered="";
    try{remembered=localStorage.getItem(activeWorldKey)||savedSet?.activeWorldId||""}catch{}
    activeWorldId=worlds.some(item=>item.id===remembered)?remembered:worlds[0].id;
    loadWorldData(currentWorld());
    renderWorldSelect();
    try{challengeClaimed=localStorage.getItem(claimKey)==="yes"}catch{challengeClaimed=false}
    writeSave();
  }
  function switchWorld(id){
    if(!worlds.some(item=>item.id===id)||id===activeWorldId)return;
    writeSave();activeWorldId=id;undoStack=[];loadWorldData(currentWorld());renderWorldSelect();writeSave();render();updateStatus(currentWorldName()+" loaded · "+blocks.size+" blocks");
  }
  function createWorld(){
    writeSave();
    let number=1;while(worlds.some(item=>item.name==="Wildscape "+number))number++;
    const id="wildscape-"+Date.now()+"-"+Math.floor(Math.random()*100000);
    const fresh={id,name:"Wildscape "+number,buildCount:0,blocks:starterBlockList()};
    worlds.push(fresh);activeWorldId=id;undoStack=[];loadWorldData(fresh);renderWorldSelect();
    const saved=writeSave();render();updateStatus(saved?fresh.name+" created · unlimited blocks ready":"World created for this session, but this device could not save it.");
  }
  function updateChallenge(){
    const progress=challengeClaimed?goal:Math.min(goal,buildCount);
    if(progressBar)progressBar.value=progress;
    if(progressNode)progressNode.textContent=challengeClaimed?"Challenge completed":progress+" / "+goal+" blocks placed";
    if(!challengeClaimed&&buildCount>=goal){
      challengeClaimed=true;
      try{localStorage.setItem(claimKey,"yes")}catch{}
      const points=window.BioBotProfile?.addPoints?.(20);
      if(challengeNode)challengeNode.textContent=points!==undefined?"Habitat challenge complete! You earned 20 Bio points.":"Habitat challenge complete! Sign in to save Bio points to your profile.";
    }else if(challengeNode&&!challengeClaimed){
      challengeNode.textContent="Place "+goal+" blocks to grow your world and complete the habitat challenge. Resources are unlimited.";
    }else if(challengeNode&&challengeClaimed){
      challengeNode.textContent="Habitat challenge complete. Keep building your worlds!";
    }
  }
  function updateStatus(message){
    if(statusNode)statusNode.textContent=message||(currentWorldName()+" · "+(saveAvailable?"saved on this device":"save space may be full")+" · "+blocks.size+" blocks");
  }
  function render(){
    if(renderer&&scene&&camera)renderer.render(scene,camera);
    updateStatus("World saved · "+blocks.size+" blocks");
    updateChallenge();
  }
  function fit(){
    if(!renderer||!camera)return;
    const width=stage.clientWidth,height=stage.clientHeight;
    if(!width||!height)return;
    renderer.setSize(width,height,false);
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
    render();
  }
  function aimCamera(){
    const targetY=.55;
    const horizontal=distance*Math.cos(pitch);
    camera.position.set(targetX+Math.sin(yaw)*horizontal,targetY+distance*Math.sin(pitch),targetZ+Math.cos(yaw)*horizontal);
    camera.lookAt(targetX,targetY,targetZ);
  }
  function selectBlock(type){
    if(!blockTypes[type])return;
    selectedType=type;
    paletteNode?.querySelectorAll(".eco-block-button").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.block===type)));
    updateStatus(blockTypes[type].label+" selected · tap an open face to place it");
  }
  function selectMode(nextMode){
    mode=nextMode;
    document.getElementById("ecoPlaceMode")?.setAttribute("aria-pressed",String(mode==="place"));
    document.getElementById("ecoRemoveMode")?.setAttribute("aria-pressed",String(mode==="remove"));
    updateStatus(mode==="place"?"Place mode · tap a block face to build":"Remove mode · tap a block to remove it");
  }
  function addPlayerBlock(info){
    if(!withinWorld(info.x,info.y,info.z)){updateStatus("That spot is outside the build area.");return;}
    const cellKey=key(info.x,info.y,info.z);
    if(blocks.has(cellKey)){updateStatus("That spot is already filled. Try another face.");return;}
    pushUndo({kind:"place",block:{x:info.x,y:info.y,z:info.z,type:selectedType}});
    if(!addRecord({x:info.x,y:info.y,z:info.z,type:selectedType}))return;
    buildCount++;writeSave();render();
  }
  function removePlayerBlock(cellKey){
    const removed=removeRecord(cellKey);if(!removed)return;
    pushUndo({kind:"remove",block:removed});writeSave();render();
  }
  function undo(){
    const action=undoStack.pop();
    if(!action){updateStatus("Nothing to undo yet.");return;}
    const cellKey=key(action.block.x,action.block.y,action.block.z);
    if(action.kind==="place"){removeRecord(cellKey);buildCount=Math.max(0,buildCount-1);}
    else addRecord(action.block);
    writeSave();render();updateStatus("Last change undone · "+blocks.size+" blocks");
  }
  function dominantFace(normal){
    const values=[Math.abs(normal.x),Math.abs(normal.y),Math.abs(normal.z)];
    const index=values.indexOf(Math.max(...values));
    const result={x:0,y:0,z:0};
    if(index===0)result.x=Math.sign(normal.x)||1;
    else if(index===1)result.y=Math.sign(normal.y)||1;
    else result.z=Math.sign(normal.z)||1;
    return result;
  }
  function pick(event){
    if(!renderer||!world)return;
    const rect=canvas.getBoundingClientRect();
    mouse.x=((event.clientX-rect.left)/rect.width)*2-1;
    mouse.y=-((event.clientY-rect.top)/rect.height)*2+1;
    raycaster.setFromCamera(mouse,camera);
    const hit=raycaster.intersectObjects(world.children,true).find(item=>item.object.userData.ecoCell);
    if(mode==="remove"){
      if(!hit){updateStatus("Tap a block to remove it.");return;}
      removePlayerBlock(hit.object.userData.ecoCell);return;
    }
    if(hit){
      const [x,y,z]=hit.object.userData.ecoCell.split(",").map(Number);
      const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      const face=dominantFace(normal);
      addPlayerBlock({x:x+face.x,y:y+face.y,z:z+face.z});return;
    }
    const floorHit=raycaster.intersectObject(ground,false)[0];
    if(floorHit)addPlayerBlock({x:Math.round(floorHit.point.x),y:0,z:Math.round(floorHit.point.z)});
    else updateStatus("Tap a block or the ground to build.");
  }
  function resetWorld(){
    if(!window.confirm("Reset "+currentWorldName()+" to the starter island? Its current design will be replaced."))return;
    undoStack=[];starterWorld();writeSave();render();updateStatus(currentWorldName()+" reset to its starter island.");
  }
  function addPalette(){
    if(!paletteNode)return;
    paletteNode.replaceChildren();
    Object.entries(blockTypes).forEach(([type,info])=>{
      const button=document.createElement("button");
      button.type="button";button.className="eco-block-button";button.dataset.block=type;button.setAttribute("aria-pressed",String(type===selectedType));
      const swatch=document.createElement("span");swatch.className="eco-block-swatch";swatch.style.backgroundColor=info.swatch;swatch.setAttribute("aria-hidden","true");
      const label=document.createElement("span");label.textContent=info.emoji+" "+info.label;
      button.append(swatch,label);button.addEventListener("click",()=>selectBlock(type));paletteNode.append(button);
    });
  }
  function setup(three){
    THREE=three;
    renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"low-power"});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.35));
    renderer.setClearColor(0xbfe4eb,1);
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    scene=new THREE.Scene();scene.background=new THREE.Color(0xbfe4eb);
    camera=new THREE.PerspectiveCamera(38,1,.1,100);
    raycaster=new THREE.Raycaster();mouse=new THREE.Vector2();
    const skyLight=new THREE.HemisphereLight(0xeaf7ff,0x6f6347,1.8);scene.add(skyLight);
    const sunlight=new THREE.DirectionalLight(0xfff3d5,2.3);sunlight.position.set(-5,10,7);scene.add(sunlight);
    makeBlockMaterials();
    blockGeometry=new THREE.BoxGeometry(1,1,1);
    flowerStemGeometry=new THREE.BoxGeometry(.08,.42,.08);
    flowerPetalGeometry=new THREE.BoxGeometry(.32,.14,.32);
    flowerCenterGeometry=new THREE.BoxGeometry(.12,.12,.12);
    cactusGeometry=new THREE.BoxGeometry(.58,1,.58);
    mushroomStemGeometry=new THREE.BoxGeometry(.16,.32,.16);
    mushroomCapGeometry=new THREE.BoxGeometry(.55,.22,.55);
    ground=new THREE.Mesh(new THREE.PlaneGeometry(65,65),groundMaterial);ground.rotation.x=-Math.PI/2;ground.position.y=-.53;ground.userData.ground=true;scene.add(ground);
    const grid=new THREE.GridHelper(65,65,0x71846a,0xaebc91);grid.position.y=-.515;scene.add(grid);
    world=new THREE.Group();scene.add(world);
    aimCamera();loadWorld();addPalette();fit();
    new ResizeObserver(fit).observe(stage);
    loadingNode.hidden=true;fallbackNode.hidden=true;
    canvas.addEventListener("pointerdown",event=>{drag={x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY,moved:false,pan:event.shiftKey||event.button!==0};canvas.setPointerCapture(event.pointerId);});
    canvas.addEventListener("pointermove",event=>{
      if(!drag)return;
      const dx=event.clientX-drag.lastX,dy=event.clientY-drag.lastY;
      if(Math.abs(event.clientX-drag.x)+Math.abs(event.clientY-drag.y)>5)drag.moved=true;
      if(drag.moved){
        if(drag.pan){const scale=distance*.002;targetX+=(-dx*Math.cos(yaw)+dy*Math.sin(yaw)) * scale;targetZ+=(dx*Math.sin(yaw)+dy*Math.cos(yaw)) * scale;}
        else{yaw-=dx*.009;pitch=Math.max(.32,Math.min(1.28,pitch+dy*.008));}
        aimCamera();render();
      }
      drag.lastX=event.clientX;drag.lastY=event.clientY;
    });
    canvas.addEventListener("pointerup",event=>{const tap=drag&&!drag.moved&&!drag.pan;drag=null;if(tap)pick(event);});
    canvas.addEventListener("pointercancel",()=>{drag=null;});
    canvas.addEventListener("wheel",event=>{event.preventDefault();distance=Math.max(9,Math.min(60,distance+event.deltaY*.018));aimCamera();render();},{passive:false});
    canvas.addEventListener("contextmenu",event=>event.preventDefault());
    document.getElementById("ecoPlaceMode")?.addEventListener("click",()=>selectMode("place"));
    document.getElementById("ecoRemoveMode")?.addEventListener("click",()=>selectMode("remove"));
    document.getElementById("ecoUndo")?.addEventListener("click",undo);
    document.getElementById("ecoReset")?.addEventListener("click",resetWorld);
    worldSelect?.addEventListener("change",()=>switchWorld(worldSelect.value));
    newWorldButton?.addEventListener("click",createWorld);
    window.addEventListener("resize",fit);
    render();selectMode("place");
  }
  addPalette();
  import("https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js").then(setup).catch(()=>{
    if(loadingNode)loadingNode.hidden=true;
    if(fallbackNode)fallbackNode.hidden=false;
    updateStatus("3D world could not load. Check your internet connection and reload Play.");
  });
})();
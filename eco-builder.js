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
  const storageKey="biobot-eco-world-v1";
  const claimKey="biobot-eco-world-challenge-claimed-v1";
  const goal=12;
  const limit=4;
  const maxHeight=7;
  const blockTypes={
    grass:{label:"Grass",emoji:"🌱",side:0x658748,top:0x83b44c,bottom:0x74523a,swatch:"#83b44c"},
    soil:{label:"Soil",emoji:"🟫",side:0x805a3d,top:0x936843,bottom:0x68482f,swatch:"#936843"},
    stone:{label:"Stone",emoji:"🪨",side:0x858d8b,top:0xa5aaa3,bottom:0x6f7776,swatch:"#858d8b"},
    sand:{label:"Sand",emoji:"🏖️",side:0xc3a96c,top:0xe0ce8b,bottom:0xb59459,swatch:"#e0ce8b"},
    wood:{label:"Wood",emoji:"🪵",side:0x775030,top:0xb1844c,bottom:0x68462d,swatch:"#986a3e"},
    leaves:{label:"Leaves",emoji:"🍃",side:0x4f8a48,top:0x72a94c,bottom:0x3d7545,swatch:"#72a94c"},
    water:{label:"Water",emoji:"💧",side:0x318fa8,top:0x54c2d2,bottom:0x26778e,swatch:"#54c2d2"},
    flower:{label:"Flowers",emoji:"🌼",side:0x568645,top:0x8bbd53,bottom:0x47703c,swatch:"#c56fa0"}
  };
  let THREE=null,renderer=null,scene=null,camera=null,world=null,ground=null,raycaster=null,mouse=null;
  let flowerStemGeometry=null,flowerPetalGeometry=null,flowerCenterGeometry=null;
  let yaw=.72,pitch=.76,distance=14,drag=null,selectedType="grass",mode="place",buildCount=0,challengeClaimed=false;
  let blocks=new Map(),undoStack=[],materials={},blockGeometry=null,groundMaterial=null,flowerStemMaterial=null,flowerPetalMaterial=null,flowerCenterMaterial=null;

  const key=(x,y,z)=>x+","+y+","+z;
  function safeRead(){
    try{return JSON.parse(localStorage.getItem(storageKey)||"null")}catch{return null}
  }
  function writeSave(){
    try{
      localStorage.setItem(storageKey,JSON.stringify({version:1,buildCount,blocks:[...blocks.values()].map(item=>({x:item.x,y:item.y,z:item.z,type:item.type}))}));
      return true;
    }catch{return false}
  }
  function withinWorld(x,y,z){return Number.isInteger(x)&&Number.isInteger(y)&&Number.isInteger(z)&&x>=-limit&&x<=limit&&z>=-limit&&z<=limit&&y>=0&&y<=maxHeight;}
  function makeBlockMaterials(){
    Object.entries(blockTypes).forEach(([type,info])=>{
      const side=new THREE.MeshStandardMaterial({color:info.side,roughness:type==="water" ? .38 : .92,transparent:type==="water",opacity:type==="water" ? .78 : 1,depthWrite:type!=="water"});
      const top=new THREE.MeshStandardMaterial({color:info.top,roughness:type==="water" ? .28 : .9,transparent:type==="water",opacity:type==="water" ? .84 : 1,depthWrite:type!=="water"});
      const bottom=new THREE.MeshStandardMaterial({color:info.bottom,roughness:.95,transparent:type==="water",opacity:type==="water" ? .78 : 1,depthWrite:type!=="water"});
      materials[type]=[side,side,top,bottom,side,side];
    });
    flowerStemMaterial=new THREE.MeshStandardMaterial({color:0x347645,roughness:.9});
    flowerPetalMaterial=new THREE.MeshStandardMaterial({color:0xe997b8,roughness:.82});
    flowerCenterMaterial=new THREE.MeshStandardMaterial({color:0xffd35e,roughness:.75});
    groundMaterial=new THREE.MeshStandardMaterial({color:0xd7cfad,roughness:1});
  }
  function makeVisual(info){
    const group=new THREE.Group();
    group.position.set(info.x,info.y,info.z);
    const base=new THREE.Mesh(blockGeometry,info.type==="flower"?materials.grass:materials[info.type]);
    base.position.y=.5;base.castShadow=true;base.receiveShadow=true;base.userData.ecoCell=key(info.x,info.y,info.z);group.add(base);
    if(info.type==="flower"){
      const stem=new THREE.Mesh(flowerStemGeometry,flowerStemMaterial);
      stem.position.set(0,1.16,0);stem.userData.ecoCell=base.userData.ecoCell;group.add(stem);
      const flower=new THREE.Group();flower.position.set(0,1.4,0);
      const head=new THREE.Mesh(flowerPetalGeometry,flowerPetalMaterial);head.userData.ecoCell=base.userData.ecoCell;flower.add(head);
      const center=new THREE.Mesh(flowerCenterGeometry,flowerCenterMaterial);center.position.y=.07;center.userData.ecoCell=base.userData.ecoCell;flower.add(center);
      group.add(flower);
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
  function starterWorld(){
    blocks.clear();world.clear();
    for(let z=-4;z<=4;z++)for(let x=-4;x<=4;x++){
      let type="grass";
      const pond=(x===1||x===2)&&(z===0||z===1);
      const shore=!pond&&x>=0&&x<=3&&z>=-1&&z<=2&&(x===0||x===3||z===-1||z===2);
      if(pond)type="water";else if(shore)type="sand";
      addRecord({x,y:0,z,type});
    }
    [[-2,1,0,"wood"],[-2,2,0,"wood"],[-2,3,0,"wood"],[-2,4,0,"leaves"],[-3,3,0,"leaves"],[-1,3,0,"leaves"],[-2,3,-1,"leaves"],[-2,3,1,"leaves"],[3,1,-2,"flower"],[2,1,-2,"flower"],[3,1,-1,"flower"]].forEach(([x,y,z,type])=>addRecord({x,y,z,type}));
    buildCount=0;
  }
  function loadWorld(){
    const saved=safeRead();
    if(saved&&Array.isArray(saved.blocks)&&saved.blocks.length<=700){
      blocks.clear();world.clear();
      saved.blocks.forEach(item=>addRecord({x:Number(item.x),y:Number(item.y),z:Number(item.z),type:item.type}));
      buildCount=Math.max(0,Math.min(100000,Number(saved.buildCount)||0));
    }else starterWorld();
    try{challengeClaimed=localStorage.getItem(claimKey)==="yes"}catch{challengeClaimed=false}
    writeSave();
  }
  function updateChallenge(){
    const progress=Math.min(goal,buildCount);
    if(progressBar)progressBar.value=progress;
    if(progressNode)progressNode.textContent=progress+" / "+goal+" blocks placed";
    if(!challengeClaimed&&buildCount>=goal){
      challengeClaimed=true;
      try{localStorage.setItem(claimKey,"yes")}catch{}
      const points=window.BioBotProfile?.addPoints?.(20);
      if(challengeNode)challengeNode.textContent=points!==undefined?"Habitat challenge complete! You earned 20 Bio points.":"Habitat challenge complete! Sign in to save Bio points to your profile.";
    }else if(challengeNode&&!challengeClaimed){
      challengeNode.textContent="Place "+goal+" blocks to grow your world and complete the habitat challenge. Your design saves on this device.";
    }else if(challengeNode&&challengeClaimed){
      challengeNode.textContent="Habitat challenge complete. Keep building your world!";
    }
  }
  function updateStatus(message){
    if(statusNode)statusNode.textContent=message||("World saved · "+blocks.size+" blocks");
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
    camera.position.set(Math.sin(yaw)*horizontal,targetY+distance*Math.sin(pitch),Math.cos(yaw)*horizontal);
    camera.lookAt(0,targetY,0);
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
    if(!window.confirm("Reset your world to the starter island? Your current design will be replaced."))return;
    undoStack=[];starterWorld();writeSave();render();updateStatus("Starter island restored.");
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
    ground=new THREE.Mesh(new THREE.PlaneGeometry(9,9),groundMaterial);ground.rotation.x=-Math.PI/2;ground.position.y=-.53;ground.userData.ground=true;scene.add(ground);
    const grid=new THREE.GridHelper(9,9,0x71846a,0xaebc91);grid.position.y=-.515;scene.add(grid);
    world=new THREE.Group();scene.add(world);
    aimCamera();loadWorld();addPalette();fit();
    new ResizeObserver(fit).observe(stage);
    loadingNode.hidden=true;fallbackNode.hidden=true;
    canvas.addEventListener("pointerdown",event=>{drag={x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY,moved:false};canvas.setPointerCapture(event.pointerId);});
    canvas.addEventListener("pointermove",event=>{
      if(!drag)return;
      const dx=event.clientX-drag.lastX,dy=event.clientY-drag.lastY;
      if(Math.abs(event.clientX-drag.x)+Math.abs(event.clientY-drag.y)>5)drag.moved=true;
      if(drag.moved){yaw-=dx*.009;pitch=Math.max(.32,Math.min(1.28,pitch+dy*.008));aimCamera();render();}
      drag.lastX=event.clientX;drag.lastY=event.clientY;
    });
    canvas.addEventListener("pointerup",event=>{const tap=drag&&!drag.moved;drag=null;if(tap)pick(event);});
    canvas.addEventListener("pointercancel",()=>{drag=null;});
    canvas.addEventListener("wheel",event=>{event.preventDefault();distance=Math.max(8,Math.min(22,distance+event.deltaY*.012));aimCamera();render();},{passive:false});
    canvas.addEventListener("contextmenu",event=>event.preventDefault());
    document.getElementById("ecoPlaceMode")?.addEventListener("click",()=>selectMode("place"));
    document.getElementById("ecoRemoveMode")?.addEventListener("click",()=>selectMode("remove"));
    document.getElementById("ecoUndo")?.addEventListener("click",undo);
    document.getElementById("ecoReset")?.addEventListener("click",resetWorld);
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
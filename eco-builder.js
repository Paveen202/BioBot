(()=> {
  const stage=document.getElementById("ecoWorldStage");
  const canvas=document.getElementById("ecoWorldCanvas");
  if(!stage||!canvas)return;
  const paletteNode=document.getElementById("ecoBlockPalette");
  const categoryNode=document.getElementById("ecoBlockCategories");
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
  const CHUNK_SIZE=16;
  const CHUNK_RADIUS=1;
  const SEA_LEVEL=3;
  const maxHeight=64;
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
  function hexColor(color){return "#"+color.toString(16).padStart(6,"0");}
  function registerBlock(id,label,emoji,side,top,bottom,category,options={}){
    blockTypes[id]={label,emoji,side,top,bottom,swatch:hexColor(top),category,...options};
  }
  const groundIds=new Set(["grass","soil","stone","cobblestone","brick","sand","gravel","clay","glass","snow"]);
  const waterIds=new Set(["water","ice"]);
  const quickPickIds=new Set(["grass","water","wood","leaves","flower","stone"]);
  Object.entries(blockTypes).forEach(([id,info])=>{
    info.category=id==="wood"||id==="planks"||id==="birch"||id==="leaves"?"wood":waterIds.has(id)?"water":groundIds.has(id)?"ground":"nature";
  });

  const woodFamilies=[
    {id:"oak",name:"Oak",log:[0x775030,0xb1844c,0x68462d],plank:[0xa97c48,0xc49a5e,0x805c37],leaf:[0x417a43,0x64a34b,0x315f38],sapling:true},
    {id:"spruce",name:"Spruce",log:[0x65472e,0x9a8055,0x513a29],plank:[0x8d673f,0xb1844d,0x704c32],leaf:[0x315f3c,0x47784a,0x294d35],sapling:true},
    {id:"birch",name:"Birch",log:[0xd5c28d,0xe7d9a9,0xb19d6a],plank:[0xd8c895,0xe7d7a6,0xb8a574],leaf:[0x66874a,0x87a65e,0x536f3b],sapling:true},
    {id:"jungle",name:"Jungle",log:[0x775a39,0xae945d,0x60472f],plank:[0x9f7445,0xc2975c,0x805b38],leaf:[0x39814e,0x56a05d,0x2c693f],sapling:true},
    {id:"acacia",name:"Acacia",log:[0x6f5141,0x9a6650,0x563c32],plank:[0xa65334,0xc56b41,0x82412f],leaf:[0x647c3b,0x8d9a48,0x4a6633],sapling:true},
    {id:"dark_oak",name:"Dark oak",log:[0x3f3022,0x705535,0x30251c],plank:[0x4b3826,0x6a4d31,0x392a20],leaf:[0x405a32,0x60713c,0x31472a],sapling:true},
    {id:"mangrove",name:"Mangrove",log:[0x54413b,0x89735b,0x46342e],plank:[0x713b36,0x985348,0x5a302c],leaf:[0x477b4d,0x6b9b58,0x386340],sapling:true,propagule:true},
    {id:"cherry",name:"Cherry",log:[0x4c3740,0x967b76,0x392932],plank:[0xd39ca1,0xe9b9b5,0xb57c86],leaf:[0x916b91,0xc286a8,0x785779],sapling:true},
    {id:"pale_oak",name:"Pale oak",log:[0x77644d,0xc3b99e,0x62523f],plank:[0xc9bb9a,0xe0d2af,0xa89577],leaf:[0x727b64,0x9ba17c,0x5f694f],sapling:true},
    {id:"bamboo",name:"Bamboo",log:[0x779044,0xb8a94b,0x5b7336],plank:[0xc2a94e,0xe0c764,0x987f36],kind:"block"},
    {id:"crimson",name:"Crimson",log:[0x702e43,0x9d435d,0x562234],plank:[0x842f48,0xa54461,0x642337],kind:"stem"},
    {id:"warped",name:"Warped",log:[0x176c69,0x2a9b91,0x15514f],plank:[0x287d79,0x48a39a,0x1c5f5d],kind:"stem"}
  ];
  function lightenWood(color){
    const r=Math.min(255,((color>>16)&255)+48),g=Math.min(255,((color>>8)&255)+42),b=Math.min(255,(color&255)+32);
    return (r<<16)|(g<<8)|b;
  }
  woodFamilies.forEach(family=>{
    const label=family.kind==="stem"?"stem":family.kind==="block"?"block":"log";
    const cut=family.log.map(lightenWood);
    registerBlock(family.id+"_"+label,family.name+" "+label,"🪵",family.log[0],family.log[1],family.log[2],"wood");
    registerBlock(family.id+"_wood",family.name+(family.kind==="stem"?" hyphae":family.kind==="block"?" block":" wood"),"🪵",family.log[0],family.log[0],family.log[0],"wood");
    registerBlock(family.id+"_stripped_"+label,"Stripped "+family.name.toLowerCase()+" "+label,"🪵",cut[0],cut[1],cut[2],"wood");
    registerBlock(family.id+"_stripped_wood","Stripped "+family.name.toLowerCase()+" wood","🪵",cut[0],cut[0],cut[0],"wood");
    registerBlock(family.id+"_planks",family.name+" planks","🪵",family.plank[0],family.plank[1],family.plank[2],"wood");
    if(family.leaf)registerBlock(family.id+"_leaves",family.name+" leaves","🍃",family.leaf[0],family.leaf[1],family.leaf[2],"wood");
    if(family.sapling)registerBlock(family.id+(family.propagule?"_propagule":"_sapling"),family.name+(family.propagule?" propagule":" sapling"),"🌱",family.leaf[0],family.leaf[1],family.leaf[2],"nature",{shape:"plant",scale:.58});
  });

  const extraBlocks=[
    ["coarse_dirt","Coarse dirt","🟫",0x765536,0x8f6744,0x60432f,"ground"],
    ["rooted_dirt","Rooted dirt","🟫",0x785b3b,0x967345,0x60472f,"ground"],
    ["podzol","Podzol","🌲",0x5e4934,0x806243,0x4c392a,"ground"],
    ["mycelium","Mycelium","🍄",0x756c75,0xa28f9e,0x554c55,"nature"],
    ["mud","Mud","🟤",0x51443a,0x6d5948,0x3e352e,"ground"],
    ["packed_mud","Packed mud","🟤",0x765943,0x9a7654,0x614633,"ground"],
    ["red_sand","Red sand","🏜️",0xb95732,0xd98049,0x91462e,"ground"],
    ["red_sandstone","Red sandstone","🧱",0xb65a38,0xd27a51,0x91462f,"ground"],
    ["mossy_cobblestone","Mossy cobblestone","🪨",0x596950,0x728361,0x495744,"ground"],
    ["granite","Granite","🪨",0x8c6355,0xa77a69,0x714f46,"ground"],
    ["diorite","Diorite","🪨",0xbcbab3,0xe0ddd3,0x99978f,"ground"],
    ["andesite","Andesite","🪨",0x777e7c,0x969b98,0x626866,"ground"],
    ["deepslate","Deepslate","🪨",0x444a52,0x59616a,0x353b42,"ground"],
    ["calcite","Calcite","⬜",0xd3d0c5,0xf0ede0,0xb4b1a7,"ground"],
    ["dripstone","Dripstone","🪨",0x845d4c,0xb18466,0x684637,"ground"],
    ["netherrack","Netherrack","🟥",0x873f3b,0xa9574d,0x69302f,"ground"],
    ["basalt","Basalt","⬛",0x4e5051,0x6a6b68,0x383a3c,"ground"],
    ["obsidian","Obsidian","🟪",0x28243b,0x403957,0x1d1b2c,"ground"],
    ["snow_block","Snow block","❄️",0xcbdce1,0xf7ffff,0xb3c7cd,"ground"],
    ["packed_ice","Packed ice","🧊",0x7eafc9,0xaad6e8,0x628fa7,"water",{transparent:true,opacity:.86,roughness:.2}],
    ["blue_ice","Blue ice","🧊",0x4988bf,0x75b5e5,0x366b9a,"water",{transparent:true,opacity:.82,roughness:.12}],
    ["tall_grass","Tall grass","🌾",0x55934b,0x79b957,0x3c773c,"nature",{shape:"plant"}],
    ["fern","Fern","🌿",0x35794a,0x55a366,0x2c603b,"nature",{shape:"plant"}],
    ["dead_bush","Dead bush","🪵",0x87643c,0xb18a51,0x65482e,"nature",{shape:"plant"}],
    ["vine","Vines","🍃",0x3b8150,0x5da35c,0x2e653f,"nature",{shape:"plant"}],
    ["bamboo_shoot","Bamboo shoot","🎋",0x729444,0xaac15d,0x587336,"nature",{shape:"plant"}],
    ["sugar_cane","Sugar cane","🎋",0x7b9850,0xa8bd6b,0x637b40,"nature",{shape:"plant"}],
    ["lily_pad","Lily pad","🪷",0x4a8c4b,0x6db85b,0x3b713e,"water",{shape:"flat"}],
    ["seagrass","Seagrass","🌿",0x327f76,0x52ae96,0x28645e,"water",{shape:"plant"}],
    ["coral_block","Coral block","🪸",0xd35f73,0xf18c8e,0xa6445a,"water"],
    ["mangrove_roots","Mangrove roots","🌳",0x684c38,0x927050,0x533b2d,"wood"],
    ["azalea","Azalea","🌿",0x4a8347,0x73a654,0x3b6d3b,"nature",{shape:"plant"}],
    ["flowering_azalea","Flowering azalea","🌸",0x658b49,0x91ad59,0x4e713c,"nature",{shape:"plant"}],
    ["small_dripleaf","Small dripleaf","🌿",0x4c8650,0x72af61,0x3c6d41,"nature",{shape:"plant"}],
    ["big_dripleaf","Big dripleaf","🌿",0x3f824d,0x6aa95e,0x32683e,"nature",{shape:"plant"}],
    ["glow_lichen","Glow lichen","✨",0x4b9b86,0x74c5a5,0x377866,"nature",{shape:"plant",transparent:true,opacity:.9}],
    ["cave_vines","Cave vines","🍇",0x42884d,0x70aa51,0x356a3c,"nature",{shape:"plant"}],
    ["melon","Melon","🍉",0x43834b,0x63a753,0x356b3c,"nature"],
    ["hay_bale","Hay bale","🌾",0xb7993e,0xd7ba55,0x90762e,"nature"],
    ["wheat","Wheat","🌾",0xc1993e,0xe1bd54,0x9b7930,"nature"],
    ["carrots","Carrots","🥕",0xc96d32,0xe28b42,0x9a4f2b,"nature"],
    ["potatoes","Potatoes","🥔",0x9d7646,0xc39b5c,0x795b39,"nature"],
    ["beetroots","Beetroots","🍠",0x943b47,0xb8585d,0x742f3a,"nature"],
    ["mangrove_propagule","Mangrove propagule","🌱",0x477949,0x76a55c,0x38643c,"nature",{shape:"plant",scale:.65}],
    ["poppy","Poppy","🌺",0x478241,0x77a94e,0x396a3a,"nature",{shape:"flower",accentColor:0xd3423f}],
    ["dandelion","Dandelion","🌼",0x568645,0x8bbd53,0x47703c,"nature",{shape:"flower",accentColor:0xf6d348}],
    ["blue_orchid","Blue orchid","🪻",0x468448,0x77a753,0x386c3d,"nature",{shape:"flower",accentColor:0x689cdb}],
    ["allium","Allium","🌸",0x568645,0x8bbd53,0x47703c,"nature",{shape:"flower",accentColor:0xa96cc8}],
    ["azure_bluet","Azure bluet","🌼",0x568645,0x8bbd53,0x47703c,"nature",{shape:"flower",accentColor:0xe9dfc7}],
    ["tulip","Tulip","🌷",0x568645,0x8bbd53,0x47703c,"nature",{shape:"flower",accentColor:0xe68563}],
    ["sunflower","Sunflower","🌻",0x568645,0x8bbd53,0x47703c,"nature",{shape:"flower",accentColor:0xffcb43,scale:1.25}],
    ["brown_mushroom","Brown mushroom","🍄",0x6f5b45,0x92734e,0x544334,"nature",{shape:"mushroom",accentColor:0x8e6b47}],
    ["red_mushroom","Red mushroom","🍄",0x715c46,0x967750,0x544334,"nature",{shape:"mushroom",accentColor:0xc34b3e}],
    ["azalea_leaves","Azalea leaves","🌿",0x58794a,0x83a95a,0x45633e,"nature"],
    ["flowering_azalea_leaves","Flowering azalea leaves","🌸",0x667d49,0x93ad5c,0x50653e,"nature"],
    ["azalea","Azalea","🌱",0x4e7a49,0x83a956,0x3a633a,"nature",{shape:"plant"}],
    ["flowering_azalea","Flowering azalea","🌸",0x4e7a49,0x83a956,0x3a633a,"nature",{shape:"flower",accentColor:0xe6a1b8}],
    ["moss_carpet","Moss carpet","🍀",0x4f8647,0x73a955,0x3a6b38,"nature",{shape:"flat"}],
    ["spore_blossom","Spore blossom","🌸",0x57834a,0x7aa754,0x426d3d,"nature",{shape:"flower",accentColor:0xd88fb5}],
    ["hanging_roots","Hanging roots","🌿",0x786447,0xa0835b,0x5e4935,"nature",{shape:"plant"}],
    ["pink_petals","Pink petals","🌸",0x9d6680,0xd394b3,0x754d69,"nature",{shape:"flat"}],
    ["small_dripleaf","Small dripleaf","🌿",0x408b58,0x6dc67a,0x326e49,"nature",{shape:"plant"}],
    ["big_dripleaf","Big dripleaf","🍃",0x398153,0x61b96a,0x2c6542,"nature",{shape:"plant"}],
    ["kelp","Kelp","🌊",0x277f6e,0x51ad82,0x1f6259,"water",{shape:"plant"}],
    ["sea_pickle","Sea pickle","🪸",0x658c4d,0x91ad5b,0x4d713e,"water",{shape:"plant"}],
    ["tube_coral","Tube coral","🪸",0x408dcc,0x67b3e6,0x326b9c,"water"],
    ["brain_coral","Brain coral","🪸",0xd65c8b,0xf28bb1,0xa74770,"water"],
    ["bubble_coral","Bubble coral","🪸",0xa94b9e,0xd16fbd,0x813b7e,"water"],
    ["fire_coral","Fire coral","🪸",0xc84f35,0xec7651,0x993a2a,"water"],
    ["horn_coral","Horn coral","🪸",0xd2a940,0xf0d168,0xa48231,"water"],
    ["tube_coral_fan","Tube coral fan","🪸",0x408dcc,0x67b3e6,0x326b9c,"water",{shape:"flat"}],
    ["brain_coral_fan","Brain coral fan","🪸",0xd65c8b,0xf28bb1,0xa74770,"water",{shape:"flat"}],
    ["bubble_coral_fan","Bubble coral fan","🪸",0xa94b9e,0xd16fbd,0x813b7e,"water",{shape:"flat"}],
    ["fire_coral_fan","Fire coral fan","🪸",0xc84f35,0xec7651,0x993a2a,"water",{shape:"flat"}],
    ["horn_coral_fan","Horn coral fan","🪸",0xd2a940,0xf0d168,0xa48231,"water",{shape:"flat"}],
    ["flowering_vines","Flowering vines","🌺",0x438246,0x76a94e,0x356b3c,"nature",{shape:"plant"}],
    ["oak_leaves","Oak leaves","🍃",0x417a43,0x64a34b,0x315f38,"wood"]
  ];
  extraBlocks.forEach(([id,label,emoji,side,top,bottom,category,options])=>registerBlock(id,label,emoji,side,top,bottom,category,options||{}));

  let THREE=null,renderer=null,scene=null,camera=null,world=null,ground=null,raycaster=null,mouse=null;
  let flowerStemGeometry=null,flowerPetalGeometry=null,flowerCenterGeometry=null,plantBladeGeometry=null,flatGeometry=null;
  let yaw=.72,pitch=.76,distance=18,drag=null,selectedType="grass",mode="place",buildCount=0,challengeClaimed=false;
  let blocks=new Map(),undoStack=[],materials={},blockGeometry=null,groundMaterial=null,flowerStemMaterial=null,flowerPetalMaterial=null,flowerCenterMaterial=null;
  let mushroomStemMaterial=null,mushroomCapMaterial=null,cactusGeometry=null,mushroomStemGeometry=null,mushroomCapGeometry=null,accentMaterials={};
  let worlds=[],activeWorldId="",saveAvailable=true,targetX=0,targetZ=0,activeCategory="quick",builderReady=false,removedTerrain=new Set(),loadedTerrainChunks=new Set(),terrainMeshes=[];

  const key=(x,y,z)=>x+","+y+","+z;
  function safeRead(keyName=legacyStorageKey){
    try{return JSON.parse(localStorage.getItem(keyName)||"null")}catch{return null}
  }
  function currentWorld(){return worlds.find(item=>item.id===activeWorldId)||worlds[0]||null;}
  function currentWorldName(){return currentWorld()?.name||"Wildscape";}
  function writeSave(){
    const active=currentWorld();
    if(active){
      active.blocks=[...blocks.values()].filter(item=>!item.generated).map(item=>({x:item.x,y:item.y,z:item.z,type:item.type}));
      active.removedTerrain=[...removedTerrain];
      active.buildCount=buildCount;
    }
    try{
      const savedWorlds=worlds.map(item=>({id:item.id,name:item.name,seed:item.seed,buildCount:item.buildCount,blocks:item.blocks,removedTerrain:item.removedTerrain||[]}));
      localStorage.setItem(worldsKey,JSON.stringify({version:2,activeWorldId,worlds:savedWorlds}));
      localStorage.setItem(activeWorldKey,activeWorldId);
      if(active)localStorage.setItem(legacyStorageKey,JSON.stringify({version:2,seed:active.seed,buildCount,blocks:active.blocks,removedTerrain:active.removedTerrain}));
      saveAvailable=true;return true;
    }catch{saveAvailable=false;return false}
  }
  function writeWorldIndex(){
    try{
      const savedWorlds=worlds.map(item=>({id:item.id,name:item.name,seed:item.seed,buildCount:item.buildCount,blocks:Array.isArray(item.blocks)?item.blocks:[],removedTerrain:Array.isArray(item.removedTerrain)?item.removedTerrain:[]}));
      localStorage.setItem(worldsKey,JSON.stringify({version:2,activeWorldId,worlds:savedWorlds}));
      localStorage.setItem(activeWorldKey,activeWorldId);
      saveAvailable=true;return true;
    }catch{saveAvailable=false;return false}
  }
  function withinWorld(x,y,z){return Number.isSafeInteger(x)&&Number.isInteger(y)&&Number.isSafeInteger(z)&&y>=0&&y<=maxHeight;}
  function makeBlockMaterials(){
    Object.entries(blockTypes).forEach(([type,info])=>{
      const transparent=Boolean(info.transparent),opacity=info.opacity??1,roughness=info.roughness??.92;
      const side=new THREE.MeshStandardMaterial({color:info.side,roughness,transparent,opacity,depthWrite:!transparent});
      const top=new THREE.MeshStandardMaterial({color:info.top,roughness,transparent,opacity,depthWrite:!transparent});
      const bottom=new THREE.MeshStandardMaterial({color:info.bottom,roughness,transparent,opacity,depthWrite:!transparent});
      materials[type]=[side,side,top,bottom,side,side];
      if(["plant","flat","flower","mushroom"].includes(info.shape)||type==="flower"||type==="mushroom"){
        accentMaterials[type]=new THREE.MeshStandardMaterial({color:info.accentColor??(type==="flower"?0xe997b8:type==="mushroom"?0xb94e3d:info.top),roughness:.85,side:THREE.DoubleSide});
      }
    });
    flowerStemMaterial=new THREE.MeshStandardMaterial({color:0x347645,roughness:.9});
    flowerPetalMaterial=new THREE.MeshStandardMaterial({color:0xe997b8,roughness:.82});
    flowerCenterMaterial=new THREE.MeshStandardMaterial({color:0xffd35e,roughness:.75});
    mushroomStemMaterial=new THREE.MeshStandardMaterial({color:0xf4e9cf,roughness:.9});
    mushroomCapMaterial=new THREE.MeshStandardMaterial({color:0xb94e3d,roughness:.85});
    groundMaterial=new THREE.MeshStandardMaterial({color:0xd7cfad,roughness:1});
  }
  function makeVisual(info){
    const group=new THREE.Group(),cellKey=key(info.x,info.y,info.z),shape=info.shape||(info.type==="flower"?"flower":info.type==="mushroom"?"mushroom":"");
    group.position.set(info.x,info.y,info.z);
    const addPart=(mesh)=>{mesh.userData.ecoCell=cellKey;mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;};
    if(shape==="plant"){
      [Math.PI/4,-Math.PI/4].forEach(rotation=>{const blade=addPart(new THREE.Mesh(plantBladeGeometry,accentMaterials[info.type]));blade.position.y=.52;blade.rotation.y=rotation;});
    }else if(shape==="flat"){
      const flat=addPart(new THREE.Mesh(flatGeometry,accentMaterials[info.type]));flat.position.y=.055;
    }else if(shape==="flower"){
      const stem=addPart(new THREE.Mesh(flowerStemGeometry,flowerStemMaterial));stem.position.y=.22;
      const petals=addPart(new THREE.Mesh(flowerPetalGeometry,accentMaterials[info.type]||flowerPetalMaterial));petals.position.y=.78;
      const center=addPart(new THREE.Mesh(flowerCenterGeometry,flowerCenterMaterial));center.position.y=.86;
    }else if(shape==="mushroom"){
      const stem=addPart(new THREE.Mesh(mushroomStemGeometry,mushroomStemMaterial));stem.position.y=.18;
      const cap=addPart(new THREE.Mesh(mushroomCapGeometry,accentMaterials[info.type]||mushroomCapMaterial));cap.position.y=.44;
    }else{
      const baseType=info.type==="cactus"?"cactus":info.type;
      const base=addPart(new THREE.Mesh(info.type==="cactus"?cactusGeometry:blockGeometry,materials[baseType]));
      base.position.y=.5;
    }
    return group;
  }
  function addRecord(info){
    if(!withinWorld(info.x,info.y,info.z)||!blockTypes[info.type])return false;
    const cellKey=key(info.x,info.y,info.z),generated=info.generated===true;
    if(blocks.has(cellKey)||(generated&&removedTerrain.has(cellKey)))return false;
    const record={x:info.x,y:info.y,z:info.z,type:info.type,generated,chunkId:info.chunkId||"",mesh:null};
    if(!generated){record.mesh=makeVisual(record);world.add(record.mesh);}
    blocks.set(cellKey,record);return true;
  }
  function removeRecord(cellKey){
    const record=blocks.get(cellKey);if(!record)return null;
    if(record.mesh)world.remove(record.mesh);
    blocks.delete(cellKey);
    return {x:record.x,y:record.y,z:record.z,type:record.type,generated:record.generated===true,chunkId:record.chunkId||""};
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
  function hashAt(x,z,seed){
    let n=(Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^Math.imul(seed|0,1442695041))|0;
    n=Math.imul(n^(n>>>13),1274126177);
    return ((n^(n>>>16))>>>0)/4294967295;
  }
  function smoothNoise(x,z,scale,seed){
    const sx=x*scale,sz=z*scale,x0=Math.floor(sx),z0=Math.floor(sz),tx=sx-x0,tz=sz-z0;
    const fx=tx*tx*(3-2*tx),fz=tz*tz*(3-2*tz);
    const a=hashAt(x0,z0,seed),b=hashAt(x0+1,z0,seed),c=hashAt(x0,z0+1,seed),d=hashAt(x0+1,z0+1,seed);
    const top=a+(b-a)*fx,bottom=c+(d-c)*fx;
    return top+(bottom-top)*fz;
  }
  function terrainHeight(x,z,seed){
    const continent=smoothNoise(x,z,.008,seed+17);
    const rolling=smoothNoise(x,z,.045,seed+41);
    const detail=smoothNoise(x,z,.14,seed+73);
    const ridge=1-Math.abs(smoothNoise(x,z,.025,seed+109)-.5)*2;
    if(continent<.36)return Math.max(0,Math.round(rolling*2+detail*.7));
    if(continent<.43)return 2+Math.round(detail*1.3);
    if(continent>.70)return Math.min(25,8+Math.round(rolling*3+ridge*10));
    return Math.min(12,3+Math.round((continent-.43)*8+rolling*3+detail*2));
  }
  function isLegacyStarterSnapshot(items){
    if(!Array.isArray(items)||!items.length)return false;
    const signature=list=>list.map(item=>key(Number(item.x),Number(item.y),Number(item.z))+"="+item.type).sort();
    const old=signature(starterBlockList()),saved=signature(items);
    return old.length===saved.length&&old.every((item,index)=>item===saved[index]);
  }
  function rebuildTerrainMeshes(){
    if(!world||!THREE)return;
    terrainMeshes.forEach(mesh=>world.remove(mesh));terrainMeshes=[];
    const groups=new Map(),columns=new Map(),mergeable=new Set(["grass","soil","stone","sand","snow","water"]);
    blocks.forEach(record=>{
      if(!record.generated)return;
      const info=blockTypes[record.type];
      if(info.shape||record.type==="flower"||record.type==="mushroom"){
        record.mesh=makeVisual(record);world.add(record.mesh);terrainMeshes.push(record.mesh);return;
      }
      if(mergeable.has(record.type)){
        const columnKey=record.x+","+record.z;
        if(!columns.has(columnKey))columns.set(columnKey,[]);
        columns.get(columnKey).push(record);
      }else{
        if(!groups.has(record.type))groups.set(record.type,[]);
        groups.get(record.type).push({...record,height:1});
      }
    });
    columns.forEach(records=>{
      records.sort((a,b)=>a.y-b.y);
      let start=0;
      while(start<records.length){
        let end=start+1;
        while(end<records.length&&records[end].type===records[start].type&&records[end].y===records[end-1].y+1)end++;
        const record=records[start],segment={x:record.x,y:record.y,z:record.z,type:record.type,height:end-start};
        if(!groups.has(segment.type))groups.set(segment.type,[]);
        groups.get(segment.type).push(segment);
        start=end;
      }
    });
    const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),rotation=new THREE.Quaternion(),scale=new THREE.Vector3();
    groups.forEach((records,type)=>{
      const mesh=new THREE.InstancedMesh(blockGeometry,materials[type],records.length);
      const cells=[],segments=[];
      records.forEach((record,index)=>{
        const height=record.height||1;
        position.set(record.x,record.y+height/2,record.z);scale.set(1,height,1);
        matrix.compose(position,rotation,scale);mesh.setMatrixAt(index,matrix);
        cells.push(key(record.x,record.y,record.z));
        segments.push({x:record.x,y:record.y,z:record.z,height});
      });
      mesh.instanceMatrix.needsUpdate=true;mesh.userData.ecoCells=cells;mesh.userData.ecoSegments=segments;mesh.userData.ecoTerrain=true;
      mesh.computeBoundingSphere();mesh.castShadow=false;mesh.receiveShadow=false;
      world.add(mesh);terrainMeshes.push(mesh);
    });
  }
  function terrainCellAtHit(object,instanceId,point){
    const segment=object.userData.ecoSegments?.[instanceId];
    if(segment){
      const y=Math.max(segment.y,Math.min(segment.y+segment.height-1,Math.floor(point.y)));
      return key(segment.x,y,segment.z);
    }
    return object.userData.ecoCell||object.userData.ecoCells?.[instanceId]||"";
  }
  function generateTerrainChunk(cx,cz){
    const chunkId=cx+","+cz,seed=currentWorld()?.seed||1337,startX=cx*CHUNK_SIZE,startZ=cz*CHUNK_SIZE;
    for(let dz=0;dz<CHUNK_SIZE;dz++)for(let dx=0;dx<CHUNK_SIZE;dx++){
      const x=startX+dx,z=startZ+dz,height=terrainHeight(x,z,seed);
      const topType=height<=3?"sand":height>=16?"snow":height>=11?"stone":"grass";
      for(let y=0;y<=height;y++){
        const type=y===height?topType:y>=height-2?"soil":"stone";
        addRecord({x,y,z,type,generated:true,chunkId});
      }
      for(let y=height+1;y<=SEA_LEVEL;y++)addRecord({x,y,z,type:"water",generated:true,chunkId});
      if(topType==="grass"&&height>SEA_LEVEL){
        const tree=hashAt(x,z,seed+701);
        if(tree>.987){
          const trunkHeight=3+Math.floor(hashAt(z,x,seed+809)*2);
          for(let y=height+1;y<=height+trunkHeight;y++)addRecord({x,y,z,type:"wood",generated:true,chunkId});
          const crownY=height+trunkHeight;
          for(let ly=crownY-1;ly<=crownY+1;ly++)for(let lx=-2;lx<=2;lx++)for(let lz=-2;lz<=2;lz++){
            if(Math.abs(lx)+Math.abs(lz)+(ly===crownY+1?2:0)<=3&&!(lx===0&&lz===0&&ly<=crownY))
              addRecord({x:x+lx,y:ly,z:z+lz,type:"leaves",generated:true,chunkId});
          }
        }else if(tree>.978){
          addRecord({x,y:height+1,z,type:"flower",generated:true,chunkId});
        }
      }
    }
    loadedTerrainChunks.add(chunkId);
  }
  function updateTerrainChunks(force=false){
    if(!world||!blockGeometry)return;
    const centerX=Math.floor(targetX/CHUNK_SIZE),centerZ=Math.floor(targetZ/CHUNK_SIZE),wanted=new Set();
    for(let dz=-CHUNK_RADIUS;dz<=CHUNK_RADIUS;dz++)for(let dx=-CHUNK_RADIUS;dx<=CHUNK_RADIUS;dx++)wanted.add((centerX+dx)+","+(centerZ+dz));
    let changed=force;
    for(const chunkId of [...loadedTerrainChunks])if(!wanted.has(chunkId)){
      for(const [cell,record] of blocks)if(record.generated&&record.chunkId===chunkId)blocks.delete(cell);
      loadedTerrainChunks.delete(chunkId);changed=true;
    }
    for(const chunkId of wanted)if(!loadedTerrainChunks.has(chunkId)){
      const [cx,cz]=chunkId.split(",").map(Number);generateTerrainChunk(cx,cz);changed=true;
    }
    if(ground){ground.position.x=targetX;ground.position.z=targetZ;}
    if(changed)rebuildTerrainMeshes();
  }
  function starterWorld(){
    blocks.clear();world.clear();terrainMeshes=[];loadedTerrainChunks.clear();removedTerrain.clear();buildCount=0;
    updateTerrainChunks(true);
  }
  function loadWorldData(saved){
    blocks.clear();world.clear();terrainMeshes=[];loadedTerrainChunks.clear();
    removedTerrain=new Set(Array.isArray(saved?.removedTerrain)?saved.removedTerrain:[]);
    buildCount=Math.max(0,Math.min(100000,Number(saved?.buildCount)||0));
    if(saved&&Array.isArray(saved.blocks))saved.blocks.forEach(item=>addRecord({x:Number(item.x),y:Number(item.y),z:Number(item.z),type:item.type}));
    updateTerrainChunks(true);
  }
  function normalizeWorld(item,index){
    if(!item||typeof item!=="object")return null;
    const fallbackId="wildscape-"+(index+1),id=String(item.id||fallbackId).slice(0,80);
    const name=String(item.name||("Wildscape "+(index+1))).slice(0,40);
    const buildCount=Math.max(0,Math.min(100000,Number(item.buildCount)||0));
    const stored=Array.isArray(item.blocks)?item.blocks:[];
    const savedBlocks=buildCount===0&&isLegacyStarterSnapshot(stored)?[]:stored;
    return {id,name,seed:Number(item.seed)||1337+index*991,buildCount,blocks:savedBlocks,removedTerrain:Array.isArray(item.removedTerrain)?item.removedTerrain:[]};
  }
  function renderWorldSelect(){
    if(!worldSelect)return;
    worldSelect.replaceChildren();
    worlds.forEach(item=>{
      const option=document.createElement("option");option.value=item.id;option.textContent=item.name;worldSelect.append(option);
    });
    worldSelect.value=activeWorldId;
  }
  function loadWorldList(){
    const savedSet=safeRead(worldsKey),savedList=Array.isArray(savedSet?.worlds)?savedSet.worlds:[];
    worlds=savedList.map(normalizeWorld).filter(Boolean);
    if(!worlds.length){
      const legacy=safeRead(legacyStorageKey),legacyBlocks=Array.isArray(legacy?.blocks)?legacy.blocks:[];
      const buildCount=Math.max(0,Math.min(100000,Number(legacy?.buildCount)||0));
      worlds=[{id:"wildscape-1",name:"Wildscape 1",seed:Number(legacy?.seed)||1337,buildCount,
        blocks:buildCount===0&&isLegacyStarterSnapshot(legacyBlocks)?[]:legacyBlocks,
        removedTerrain:Array.isArray(legacy?.removedTerrain)?legacy.removedTerrain:[]}];
    }
    let remembered="";
    try{remembered=localStorage.getItem(activeWorldKey)||savedSet?.activeWorldId||""}catch{}
    activeWorldId=worlds.some(item=>item.id===remembered)?remembered:worlds[0].id;
  }
  function loadWorld(){
    loadWorldList();
    loadWorldData(currentWorld());
    renderWorldSelect();
    try{challengeClaimed=localStorage.getItem(claimKey)==="yes"}catch{challengeClaimed=false}
    writeSave();
  }
  function switchWorld(id){
    if(!worlds.some(item=>item.id===id)||id===activeWorldId)return;
    writeSave();activeWorldId=id;targetX=0;targetZ=0;undoStack=[];
    loadWorldData(currentWorld());renderWorldSelect();writeSave();aimCamera();render();
    updateStatus(currentWorldName()+" loaded · endless terrain");
  }
  function createWorld(){
    if(!worlds.length)loadWorldList();
    if(builderReady)writeSave();
    let number=1;while(worlds.some(item=>item.name==="Wildscape "+number))number++;
    const fresh={id:"wildscape-"+Date.now()+"-"+Math.floor(Math.random()*100000),name:"Wildscape "+number,
      seed:Math.floor(Math.random()*2147483646)+1,buildCount:0,blocks:[],removedTerrain:[]};
    worlds.push(fresh);activeWorldId=fresh.id;targetX=0;targetZ=0;undoStack=[];
    if(builderReady){loadWorldData(fresh);renderWorldSelect();writeSave();aimCamera();render();updateStatus(fresh.name+" created · endless terrain ready");}
    else{renderWorldSelect();const saved=writeWorldIndex();updateStatus(saved?fresh.name+" created · endless terrain will load shortly":"World created for this session · this device could not save it");}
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
    if(statusNode)statusNode.textContent=message||(currentWorldName()+" · "+(saveAvailable?"saved on this device":"save space may be full")+" · "+buildCount+" blocks placed");
  }
  function render(){
    if(renderer&&scene&&camera)renderer.render(scene,camera);
    updateStatus("World saved · "+buildCount+" blocks placed");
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
    const active=currentWorld();
    const surfaceY=terrainHeight(Math.round(targetX),Math.round(targetZ),active?.seed||1337);
    const targetY=Math.max(4,surfaceY+2.5);
    const horizontal=distance*Math.cos(pitch);
    camera.position.set(targetX+Math.sin(yaw)*horizontal,targetY+distance*Math.sin(pitch),targetZ+Math.cos(yaw)*horizontal);
    camera.lookAt(targetX,targetY,targetZ);
    if(ground){ground.position.x=targetX;ground.position.z=targetZ;}
  }
  function panView(dx,dz){
    targetX+=dx;targetZ+=dz;updateTerrainChunks();aimCamera();render();
    updateStatus("Exploring "+currentWorldName()+" · endless terrain");
  }
  function zoomView(direction){
    distance=Math.max(9,Math.min(220,distance*(direction==="in"?.82:1.22)));
    aimCamera();render();
  }
  function selectBlock(type){
    if(!blockTypes[type])return;
    selectedType=type;
    paletteNode?.querySelectorAll(".eco-block-button").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.block===type)));
    updateStatus(blockTypes[type].label+" selected · tap land to place it");
  }
  function selectMode(nextMode){
    mode=nextMode;
    document.getElementById("ecoPlaceMode")?.setAttribute("aria-pressed",String(mode==="place"));
    document.getElementById("ecoRemoveMode")?.setAttribute("aria-pressed",String(mode==="remove"));
    updateStatus(mode==="place"?"Place mode · tap a block face to build":"Remove mode · tap a block to remove it");
  }
  function addPlayerBlock(info){
    if(!withinWorld(info.x,info.y,info.z)){updateStatus("Choose a nearby place in the world.");return;}
    const cellKey=key(info.x,info.y,info.z);
    if(blocks.has(cellKey)){updateStatus("That spot is already filled. Try another face.");return;}
    pushUndo({kind:"place",block:{x:info.x,y:info.y,z:info.z,type:selectedType}});
    if(!addRecord({x:info.x,y:info.y,z:info.z,type:selectedType}))return;
    buildCount++;writeSave();render();
  }
  function removePlayerBlock(cellKey){
    const removed=removeRecord(cellKey);if(!removed)return;
    if(removed.generated)removedTerrain.add(cellKey);
    pushUndo({kind:"remove",block:removed});
    if(removed.generated)rebuildTerrainMeshes();
    writeSave();render();
  }
  function undo(){
    const action=undoStack.pop();
    if(!action){updateStatus("Nothing to undo yet.");return;}
    const cellKey=key(action.block.x,action.block.y,action.block.z);
    if(action.kind==="place"){removeRecord(cellKey);buildCount=Math.max(0,buildCount-1);}
    else{
      if(action.block.generated)removedTerrain.delete(cellKey);
      addRecord(action.block);
      if(action.block.generated)rebuildTerrainMeshes();
    }
    writeSave();render();updateStatus("Last change undone · "+buildCount+" blocks placed");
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
    const hit=raycaster.intersectObjects(world.children,true).find(item=>item.object.userData.ecoCell||((item.object.userData.ecoCells||item.object.userData.ecoSegments)&&Number.isInteger(item.instanceId)));
    if(mode==="remove"){
      if(!hit){updateStatus("Tap a block to remove it.");return;}
      removePlayerBlock(hit.object.userData.ecoCell||hit.object.userData.ecoCells[hit.instanceId]);return;
    }
    if(hit){
      const cellKey=terrainCellAtHit(hit.object,hit.instanceId,hit.point);
      const [x,y,z]=cellKey.split(",").map(Number);
      const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      const face=dominantFace(normal);
      addPlayerBlock({x:x+face.x,y:y+face.y,z:z+face.z});return;
    }
    const floorHit=raycaster.intersectObject(ground,false)[0];
    if(floorHit)addPlayerBlock({x:Math.round(floorHit.point.x),y:0,z:Math.round(floorHit.point.z)});
    else updateStatus("Tap land or a block to build.");
  }
  function resetWorld(){
    if(!window.confirm("Reset "+currentWorldName()+"? Your placed blocks will be removed and the endless terrain will return."))return;
    undoStack=[];starterWorld();writeSave();render();updateStatus(currentWorldName()+" reset to its starter island.");
  }
  function selectCategory(category){
    activeCategory=category;
    categoryNode?.querySelectorAll("[data-eco-category]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.ecoCategory===category)));
    addPalette();
  }
  function addPalette(){
    if(!paletteNode)return;
    paletteNode.replaceChildren();
    Object.entries(blockTypes).filter(([type,info])=>activeCategory==="all"||(activeCategory==="quick"?quickPickIds.has(type):info.category===activeCategory)).forEach(([type,info])=>{
      const button=document.createElement("button");
      button.type="button";button.className="eco-block-button";button.dataset.block=type;button.setAttribute("aria-pressed",String(type===selectedType));
      const swatch=document.createElement("span");swatch.className="eco-block-swatch";swatch.style.backgroundColor=info.swatch;swatch.setAttribute("aria-hidden","true");
      const label=document.createElement("span");label.textContent=info.emoji+" "+info.label;
      button.append(swatch,label);button.addEventListener("click",()=>selectBlock(type));paletteNode.append(button);
    });
  }
  function setup(three){
    THREE=three;
    renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:"low-power"});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.35));
    renderer.setClearColor(0xbfe4eb,1);
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    scene=new THREE.Scene();scene.background=new THREE.Color(0xbfe4eb);
    camera=new THREE.PerspectiveCamera(38,1,.1,700);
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
    plantBladeGeometry=new THREE.PlaneGeometry(.68,1);
    flatGeometry=new THREE.CylinderGeometry(.42,.42,.08,8);
    ground=new THREE.Mesh(new THREE.PlaneGeometry(257,257),groundMaterial);ground.rotation.x=-Math.PI/2;ground.position.y=-.53;ground.userData.ground=true;scene.add(ground);
    world=new THREE.Group();scene.add(world);
    categoryNode?.querySelectorAll("[data-eco-category]").forEach(button=>button.addEventListener("click",()=>selectCategory(button.dataset.ecoCategory)));
    aimCamera();loadWorld();addPalette();fit();
    new ResizeObserver(fit).observe(stage);
    loadingNode.hidden=true;fallbackNode.hidden=true;
    canvas.addEventListener("pointerdown",event=>{drag={x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY,moved:false,pan:event.shiftKey||event.button!==0};canvas.setPointerCapture(event.pointerId);});
    canvas.addEventListener("pointermove",event=>{
      if(!drag)return;
      const dx=event.clientX-drag.lastX,dy=event.clientY-drag.lastY;
      if(Math.abs(event.clientX-drag.x)+Math.abs(event.clientY-drag.y)>5)drag.moved=true;
      if(drag.moved){
        if(drag.pan){const scale=distance*.002;targetX+=(-dx*Math.cos(yaw)+dy*Math.sin(yaw)) * scale;targetZ+=(dx*Math.sin(yaw)+dy*Math.cos(yaw)) * scale;updateTerrainChunks();}
        else{yaw-=dx*.009;pitch=Math.max(.32,Math.min(1.28,pitch+dy*.008));}
        aimCamera();render();
      }
      drag.lastX=event.clientX;drag.lastY=event.clientY;
    });
    canvas.addEventListener("pointerup",event=>{const tap=drag&&!drag.moved&&!drag.pan;drag=null;if(tap)pick(event);});
    canvas.addEventListener("pointercancel",()=>{drag=null;});
    canvas.addEventListener("wheel",event=>{event.preventDefault();distance=Math.max(9,Math.min(220,distance+event.deltaY*.018));aimCamera();render();},{passive:false});
    canvas.addEventListener("contextmenu",event=>event.preventDefault());
    document.getElementById("ecoPlaceMode")?.addEventListener("click",()=>selectMode("place"));
    document.getElementById("ecoRemoveMode")?.addEventListener("click",()=>selectMode("remove"));
    document.getElementById("ecoUndo")?.addEventListener("click",undo);
    document.getElementById("ecoReset")?.addEventListener("click",resetWorld);
    document.querySelectorAll("[data-eco-pan]").forEach(button=>button.addEventListener("click",()=>{const [dx,dz]=button.dataset.ecoPan.split(",").map(Number);panView(dx,dz);}));
    document.querySelectorAll("[data-eco-zoom]").forEach(button=>button.addEventListener("click",()=>zoomView(button.dataset.ecoZoom)));
    window.addEventListener("resize",fit);
    builderReady=true;render();selectMode("place");
  }
  newWorldButton?.addEventListener("click",createWorld);
  worldSelect?.addEventListener("change",()=>{
    if(builderReady){switchWorld(worldSelect.value);return;}
    if(worlds.some(item=>item.id===worldSelect.value)){activeWorldId=worldSelect.value;writeWorldIndex();updateStatus(currentWorldName()+" selected · the 3D scene is loading");}
  });
  addPalette();
  import("https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js").then(setup).catch(()=>{
    if(loadingNode)loadingNode.hidden=true;
    if(fallbackNode)fallbackNode.hidden=false;
    updateStatus("3D world could not load. Check your internet connection and reload Play.");
  });
})();
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Sound } from './audio.js?v=92';
import { createNinja } from './ninja.js?v=99';
import { createPad, PS, glyph } from './pad.js?v=82';
import { lightAt, noiseOf, hearRange, inGrass, wallNear, cornerPeek, visMul, kiFrom, hideSpot, surfaceAt, lightGem } from './stealth.js?v=85';
import { kindOf, searchRing, spreadRadius, investigatePoint } from './ai.js?v=73';
import { killContext, killInfo, guardHp, slashDamage, parryWindow, attackWindup } from './combat.js?v=87';
import { TOOLS, LOADOUT_IDS, defaultLoadout, clampLoadout, ammoFor } from './tools.js?v=86';
import { MISSIONS, missionById, rankForMission } from './missions.js?v=92';
import { ARROWS, arrowById, drawPower } from './bow.js?v=1';
import { createCameraRig, sphereSweep, insideSolid, stepArm, fadeOccluders, clearView, keepFramed } from './camera.js?v=6';
import { diffOf, layoutOf, cutRoofGaps, restoreRoofs, routeRank } from './challenge.js?v=2';
import { dressGuard, dressNinja, clothMaps } from './models.js?v=2';
import { loadSamurai, mountSamurai, unmountSamurai, updateSamurai, samuraiReady, loadNinjaModel, mountPlayerNinja, updatePlayerNinja, ninjaModelReady, playerRightHand, playerLeftHand, playerHip } from './chars.js?v=30';
import { createGrappleRig, edgeFor, beginGrapple, updateGrapple, findLedge, beginMantle, updateMantle, climbableHug, dropLedge, parkourShot, placeParkourCam, hideRig, syncGrappleHand, setGrappleMarker } from './grapple.js?v=32';
import { loadProgress, saveProgress, recordClear } from './progress.js?v=74';
import { loadEnvMaps, applyMap, needleCard, blossomCard, leafCard } from './env.js?v=2';
const ENV = loadEnvMaps();
const $=id=>document.getElementById(id);
const snd=new Sound();
const pad=createPad();
let seed=7; const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};

// ---------- quality ----------
const QUALS=['auto','low','medium','high','ultra'];
let quality=new URLSearchParams(location.search).get('q')||localStorage.getItem('ms_quality')||'auto';if(!QUALS.includes(quality))quality='auto';
const QP={auto:{pr:1.5,bloom:true,ink:true,grass:0.6,shadow:2048,msaa:2,adaptive:true,fx:1,ao:1,dof:1,pbr:1,refl:512,vol:1,lens:1,smaa:0},low:{pr:0.75,bloom:false,ink:false,grass:0.25,shadow:1024,msaa:0,fx:0.6,ao:0,dof:0,pbr:0,refl:0,vol:0,lens:0,smaa:0},medium:{pr:1,bloom:true,ink:true,grass:0.5,shadow:2048,msaa:0,fx:1,ao:0,dof:0,pbr:0,refl:0,vol:1,lens:0,smaa:0},high:{pr:1.5,bloom:true,ink:true,grass:1,shadow:4096,msaa:4,fx:1,ao:1,dof:1,pbr:1,refl:512,vol:1,lens:1,smaa:0},ultra:{pr:2,bloom:true,ink:true,grass:1,shadow:4096,msaa:4,fx:1,ao:1,dof:1,pbr:1,refl:1024,vol:1,lens:1,smaa:1}};

// ---------- renderer / scene ----------
const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,QP[quality].pr)); renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.0;
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene();
const FOGC=new THREE.Color(0x070b14); scene.fog=new THREE.FogExp2(FOGC,0.024); scene.background=FOGC.clone();
const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,0.1,500);
const uTime={value:0};

// toon ramp
function ramp(steps){const d=new Uint8Array(steps.length*4);steps.forEach((v,i)=>{d.set([v,v,v,255],i*4)});const t=new THREE.DataTexture(d,steps.length,1);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return t;}
const RAMP=ramp([70,150,215,255]), RAMP2=ramp([110,200,255]);
const TOONS=[];const T=(c,o={})=>{const m=new THREE.MeshToonMaterial({color:c,gradientMap:RAMP,...o});TOONS.push(m);return m;};
const M=T;
function canvasTex(w,h,draw,rep=[1,1]){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...rep);t.anisotropy=4;return t;}

// lights: cool moon vs warm lanterns
const MOONDIR=new THREE.Vector3(-0.5,0.36,-0.79).normalize();
const hemi=new THREE.HemisphereLight(0x2a3d62,0x08090e,0.34);scene.add(hemi);
const moon=new THREE.DirectionalLight(0xc9d8f2,2.85); moon.castShadow=true;
const moonFill=new THREE.DirectionalLight(0x3a5080,0.28); moonFill.position.set(40,28,50); scene.add(moonFill);
const moonRim=new THREE.DirectionalLight(0xdde6f6,1.85); scene.add(moonRim);
moon.shadow.mapSize.set(QP[quality].shadow,QP[quality].shadow); Object.assign(moon.shadow.camera,{left:-50,right:50,top:50,bottom:-50,near:1,far:260});
moon.shadow.bias=-0.0006; moon.shadow.normalBias=0.04; moon.shadow.camera.updateProjectionMatrix();
moon.target.position.set(0,0,-50); moon.position.copy(moon.target.position).addScaledVector(MOONDIR,140); scene.add(moon,moon.target);

// ---------- painterly sky dome (gradient, mountains, toon clouds, big moon, stars) ----------
const sky=new THREE.Mesh(new THREE.SphereGeometry(450,48,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
 uniforms:{time:uTime,moonDir:{value:MOONDIR},fogC:{value:FOGC},mood:{value:new THREE.Color(0x1a2848)}},
 vertexShader:`varying vec3 vD;void main(){vD=normalize(position);vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}`,
 fragmentShader:`uniform float time;uniform vec3 moonDir,fogC,mood;varying vec3 vD;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
 void main(){vec3 d=normalize(vD);float y=d.y;
  vec3 zen=vec3(.00001,.00003,.00022),mid=vec3(.0008,.0016,.012),hor=vec3(.018,.024,.048);
  vec3 c=mix(hor,mid,smoothstep(0.,.22,y));c=mix(c,zen,smoothstep(.22,.88,y));
  c=mix(c,mood,0.28*(1.-smoothstep(.12,.78,y)));
  float md=dot(d,moonDir);
  c+=vec3(.04,.06,.14)*pow(max(md,0.),8.)*.28+vec3(.22,.28,.46)*pow(max(md,0.),80.)*.22+vec3(.7,.66,.52)*pow(max(md,0.),900.)*.35;
  c+=vec3(.05,.07,.14)*pow(max(md,0.),4.)*smoothstep(.28,-.02,y)*.4;
  // milky way band
  vec3 mwN=normalize(vec3(.35,.55,-.75));float mw=pow(1.-abs(dot(d,mwN)),5.6);
  float mwn=fbm(vec2(atan(d.z,d.x)*3.2,y*6.));c+=vec3(.22,.26,.46)*mw*(.38+.7*mwn)*smoothstep(.02,.18,y);
  // stars
  vec2 sp=vec2(atan(d.z,d.x)*90.,y*180.);vec2 cell=floor(sp);float st=h(cell);
  float sd=length(fract(sp)-.5);float star=step(.978,st)*smoothstep(.16,0.,sd)*(.55+.45*sin(time*2.+st*90.))*smoothstep(.04,.28,y);
  c+=vec3(1.05,1.02,1.12)*star*(.62+.7*st);
  vec2 sp2=sp*1.7+3.1;float st2=h(floor(sp2));float sd2=length(fract(sp2)-.5);
  c+=vec3(.7,.78,.95)*step(.988,st2)*smoothstep(.12,0.,sd2)*smoothstep(.08,.3,y)*.62;
  // moon disk
  float disk=smoothstep(.99990,.999955,md);
  vec2 mu=vec2(dot(d,normalize(cross(moonDir,vec3(0,1,0)))),d.y-moonDir.y)*210.;
  float cr=fbm(mu*1.35+3.)*.55+fbm(mu*3.4)*.3+fbm(mu*8.)*.15;
  vec3 moonC=vec3(1.28,1.2,.96)*(.66+.4*smoothstep(.14,.68,cr));
  moonC*=.84+.2*smoothstep(.95,.12,length(mu));
  c=mix(c,moonC,disk);
  // soft night clouds, no ink outline
  if(y>0.){vec2 uv=d.xz/(y+.18)*1.1+vec2(time*.004,time*.0015);
   float cl=fbm(uv*1.15)+.22*fbm(uv*3.4);float cov=smoothstep(.02,.28,y)*(1.-smoothstep(.62,.92,y));
   float m1=smoothstep(.48,.72,cl)*cov, m2=smoothstep(.62,.84,cl)*cov;
   float lit=pow(max(md,0.),3.2);
   vec3 cb=mix(vec3(.012,.016,.032),vec3(.05,.06,.1),lit), ch=mix(vec3(.04,.05,.09),vec3(.28,.32,.42),lit);
   c=mix(c,cb,m1*.62);c=mix(c,ch,m2*.48);c=mix(c,moonC,disk*(1.-m2*.45));
  }
  // layered mountains
  float az=atan(d.z,d.x);
  float m1h=.035+.075*fbm(vec2(az*2.2,1.)),m2h=.015+.048*fbm(vec2(az*4.,7.)),m3h=.008+.03*fbm(vec2(az*7.,3.));
  c=mix(c,mix(fogC,vec3(.1,.13,.26),.58),step(y,m1h));
  c=mix(c,mix(fogC,vec3(.06,.09,.2),.34),step(y,m2h));
  c=mix(c,mix(fogC,vec3(.04,.055,.13),.22),step(y,m3h));
  c=mix(c,fogC,smoothstep(.03,-.05,y));
  gl_FragColor=vec4(c,1.);}`}));
sky.renderOrder=-10;sky.frustumCulled=false;
// sky is baked into a cube map (re-baked every few seconds for cloud drift) instead of shading ~8 fbm per pixel every frame
const skyScene=new THREE.Scene();skyScene.add(sky);const skyRT=new THREE.WebGLCubeRenderTarget(1024,{type:THREE.HalfFloatType,generateMipmaps:false});
const skyCam=new THREE.CubeCamera(1,1000,skyRT);scene.background=skyRT.texture;let skyT=-99;
function bakeSky(now){if(now-skyT<3)return;skyT=now;uTime.value=now;skyCam.update(renderer,skyScene);}

// ---------- ground ----------
const grassTex=ENV.grass;
const ground=new THREE.Mesh(new THREE.PlaneGeometry(600,600),T(0x6d7d62,{map:grassTex})); ground.rotation.x=-Math.PI/2; ground.position.z=-50; ground.receiveShadow=true; scene.add(ground);
const stoneTex=ENV.paving;
const street=new THREE.Mesh(new THREE.PlaneGeometry(8,150),T(0x8d8a84,{map:stoneTex})); street.rotation.x=-Math.PI/2; street.position.set(0,0.02,-55); street.receiveShadow=true; scene.add(street);
applyMap(street.material, ENV.paving, ENV.pavingN);
applyMap(ground.material, ENV.grass);
const gravelM=T(0x8a8174,{map:ENV.rock});applyMap(gravelM,ENV.rock,ENV.rockN);
[-5.15,5.15].forEach(x=>{const sh=new THREE.Mesh(new THREE.PlaneGeometry(2.1,150),gravelM);sh.rotation.x=-Math.PI/2;sh.position.set(x,0.015,-55);sh.receiveShadow=true;scene.add(sh);});

// ---------- textures for architecture ----------
function wallTex(plaster,wood){return canvasTex(256,256,(x,w,h)=>{x.fillStyle=plaster;x.fillRect(0,0,w,h);
  for(let i=0;i<400;i++){x.fillStyle=`rgba(0,0,0,${Math.random()*0.04})`;x.fillRect(Math.random()*w,Math.random()*h,6,6);}
  x.fillStyle=wood;x.fillRect(0,h*0.68,w,h*0.32);x.fillStyle='rgba(0,0,0,.25)';for(let i=0;i<w;i+=18)x.fillRect(i,h*0.68,2,h*0.32);
  x.fillStyle=wood;x.fillRect(0,0,w,14);x.fillRect(0,h*0.66,w,10);x.fillRect(0,0,12,h);x.fillRect(w-12,0,12,h);x.fillRect(w*0.5-6,0,12,h*0.68);x.fillRect(0,h*0.3,w,8);});}
const wallMats=[T(0xd2c4a4,{map:ENV.plaster}),T(0xc4b08c,{map:ENV.plaster}),T(0xb08968,{map:ENV.plaster})];
const shojiTex=canvasTex(128,128,(x,w,h)=>{x.fillStyle='#f3e2b8';x.fillRect(0,0,w,h);x.fillStyle='#3a2416';x.fillRect(0,0,w,5);x.fillRect(0,h-5,w,5);x.fillRect(0,0,5,h);x.fillRect(w-5,0,5,h);
  for(let i=1;i<5;i++)x.fillRect(i*w/5-1.5,0,3,h);for(let j=1;j<6;j++)x.fillRect(0,j*h/6-1.5,w,3);});
const shojiMat=new THREE.MeshBasicMaterial({map:shojiTex,color:new THREE.Color(1.28,0.92,0.5)});
const shojiDim=new THREE.MeshBasicMaterial({map:shojiTex,color:new THREE.Color(0.42,0.32,0.22)});
const woodMat=T(0x6a4a32,{map:ENV.siding}), darkWood=T(0x2b1d18,{map:ENV.siding});
const plankMat=T(0x7a5a3a,{map:ENV.planks});
const roofMats=[0x2c333c,0x34302c,0x283430].map(c=>{const m=T(c,{map:ENV.roof});applyMap(m,ENV.roof,ENV.roofN);m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;').replace('#include <fog_vertex>','#include <fog_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;').replace('#include <color_fragment>','#include <color_fragment>\nfloat tl=abs(fract(vWP.z*3.4)-.5);float ridge=abs(fract(vWP.x*4.2)-.5);diffuseColor.rgb*=.78+.28*smoothstep(.04,.16,tl);diffuseColor.rgb*=.9+.12*smoothstep(.08,.22,ridge);');};return m;});

// ---------- level geometry ----------
const colliders=[], solids=[];
const topAt=(c,x,z)=>c.h?c.h(x,z):c.top;
function box(x,z,w,d,h,mat,y0=0){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y0+h/2,z);m.castShadow=m.receiveShadow=true;scene.add(m);solids.push(m);
  colliders.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,top:y0+h,bot:y0});return m;}
// curved Japanese gable roof (concave slopes + upturned eaves); walkable along its curve
function roof(x,z,w,d,y,_h,col){const W=w+1.6,D=d+1.0,H=Math.min(1.9,0.22*w),hw=W/2;
  const prof=u=>0.12+H*Math.pow(1-Math.abs(u),1.6)+0.28*Math.pow(Math.max(0,Math.abs(u)-0.8)/0.2,2);
  const sh=new THREE.Shape(),N=24;for(let i=0;i<=N;i++){const u=-1+2*i/N;i?sh.lineTo(u*hw,prof(u)):sh.moveTo(u*hw,prof(u));}
  for(let i=N;i>=0;i--){const u=-1+2*i/N;sh.lineTo(u*hw*0.97,prof(u)-0.28);}
  const g=new THREE.ExtrudeGeometry(sh,{depth:D,bevelEnabled:false});g.translate(0,0,-D/2);g.computeVertexNormals();
  const m=new THREE.Mesh(g,roofMats[(typeof col==='number'?col:0)%3]);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;scene.add(m);solids.push(m);roofMeshes.push(m);
  const ridge=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.28,D+0.42),darkWood);ridge.position.set(x,y+prof(0)+0.08,z);ridge.castShadow=true;scene.add(ridge);roofMeshes.push(ridge);
  const ridgeCap=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.16,D+0.5,8),roofMats[(typeof col==='number'?col:0)%3]);ridgeCap.rotation.x=Math.PI/2;ridgeCap.position.set(x,y+prof(0)+0.28,z);ridgeCap.castShadow=true;scene.add(ridgeCap);roofMeshes.push(ridgeCap);
  [-1,1].forEach(s=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(0.13,0.18,0.34,8),darkWood);o.rotation.x=Math.PI/2;o.position.set(x,y+prof(0)+0.22,z+s*(D/2+0.18));scene.add(o);roofMeshes.push(o);
    const barge=new THREE.Mesh(new THREE.BoxGeometry(W*0.98,0.1,0.12),darkWood);barge.position.set(x,y+0.42,z+s*(D/2+0.02));barge.rotation.z=s*0.02;scene.add(barge);});
  const rows=Math.max(5,Math.floor(D/0.38));
  for(let r=0;r<rows;r++){const zz=z-D/2+0.2+r*(D-0.4)/Math.max(1,rows-1);for(const side of[-1,1]){const tile=new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.07,0.34,6),roofMats[(typeof col==='number'?col:0)%3]);tile.rotation.z=Math.PI/2;tile.rotation.y=side*0.55;tile.position.set(x+side*hw*0.52,y+prof(side*0.52)+0.08,zz);tile.castShadow=true;scene.add(tile);}}
  colliders.push({minX:x-hw,maxX:x+hw,minZ:z-D/2,maxZ:z+D/2,top:y+prof(0)+0.2,bot:y,h:(px)=>y+prof(THREE.MathUtils.clamp((px-x)/hw,-1,1))+0.02});}
const roofMeshes=[];
let reedM=null;
const lanterns=[],flick=[];let lightCount=0;
const JP_FONT='"Shippori Mincho","WenQuanYi Micro Hei",serif';
const signRedraw=[];
function jpTex(w,h,draw){const paint=(x,W,H)=>{draw(x,W,H);};const t=canvasTex(w,h,paint);signRedraw.push(()=>{const c=t.image,x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);paint(x,c.width,c.height);t.needsUpdate=true;});return t;}
function paintVert(x,w,h,text,fg,bg){x.fillStyle=bg;x.fillRect(0,0,w,h);x.strokeStyle=fg;x.lineWidth=6;x.strokeRect(5,5,w-10,h-10);x.fillStyle=fg;x.font='800 '+Math.floor(w*0.42)+'px '+JP_FONT;x.textAlign='center';x.textBaseline='middle';[...text].forEach((ch,i)=>x.fillText(ch,w/2,h*(i+0.7)/(text.length+0.3)));}
const lanternTex=jpTex(64,96,(x,w,h)=>{x.fillStyle='#f2c27a';x.fillRect(0,0,w,h);x.fillStyle='#8a1f18';x.font='800 28px '+JP_FONT;x.textAlign='center';x.fillText('月',w/2,h*0.42);x.fillText('夜',w/2,h*0.72);});
const lanternMat=new THREE.MeshBasicMaterial({map:lanternTex,color:new THREE.Color(2.15,0.95,0.38)});
const lanternDark=new THREE.MeshBasicMaterial({map:lanternTex,color:new THREE.Color(0.18,0.12,0.08)});
function lantern(x,y,z,light){const g=new THREE.Group();const b=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.24,0.62,12),lanternMat);
  const c1=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.18,0.07,10),darkWood);c1.position.y=0.34;const c2=c1.clone();c2.position.y=-0.34;g.add(b,c1,c2);
  for(let i=0;i<4;i++){const rib=new THREE.Mesh(new THREE.TorusGeometry(0.23,0.012,5,12),darkWood);rib.rotation.x=Math.PI/2;rib.position.y=-0.22+i*0.15;g.add(rib);}
  const cord=new THREE.Mesh(new THREE.CylinderGeometry(0.012,0.012,0.28,5),darkWood);cord.position.y=0.5;g.add(cord);
  g.position.set(x,y,z);g.userData.lantern=true;g.userData.paper=b;g.power=0.85;g.userData.power=0.85;scene.add(g);lanterns.push(g);if(light&&lightCount<14){lightCount++;const l=new THREE.PointLight(0xff9a50,6.35,13.8,1.68);l.position.set(x,y-0.3,z);scene.add(l);flick.push([l,6.35]);g.userData.lamp=l;}}
// stone lantern (toro)
const stoneM=T(0x8a8680,{map:ENV.rock});applyMap(stoneM,ENV.rock,ENV.rockN);const toroGlow=new THREE.MeshBasicMaterial({color:new THREE.Color(2.4,1.5,0.7)});
function toro(x,z,light){const g=new THREE.Group();const add=(geo,y,m=stoneM)=>{const o=new THREE.Mesh(geo,m);o.position.y=y;o.castShadow=true;g.add(o);return o;};
  add(new THREE.CylinderGeometry(0.45,0.55,0.25,8),0.12);add(new THREE.CylinderGeometry(0.14,0.18,0.9,8),0.7);add(new THREE.CylinderGeometry(0.42,0.3,0.2,6),1.2);
  add(new THREE.BoxGeometry(0.42,0.42,0.42),1.5,toroGlow);add(new THREE.ConeGeometry(0.6,0.4,6),1.9);add(new THREE.SphereGeometry(0.12,8,6),2.15);
  g.position.set(x,0,z);g.userData.lantern=true;g.power=0.7;g.userData.power=0.7;scene.add(g);lanterns.push(g);if(light&&lightCount<14){lightCount++;const l=new THREE.PointLight(0xffb060,4.8,8.5,1.9);l.position.set(x,1.6,z);scene.add(l);flick.push([l,4.8]);g.userData.lamp=l;}}
// houses on both sides of the street
const engawas=[];
const hideBeams=[];
let li=0;
for(let z=-6;z>-92;z-=11){for(const side of[-1,1]){
  if(rnd()<0.12) continue;
  const pierBand=side===1&&z<-46&&z>-78;
  let w=6+rnd()*3,d=7+rnd()*2,h=3+rnd()*2.5,x=side*(4+w/2+0.5+rnd()*1.5);
  if(pierBand){w=Math.min(w,4.2);x=Math.min(x,8.15-w/2);}
  box(x,z,w,d,h,wallMats[(rnd()*3)|0]); colliders[colliders.length-1].house=true; colliders[colliders.length-1].engawa=side; roof(x,z,w,d,h,0,(li+(z|0))&3);
  const sideWall=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(2.2,d*0.34),h*0.36),rnd()<0.55?shojiMat:shojiDim);sideWall.position.set(x+side*(w/2+0.03),h*0.48,z);sideWall.rotation.y=side*Math.PI/2;scene.add(sideWall);
  engawas.push({minX:side<0?x+w/2-0.15:x-w/2-0.85,maxX:side<0?x+w/2+0.85:x-w/2+0.15,minZ:z-d/2,maxZ:z+d/2,side});
  const plinth=new THREE.Mesh(new THREE.BoxGeometry(w+0.18,0.42,d+0.18),stoneM);plinth.position.set(x,0.21,z);plinth.castShadow=plinth.receiveShadow=true;scene.add(plinth);
  const dado=new THREE.Mesh(new THREE.BoxGeometry(w+0.04,h*0.34,d+0.04),woodMat);dado.position.set(x,0.42+h*0.17,z);dado.castShadow=dado.receiveShadow=true;scene.add(dado);
  // glowing paper screens facing the street
  const lit=rnd()<0.7;const s=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(2.4,d*0.36),h*0.38),lit?shojiMat:shojiDim);s.position.set(x-side*(w/2+0.03),h*0.46,z+(rnd()-0.5)*1.2);s.rotation.y=-side*Math.PI/2;scene.add(s);
  const s2=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(1.5,d*0.22),h*0.28),rnd()<0.45?shojiMat:shojiDim);s2.position.set(x-side*(w/2+0.03),h*0.5,z+(rnd()<0.5?-d*0.28:d*0.28));s2.rotation.y=-side*Math.PI/2;scene.add(s2);
  // wooden porch beam
  const beam=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.18,d+0.5),darkWood);beam.position.set(x-side*(w/2+0.18),h-0.08,z);scene.add(beam);
  {const fx=x-side*(w/2);for(const zz of[z-d/2,z+d/2]){const p=new THREE.Mesh(new THREE.BoxGeometry(0.2,h,0.2),darkWood);p.position.set(fx-side*0.08,h/2,zz);p.castShadow=p.receiveShadow=true;scene.add(p);}
   const nR=Math.max(4,Math.floor(d/0.42));for(let k=0;k<=nR;k++){const rf=new THREE.Mesh(new THREE.BoxGeometry(0.85,0.08,0.08),woodMat);rf.position.set(fx-side*0.42,h+0.04,z-d/2+k*d/nR);rf.castShadow=true;scene.add(rf);}
   const eave=new THREE.Mesh(new THREE.BoxGeometry(0.95,0.06,d+0.55),darkWood);eave.position.set(fx-side*0.48,h-0.02,z);eave.castShadow=true;scene.add(eave);
   const pl=new THREE.Mesh(new THREE.BoxGeometry(0.38,0.36,d+0.36),stoneM);pl.position.set(fx-side*0.1,0.18,z);pl.receiveShadow=true;scene.add(pl);
   const dk=new THREE.Mesh(new THREE.BoxGeometry(0.72,0.06,d*0.86),plankMat);dk.position.set(fx-side*0.46,0.4,z);dk.receiveShadow=true;scene.add(dk);
   const rail=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.08,d*0.82),darkWood);rail.position.set(fx-side*0.8,0.72,z);scene.add(rail);}
  if(rnd()<0.6){lantern(x-side*(w/2+0.4),h-0.75,z+d/2-0.6,(li++%3)===0);}
  dressHouse(x,z,w,d,h,side);
  if(rnd()<0.5&&!pierBand){const x2=x+side*(w/2+4+rnd()*2),h2=2.5+rnd()*4;box(x2,z+rnd()*2,6,7,h2,wallMats[(rnd()*3)|0]);roof(x2,z,6,7,h2,0,(li+1)%3);dressHouse(x2,z,6,7,h2,side);}
}}
function dressHouse(x,z,w,d,h,side){
  const fx=x-side*(w/2);
  for(const zz of [z-d/2+0.12,z+d/2-0.12,z]){const post=new THREE.Mesh(new THREE.BoxGeometry(0.22,h-0.08,0.22),woodMat);post.position.set(fx-side*0.05,h/2,zz);post.castShadow=true;scene.add(post);}
  for(const yy of [0.95,1.85,h-0.22]){const beam=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.1,d-0.15),darkWood);beam.position.set(fx-side*0.05,yy,z);scene.add(beam);}
  const lattice=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(1.7,d*0.24),0.72),woodMat);lattice.position.set(fx-side*0.06,1.15,z+d*0.28);lattice.rotation.y=-side*Math.PI/2;scene.add(lattice);
  for(let i=0;i<5;i++){const bar=new THREE.Mesh(new THREE.BoxGeometry(0.03,0.7,0.03),darkWood);bar.position.set(fx-side*0.08,1.15,z+d*0.28-0.55+i*0.26);scene.add(bar);}
  if(h>3.4){const hb=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.2,d*0.72),darkWood);const by=Math.min(h-0.55,2.05);hb.position.set(fx-side*0.55,by,z);hb.castShadow=true;scene.add(hb);
    hideBeams.push({minX:Math.min(fx-side*0.55-0.28,fx-side*0.55+0.28),maxX:Math.max(fx-side*0.55-0.28,fx-side*0.55+0.28),minZ:z-d*0.34,maxZ:z+d*0.34,top:by+0.12,bot:by-0.1});
    colliders.push({minX:Math.min(fx-side*0.55-0.28,fx-side*0.55+0.28),maxX:Math.max(fx-side*0.55-0.28,fx-side*0.55+0.28),minZ:z-d*0.34,maxZ:z+d*0.34,top:by+0.12,bot:by-0.1,beam:true});
    for(const zz of [z-d*0.3,z+d*0.3]){const post=new THREE.Mesh(new THREE.BoxGeometry(0.12,by,0.12),darkWood);post.position.set(fx-side*0.55,by/2,zz);post.castShadow=true;scene.add(post);}}
}
// stacks of crates for hopping
const crateTex=canvasTex(64,64,(x,w,h)=>{x.fillStyle='#8a5e36';x.fillRect(0,0,w,h);x.strokeStyle='#4a2e18';x.lineWidth=6;x.strokeRect(3,3,w-6,h-6);x.beginPath();x.moveTo(3,3);x.lineTo(w-3,h-3);x.stroke();});
const crateM=T(0xffffff,{map:crateTex});
[[3,-20],[-3,-47],[2.8,-70]].forEach(([x,z])=>{box(x,z,1.4,1.4,1.4,crateM);box(x+0.2,z+1.5,1.4,1.4,1.4,crateM);});
// boundary walls (plaster with tile caps)
const wm=T(0xcfc4ae,{map:ENV.plaster});
[[-34,-50,1,140],[34,-50,1,140],[0,16,69,1],[0,-122,69,1]].forEach(([x,z,w,d])=>{box(x,z,w,d,4,wm);const base=new THREE.Mesh(new THREE.BoxGeometry(w+0.35,1.15,d+0.35),stoneM);base.position.set(x,0.57,z);base.castShadow=base.receiveShadow=true;scene.add(base);const cap=new THREE.Mesh(new THREE.BoxGeometry(w+0.8,0.28,d+0.8),roofMats[0]);cap.position.set(x,4.12,z);cap.castShadow=true;scene.add(cap);
  const along=Math.max(w,d),steps=Math.max(4,Math.floor(along/1.6));for(let i=0;i<steps;i++){const t=(i+0.5)/steps-0.5;const bx=w>d?x+t*w:x,bz=d>w?z+t*d:z;const block=new THREE.Mesh(new THREE.BoxGeometry(w>d?1.35:w+0.42,0.42,d>w?1.35:d+0.42),stoneM);block.position.set(bx,0.28+(i%2)*0.38,bz);block.castShadow=block.receiveShadow=true;scene.add(block);}});
// pagoda
const PZ=-108; box(0,PZ,22,16,1,T(0x8d8a92)); // stone base
const pagWall=[T(0xffffff,{map:wallTex('#b8342c','#2a1a18')}),T(0xffffff,{map:wallTex('#c23b30','#2a1a18')})];
const tiers=[[10,4],[8,3.2],[6.4,3],[5,2.8],[3.6,2.4]]; let py=1;
tiers.forEach(([s,h],i)=>{box(0,PZ,s,s,h,pagWall[i%2],py);py+=h;
  const r=(s+3)/2*Math.SQRT2,pts=[new THREE.Vector2(r*1.06,-0.05),new THREE.Vector2(r,-0.28),new THREE.Vector2(r*0.85,0.05),new THREE.Vector2(r*0.7,0.22),new THREE.Vector2(s/2*Math.SQRT2,0.5),new THREE.Vector2(0.01,0.5)];
  const eave=new THREE.Mesh(new THREE.LatheGeometry(pts,4),roofMats[0]);eave.rotation.y=Math.PI/4;eave.position.set(0,py-0.05,PZ);eave.castShadow=eave.receiveShadow=true;scene.add(eave);solids.push(eave);
  colliders.push({minX:-(s+3)/2,maxX:(s+3)/2,minZ:PZ-(s+3)/2,maxZ:PZ+(s+3)/2,top:py+0.17,bot:py-0.17});
  lantern((s+2.6)/2,py-0.75,PZ+(s+2.6)/2,i%2===0);lantern(-(s+2.6)/2,py-0.75,PZ+(s+2.6)/2,false);py+=0.35;});
const spire=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.2,4,6),T(0xd8b45a));spire.position.set(0,py+2,PZ);scene.add(spire);
for(let i=0;i<5;i++){const r=new THREE.Mesh(new THREE.TorusGeometry(0.3-i*0.03,0.06,6,12),T(0xd8b45a));r.rotation.x=Math.PI/2;r.position.set(0,py+0.8+i*0.5,PZ);scene.add(r);}
// the scroll (on the 3rd eave, front)
const scroll=new THREE.Group();{const r=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.22,1,12),new THREE.MeshBasicMaterial({color:new THREE.Color(2.4,2.0,1.1)}));r.rotation.z=Math.PI/2;
  const e=new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.28,0.12,12),M(0x552211));e.rotation.z=Math.PI/2;e.position.x=0.55;const e2=e.clone();e2.position.x=-0.55;scroll.add(r,e,e2);}
const eave2=colliders.filter(c=>c.bot>0&&Math.abs(c.maxZ-c.minZ-11)<0.01)[0];const scrollEaveTop=eave2.top;
let itemBaseY=scrollEaveTop+0.8;
scroll.position.set(0,itemBaseY,PZ+4.6); scene.add(scroll);
const scrollLight=new THREE.PointLight(0xffdd88,20,8);scrollLight.position.copy(scroll.position);scene.add(scrollLight);
// exit gate (torii)
const gate=new THREE.Group();const vermil=T(0xd8432c);[-3,3].forEach(x=>{const p=new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.34,6,12),vermil);p.position.set(x,3,0);p.castShadow=true;gate.add(p);});
{const b=new THREE.Mesh(new THREE.BoxGeometry(8,0.4,0.5),vermil);b.position.y=5;gate.add(b);
 const kas=new THREE.Shape();kas.moveTo(-5,0.15);kas.quadraticCurveTo(0,-0.25,5,0.45);kas.lineTo(5,0.8);kas.quadraticCurveTo(0,0.15,-5,0.8);kas.lineTo(-5,0.15);
 const top=new THREE.Mesh(new THREE.ExtrudeGeometry(kas,{depth:0.6,bevelEnabled:false}),darkWood);top.position.set(0,5.9,-0.3);top.castShadow=true;gate.add(top);
 const top2=top.clone();top2.scale.x=-1;top2.material=darkWood;gate.add(top2);}
gate.position.set(0,0,10);scene.add(gate);lantern(-2.4,3,10.4,true);lantern(2.4,3,10.4,false);
const exitRing=new THREE.Mesh(new THREE.RingGeometry(1.8,2.2,32),new THREE.MeshBasicMaterial({color:new THREE.Color(0.5,2.2,0.9),transparent:true,opacity:0.7,side:2}));
exitRing.rotation.x=-Math.PI/2;exitRing.position.set(0,0.05,9);exitRing.visible=false;scene.add(exitRing);
// street lanterns on poles + stone lanterns
for(let z=-12;z>-100;z-=22){const p=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.08,3),woodMat);p.position.set(3.6,1.5,z);p.castShadow=true;scene.add(p);
  const arm=new THREE.Mesh(new THREE.BoxGeometry(0.08,0.08,0.6),woodMat);arm.position.set(3.6,3,z);scene.add(arm);lantern(3.6,2.6,z+0.3,true);}
for(let z=-23;z>-100;z-=22)toro(-3.7,z,(z|0)%2===0);
toro(-4.5,-96,true);toro(4.5,-96,false);

// ---------- koi pond (stylized water, ripples, moon glint) ----------
const POND={x:-22,z:-106,r:5.5};const inPond=(x,z,m=0)=>Math.hypot(x-POND.x,z-POND.z)<POND.r+m;
const waterMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:uTime,skyCube:{value:skyRT.texture},moonDir:{value:MOONDIR},center:{value:new THREE.Vector2(POND.x,POND.z)},R:{value:POND.r},fogC:{value:FOGC},tRefl:{value:null},texMat:{value:new THREE.Matrix4()},useRefl:{value:0}},
 vertexShader:`varying vec3 vWP;varying vec4 vRP;uniform mat4 texMat;void main(){vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;vRP=texMat*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`uniform float time,R,useRefl;uniform sampler2D tRefl;varying vec4 vRP;uniform samplerCube skyCube;uniform vec3 moonDir,fogC;uniform vec2 center;varying vec3 vWP;
 void main(){vec2 p=vWP.xz;float r=length(p-center)/R;vec3 V=normalize(cameraPosition-vWP);
  float a1=sin(length(p-center-vec2(1.5,-1.))*7.-time*2.2),a2=sin(dot(p,vec2(.8,.35))*3.1+time*1.2),a3=sin(dot(p,vec2(-.3,.9))*4.3-time*1.7);
  float a4=sin(dot(p,vec2(1.7,-1.1))*6.1+time*2.6),a5=sin(dot(p,vec2(-2.3,-.7))*8.3-time*3.1),a6=sin(dot(p,vec2(.4,2.9))*11.-time*3.7);
  vec3 N=normalize(vec3((a1*.5+a2*.3+a4*.16+a6*.06)*.075,1.,(a3*.5+a1*.2+a5*.16+a6*.05)*.075));
  float fres=pow(1.-max(dot(V,N),0.),2.5);
  vec3 deep=vec3(.01,.04,.09),sh=vec3(.03,.13,.18),skyR=vec3(.06,.12,.32);
  vec3 c=mix(sh,deep,smoothstep(.2,.95,1.-r))*.45;vec3 Rf0=reflect(-V,N);Rf0.y=abs(Rf0.y);vec3 refl=textureCube(skyCube,Rf0).rgb;if(useRefl>0.){vec4 rp=vRP;rp.xy+=N.xz*rp.w*.06;refl=mix(refl,texture2DProj(tRefl,rp).rgb,useRefl);}c=mix(c,refl*(.8+.15*useRefl),clamp(.12+useRefl*.14+fres*.85,0.,.94));
  vec3 Rf=reflect(-V,N);float sp=dot(Rf,moonDir);c+=vec3(1.6,1.6,1.5)*step(.994,sp)+vec3(.55,.62,.95)*smoothstep(.955,.993,sp)*.45;float lg=dot(Rf,normalize(vec3(.75,.2,-.3)));c+=vec3(1.5,.75,.3)*smoothstep(.985,.998,lg)*.5;
  float rings=step(.96,sin(r*26.-time*2.))*(1.-r)*.14;c+=vec3(.6,.75,1.)*rings;
  float foam=smoothstep(.93,.99,r)*.7*(.6+.4*step(.0,sin(atan(p.y-center.y,p.x-center.x)*14.+time)));c=mix(c,vec3(.7,.82,1.),foam*.55);
  float caus=pow(max(0.,sin(p.x*3.1+time*1.4)+sin(p.y*2.7-time*1.1)+sin((p.x+p.y)*4.2+time*.8)),2.)*.08;
  c+=vec3(.15,.35,.4)*caus*(1.-r);float fd=length(cameraPosition-vWP);c=mix(c,fogC,1.-exp(-fd*fd*.0192*.0192));
  gl_FragColor=vec4(c,mix(.94,mix(.7,.97,fres),useRefl));}`});
let reflector=null;
{const w=new THREE.Mesh(new THREE.CircleGeometry(POND.r,64),waterMat);w.rotation.x=-Math.PI/2;w.position.set(POND.x,0.07,POND.z);w.renderOrder=1;scene.add(w);
 reflector=new Reflector(new THREE.CircleGeometry(POND.r,32),{textureWidth:512,textureHeight:512,clipBias:0.003});reflector.rotation.copy(w.rotation);reflector.position.copy(w.position);reflector.material.colorWrite=false;reflector.material.depthWrite=false;reflector.renderOrder=-1;reflector.raycast=()=>{};
 {const ob=reflector.onBeforeRender;reflector.onBeforeRender=function(r,s,c){w.visible=false;ob.call(this,r,s,c);w.visible=true;};}scene.add(reflector);waterMat.uniforms.tRefl.value=reflector.getRenderTarget().texture;waterMat.uniforms.texMat.value=reflector.material.uniforms.textureMatrix.value;
 const bed=new THREE.Mesh(new THREE.CircleGeometry(POND.r+0.1,48),T(0x1d3a3a));bed.rotation.x=-Math.PI/2;bed.position.set(POND.x,0.03,POND.z);bed.receiveShadow=true;scene.add(bed);
 const rockM=[T(0x8f8c96),T(0x6f6e7c)];for(let i=0;i<30;i++){const a=i/30*6.283+rnd()*0.1,s=0.35+rnd()*0.4;const r=new THREE.Mesh(new THREE.IcosahedronGeometry(s,0),rockM[i%2]);
  r.position.set(POND.x+Math.cos(a)*(POND.r+0.25),s*0.35,POND.z+Math.sin(a)*(POND.r+0.25));r.rotation.set(rnd()*3,rnd()*3,rnd()*3);r.scale.y=0.6;r.castShadow=r.receiveShadow=true;scene.add(r);}
 const padM=T(0x3f7a4a);for(let i=0;i<9;i++){const a=rnd()*6.28,d=1+rnd()*3.6;const p=new THREE.Mesh(new THREE.CylinderGeometry(0.45+rnd()*0.25,0.45,0.03,14,1,false,0.3,5.9),padM);p.position.set(POND.x+Math.cos(a)*d,0.09,POND.z+Math.sin(a)*d);p.rotation.y=rnd()*6;scene.add(p);
  if(i%3===0){const f=new THREE.Mesh(new THREE.IcosahedronGeometry(0.16,0),new THREE.MeshBasicMaterial({color:new THREE.Color(1.6,0.7,1.0)}));f.position.copy(p.position);f.position.y=0.2;f.scale.y=0.7;scene.add(f);}}
 toro(POND.x+POND.r+1.4,POND.z-2,true);
 reedM=new THREE.Mesh(new THREE.CylinderGeometry(0.018,0.028,0.85,6),T(0x6d8a45));reedM.visible=false;reedM.castShadow=false;scene.add(reedM);
 const reedStalk=T(0x5d7a3c);
 for(let i=0;i<14;i++){const a=i/14*6.283;const stalk=new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.03,1.15+rnd()*0.4,5),reedStalk);stalk.position.set(POND.x+Math.cos(a)*(POND.r-0.35),0.55,POND.z+Math.sin(a)*(POND.r-0.35));stalk.rotation.z=(rnd()-0.5)*0.2;scene.add(stalk);}}
const koi=[];{const km=[T(0xff7a2a),T(0xf4f0ea),T(0xffb040)];for(let i=0;i<6;i++){const g=new THREE.Group();const b=new THREE.Mesh(new THREE.SphereGeometry(0.16,10,8),km[i%3]);b.scale.set(0.7,0.45,1.8);
  const t=new THREE.Mesh(new THREE.ConeGeometry(0.12,0.25,6),km[(i+1)%3]);t.rotation.x=-Math.PI/2;t.position.z=-0.36;t.scale.x=0.4;g.add(b,t);g.position.y=0.045;g.userData={dyn:1,r:1.2+rnd()*3.3,s:(0.25+rnd()*0.3)*(i%2?1:-1),o:rnd()*6,tail:t};scene.add(g);koi.push(g);}}
function updateKoi(t){koi.forEach(k=>{const u=k.userData,a=t*u.s+u.o;k.position.x=POND.x+Math.cos(a)*u.r;k.position.z=POND.z+Math.sin(a)*u.r*0.8;k.rotation.y=-a+(u.s>0?0:Math.PI);u.tail.rotation.y=Math.sin(t*8+u.o)*0.5;});}

// ---------- cloth: nobori banners and noren curtains (vertex-shader wind) ----------
function crestTex(bg,fg){return canvasTex(128,256,(x,w,h)=>{x.fillStyle=bg;x.fillRect(0,0,w,h);x.fillStyle=fg;x.fillRect(0,0,w,10);x.fillRect(0,h-10,w,10);
  x.beginPath();x.arc(w/2,h*0.3,34,0,6.283);x.lineWidth=7;x.strokeStyle=fg;x.stroke();for(let i=0;i<5;i++){const a=i/5*6.283-1.57;x.beginPath();x.arc(w/2+Math.cos(a)*14,h*0.3+Math.sin(a)*14,9,0,6.283);x.fill();}
  for(let i=0;i<3;i++)x.fillRect(w/2-20+i*16,h*0.55,8,h*0.33);});}
function clothMat(tex,hang){const m=T(0xffffff,{map:tex,side:THREE.DoubleSide});m.onBeforeCompile=s=>{s.uniforms.time=uTime;s.vertexShader='uniform float time;\n'+s.vertexShader.replace('#include <begin_vertex>',
  hang?`vec3 transformed=position;float gust=pow(max(0.,sin(time*.23+1.1)),4.);float k=clamp((0.4-position.y)/0.8,0.,1.);vec4 wp=modelMatrix*vec4(position,1.);transformed.z+=sin(time*2.4+wp.x*1.3+position.x*5.)*(0.09+gust*0.16)*k;`
      :`vec3 transformed=position;float gust=pow(max(0.,sin(time*.23+1.1)),4.);float k=clamp(position.x/0.7,0.,1.);vec4 wp=modelMatrix*vec4(0.,0.,0.,1.);transformed.z+=(sin(time*3.1-position.x*5.+position.y*1.6+wp.z)*(0.18+gust*0.34)+sin(time*5.3-position.x*9.)*0.05)*k;transformed.x-=abs(sin(time*3.1+position.y))*(0.04+gust*0.08)*k;`);};return m;}
const banTex=[jpTex(128,256,(x,w,h)=>paintVert(x,w,h,'月影','#1d2a52','#e7eef8')),jpTex(128,256,(x,w,h)=>paintVert(x,w,h,'夜','#f2e6cc','#8a1f18')),jpTex(128,256,(x,w,h)=>paintVert(x,w,h,'影','#f0e2c0','#1d2a52'))];
const banners=[];for(let z=-16,i=0;z>-96;z-=19,i++){const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,4.4,6),darkWood);pole.position.set(-3.95,2.2,z);pole.castShadow=true;scene.add(pole);
  const f=new THREE.Mesh(new THREE.PlaneGeometry(0.7,2.4,10,12).translate(0.35,0,0),clothMat(banTex[i%3],false));f.position.set(-3.95,2.7,z);f.rotation.y=-Math.PI/2;f.castShadow=true;f.userData.dyn=1;scene.add(f);banners.push(f);}
// noren curtains are added on houses with lit screens
function noren(x,y,z,rotY,i){const n=new THREE.Mesh(new THREE.PlaneGeometry(1.8,0.8,12,6),clothMat(banTex[(i+2)%3],true));n.position.set(x,y,z);n.rotation.y=rotY;n.userData.dyn=1;n.castShadow=true;scene.add(n);}
{let i=0;scene.children.filter(o=>o.isMesh&&o.material===shojiMat).forEach(s=>{if(i++%2)return;const nx=s.position.x+Math.sign(-s.position.x)*0.06;noren(nx,s.position.y+s.geometry.parameters.height*0.5+0.15,s.position.z,s.rotation.y,i);});}

// ---------- inverted-hull ink outline (for smooth organic shapes) ----------
const hullMat=new THREE.MeshBasicMaterial({color:0x07060f,side:THREE.BackSide});
hullMat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position+normal*0.035;');};
function inkHull(root,mat=hullMat){const list=[];root.traverse(o=>{if(o.isMesh&&!o.userData.noHull&&o.material!==hullMat)list.push(o);});list.forEach(o=>{const h=new THREE.Mesh(o.geometry,mat);h.userData.noHull=true;h.raycast=()=>{};o.add(h);});}

// ---------- trees: pines + sakura ----------
const trunkM=T(0x5a4030,{map:ENV.bark}),pineM=T(0x243f30),pineM2=T(0x2d4e3a),sakM=T(0xd9a0b4),sakM2=T(0xe8c0cc);
const NEEDLE=needleCard(), BLOSSOM=blossomCard(), LEAF=leafCard();
// wind in world space (trees are merged into world-space geometry, so foliage + outlines sway together)
const WIND='float gust=pow(max(0.,sin(time*.23+1.1)),4.);float wh=min(max(0.,wpw.y-1.),6.);vec2 wv=vec2(sin(time*1.1+wpw.x*.13+wpw.z*.07),cos(time*.9+wpw.z*.11+wpw.x*.05))*(.55+gust*1.2)+vec2(sin(time*2.9+wpw.x*.8+wpw.z*.5),cos(time*3.3+wpw.z*.9))*.16;float wg=.5+.4*sin(time*.27+wpw.x*.02)+gust*.85;transformed.xz+=wv*wh*wh*.01*wg;';
function windify(m,hull){m.onBeforeCompile=s=>{s.uniforms.time=uTime;s.vertexShader='uniform float time;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position'+(hull?'+normal*0.035':'')+';vec3 wpw=(modelMatrix*vec4(position,1.)).xyz;'+WIND);};m.customProgramCacheKey=()=>'wind'+(hull?'h':'');return m;}
const needleM=windify(T(0xffffff,{map:NEEDLE,alphaTest:0.28,side:THREE.DoubleSide}));
const blossomM=windify(T(0xffffff,{map:BLOSSOM,alphaTest:0.22,side:THREE.DoubleSide}));
const leafCardM=windify(T(0xffffff,{map:LEAF,alphaTest:0.3,side:THREE.DoubleSide}));
[trunkM,pineM,pineM2,sakM,sakM2].forEach(m=>windify(m));const treeHull=windify(new THREE.MeshBasicMaterial({color:0x07060f,side:THREE.BackSide}),true);
const treePos=[];
const freeAt=(x,z,r,pm=8)=>!colliders.some(c=>x>c.minX-r&&x<c.maxX+r&&z>c.minZ-r&&z<c.maxZ+r)&&Math.abs(x)>5&&!inPond(x,z,pm);
function pine(x,z,s){const g=new THREE.Group();const tr=new THREE.Mesh(new THREE.CylinderGeometry(0.1*s,0.28*s,5.1*s,8),trunkM);tr.position.y=2.55*s;tr.rotation.z=(rnd()-0.5)*0.18;g.add(tr);
  for(let i=0;i<7;i++){const y=(1.55+i*0.52)*s;const reach=(2.05-i*0.22)*s;const arms=5+(i%2);
    for(let k=0;k<arms;k++){const a=k/arms*6.28+i*0.47+(rnd()-0.5)*0.2;const br=new THREE.Mesh(new THREE.CylinderGeometry(0.025*s,0.045*s,reach*0.72,5),trunkM);br.position.set(Math.cos(a)*reach*0.28,y,Math.sin(a)*reach*0.28);br.rotation.z=Math.cos(a)*1.05;br.rotation.x=-Math.sin(a)*1.05;g.add(br);
      for(let n=0;n<4;n++){const card=new THREE.Mesh(new THREE.PlaneGeometry(reach*(0.72+n*0.1),0.62*s),needleM);const rr=reach*(0.38+n*0.16);card.position.set(Math.cos(a)*rr,y-0.1*s+n*0.03*s,Math.sin(a)*rr);card.rotation.set(-0.28-n*0.1,a+n*0.35,0.12);g.add(card);
        const card2=card.clone();card2.rotation.y+=1.2;card2.position.y-=0.06*s;g.add(card2);}}}
  g.position.set(x,0,z);g.rotation.y=rnd()*6;g.traverse(o=>{o.castShadow=true;o.receiveShadow=true});scene.add(g);return g;}
const bambooM=windify(T(0x243820)), bambooNode=windify(T(0x1a2c18)), bambooLeaf=windify(T(0x2c4a30,{map:LEAF,alphaTest:0.3,side:THREE.DoubleSide}));
function bamboo(x,z,s){const g=new THREE.Group();const n=5+((rnd()*4)|0);for(let i=0;i<n;i++){const h=(3.4+rnd()*1.8)*s;const stalk=new THREE.Mesh(new THREE.CylinderGeometry(0.035*s,0.05*s,h,6),bambooM);stalk.position.set((rnd()-0.5)*0.7*s,h/2,(rnd()-0.5)*0.7*s);stalk.rotation.z=(rnd()-0.5)*0.08;g.add(stalk);
    for(let k=1;k<5;k++){const node=new THREE.Mesh(new THREE.TorusGeometry(0.048*s,0.012*s,4,8),bambooNode);node.rotation.x=Math.PI/2;node.position.set(stalk.position.x,h*k/5,stalk.position.z);g.add(node);}
    for(let k=0;k<5;k++){const leaf=new THREE.Mesh(new THREE.PlaneGeometry(0.42*s,0.12*s),bambooLeaf);leaf.position.set(stalk.position.x+(rnd()-0.5)*0.28,h*(0.58+k*0.07),stalk.position.z+(rnd()-0.5)*0.28);leaf.rotation.set(-0.85,rnd()*6,0.35);g.add(leaf);}}
  g.position.set(x,0,z);g.traverse(o=>{o.castShadow=true;o.receiveShadow=true});scene.add(g);treePos.push([x,3.2*s,z]);return g;}
function sakura(x,z,s){const g=new THREE.Group();const tr=new THREE.Mesh(new THREE.CylinderGeometry(0.12*s,0.24*s,3.2*s,8),trunkM);tr.position.y=1.6*s;g.add(tr);
  for(let i=0;i<5;i++){const a=i/5*6.28+rnd()*0.3;const br=new THREE.Mesh(new THREE.CylinderGeometry(0.035*s,0.07*s,1.7*s,5),trunkM);br.position.set(Math.cos(a)*0.5*s,2.55*s,Math.sin(a)*0.5*s);br.rotation.z=Math.cos(a)*0.75;br.rotation.x=Math.sin(a)*0.75;g.add(br);}
  for(let i=0;i<18;i++){const a=i/18*6.28;const card=new THREE.Mesh(new THREE.PlaneGeometry(0.85*s,0.8*s),blossomM);const r=0.55+rnd()*0.85;card.position.set(Math.cos(a)*r*s,(3.05+rnd()*1.25)*s,Math.sin(a)*r*s);card.rotation.set(rnd()*0.8,a,rnd()*0.5);g.add(card);}
  g.position.set(x,0,z);g.traverse(o=>{o.castShadow=true;o.receiveShadow=true});scene.add(g);treePos.push([x,4*s,z]);return g;}
{let n=0,tries=0;while(n<34&&tries<900){tries++;const x=(rnd()*2-1)*31,z=12-rnd()*130;if(!freeAt(x,z,2.2))continue;if(Math.hypot(x,z-10)<6)continue;if(x>8.8&&x<21&&z<-48&&z>-76)continue;(rnd()<0.45?sakura:pine)(x,z,0.8+rnd()*0.5);n++;}
 // backdrop forest outside walls
 for(let i=0;i<60;i++){const s=rnd()<0.5?-1:1,x=s*(38+rnd()*40),z=20-rnd()*170;(rnd()<0.25?sakura:pine)(x,z,1.1+rnd()*0.9);}
 for(let i=0;i<20;i++){const x=(rnd()*2-1)*60,z=-128-rnd()*40;pine(x,z,1.2+rnd());}
 sakura(-9,-100,1.3);sakura(9,-114,1.2);
 for(const [bx,bz,bs] of [[-8.4,-18,1], [9.2,-34,1.05], [-9.6,-58,0.95], [8.8,-82,1.1], [-18,-96,1.15], [16,-28,0.9]]) bamboo(bx,bz,bs);}
// undergrowth: bushes, ferns, mossy rocks
const bushM=windify(T(0x2d5a40)),bushM2=windify(T(0x3a6e4c)),fernM=windify(T(0x4a8a52,{side:THREE.DoubleSide}));
function bush(x,z,s){const g=new THREE.Group();for(let i=0;i<7;i++){const card=new THREE.Mesh(new THREE.PlaneGeometry(0.55*s,0.7*s),leafCardM);card.position.set((rnd()-0.5)*0.55*s,0.32*s+rnd()*0.2,(rnd()-0.5)*0.55*s);card.rotation.set(-0.4+rnd()*0.5,rnd()*6.28,0);g.add(card);}
  g.position.set(x,0,z);g.traverse(o=>{o.castShadow=true;o.receiveShadow=true});scene.add(g);}
function fern(x,z,s){const g=new THREE.Group();for(let i=0;i<5;i++){const f=new THREE.Mesh(new THREE.PlaneGeometry(0.18*s,0.7*s),fernM);f.position.y=0.32*s;f.rotation.set(-0.5-rnd()*0.3,i/5*6.28,0);g.add(f);}
  g.position.set(x,0,z);scene.add(g);}
{let n=0,tries=0;while(n<48&&tries<700){tries++;const x=(rnd()*2-1)*32,z=10-rnd()*128;if(!freeAt(x,z,1.1,2)||Math.abs(x)<5.2)continue;if(x>8.8&&x<21&&z<-48&&z>-76)continue;bush(x,z,0.7+rnd()*0.6);if(rnd()<0.55)fern(x+(rnd()-0.5)*1.4,z+(rnd()-0.5)*1.4,0.8+rnd()*0.5);n++;}
 for(let i=0;i<16;i++){const a=i/16*6.283;fern(POND.x+Math.cos(a)*(POND.r+1.3),POND.z+Math.sin(a)*(POND.r+1.3),0.9+rnd()*0.4);}
 const moss=T(0x4a6a48);for(let i=0;i<22;i++){const x=(rnd()*2-1)*30,z=8-rnd()*120;if(!freeAt(x,z,0.6,1)||Math.abs(x)<4.6)continue;const r=new THREE.Mesh(new THREE.IcosahedronGeometry(0.28+rnd()*0.35,0),i%2?stoneM:moss);r.position.set(x,0.12,z);r.scale.y=0.55;r.rotation.set(rnd(),rnd(),rnd());r.castShadow=r.receiveShadow=true;scene.add(r);}}

const MERGED=[];
// ---------- wind-swaying instanced grass ----------
const grassGeo=(()=>{const g=new THREE.BufferGeometry();const p=[],uv=[];const segs=3;for(let i=0;i<=segs;i++){const t=i/segs,w=0.028*(1-t);p.push(-w,t,0,w,t,0);uv.push(0,t,1,t);}
  const idx=[];for(let i=0;i<segs;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}g.setIndex(idx);g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(new Array(p.length).fill(0).map((_,i)=>i%3===1?1:0),3));return g;})();
const grassMat=T(0x3d5a3c,{side:THREE.DoubleSide,transparent:true,depthWrite:false});
grassMat.onBeforeCompile=s=>{s.uniforms.time=uTime;s.vertexShader='uniform float time;varying float vH;\n'+s.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=position;vH=uv.y;
  vec3 ip=instanceMatrix[3].xyz;float gust=pow(max(0.,sin(time*.23+1.1)),4.);float wv=sin(time*1.7+ip.x*0.35+ip.z*0.22)*(0.5+gust*1.3)+sin(time*3.1+ip.x*1.3)*0.18;transformed.x+=wv*(0.3+gust*0.62)*uv.y*uv.y;transformed.z+=wv*(0.14+gust*0.28)*uv.y*uv.y;`);
  s.fragmentShader='varying float vH;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(.45,1.15,vH);');};
const PAMPAS=[[-11.5,-11,5.8],[-13,-22,6.4],[14.5,-46,5.8],[-16,-74,6.4],[12,-98,5.6],[-11,-108,5.2]];
function inPampas(x,z){for(const p of PAMPAS){if(Math.hypot(x-p[0],z-p[1])<p[2])return true;}return false;}
const GRASS_MAX=38000;const grass=new THREE.InstancedMesh(grassGeo,grassMat,GRASS_MAX);grass.receiveShadow=true;grass.renderOrder=2;
const grassTall=new Uint8Array(GRASS_MAX),grassHue=new Float32Array(GRASS_MAX);
{const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler();let n=0;
 const plant=(x,z,tall)=>{if(n>=GRASS_MAX)return;if(Math.abs(x)>33.4)return;if(!tall&&Math.abs(x)<4.3)return;if(inPond(x,z,0.6)||colliders.some(cc=>x>cc.minX&&x<cc.maxX&&z>cc.minZ&&z<cc.maxZ))return;
  const s=(tall?1.45:0.3)+rnd()*(tall?0.95:0.5);e.set((rnd()-0.5)*(tall?0.18:0.3),rnd()*6.28,(rnd()-0.5)*(tall?0.18:0.3));q.setFromEuler(e);m.compose(new THREE.Vector3(x,0,z),q,new THREE.Vector3((tall?1.15:1)+rnd(),s,1));grass.setMatrixAt(n,m);grassTall[n]=tall?1:0;grassHue[n]=rnd();n++;};
 for(const p of PAMPAS){for(let i=0;i<420;i++){const a=rnd()*6.283,r=Math.sqrt(rnd())*p[2];plant(p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r,true);}}
 let t=0;while(n<GRASS_MAX&&t<GRASS_MAX*4){t++;let x,z;
  if(n%3===0){const tp=treePos[(rnd()*treePos.length)|0]||[10,0,-30];x=tp[0]+(rnd()-0.5)*9;z=tp[2]+(rnd()-0.5)*9;}else{x=(rnd()*2-1)*33;z=15-rnd()*136;}
  if(!freeAt(x,z,0.1,0.6)&&Math.abs(x)>4)continue;plant(x,z,inPampas(x,z));}
 grass.userData.max=n;grass.count=Math.floor(n*QP[quality].grass);}
function paintTrees(id){if(id==='castle'){sakM.color.set(0xc43a28);sakM2.color.set(0xe07038);}else if(id==='temple'){sakM.color.set(0xf3efe6);sakM2.color.set(0xffffff);}else if(id==='harbor'){sakM.color.set(0x6d7c74);sakM2.color.set(0x8b9a90);}else{sakM.color.set(0xf3a6c4);sakM2.color.set(0xffc8da);}}
function paintGrass(id){const c=new THREE.Color();for(let i=0;i<grass.userData.max;i++){const h=grassHue[i],tall=grassTall[i];
  if(tall){if(id==='castle')c.setHSL(0.08+h*0.04,0.62,0.42+h*0.08);else if(id==='temple')c.setHSL(0.14+h*0.04,0.28,0.62+h*0.08);else if(id==='harbor')c.setHSL(0.12+h*0.03,0.22,0.38+h*0.08);else c.setHSL(0.11+h*0.05,0.55,0.46+h*0.1);}
  else{if(id==='castle')c.setHSL(0.09+h*0.04,0.38,0.2+h*0.06);else if(id==='temple')c.setHSL(0.28+h*0.05,0.18,0.28+h*0.06);else if(id==='harbor')c.setHSL(0.42+h*0.04,0.16,0.18+h*0.05);else c.setHSL(0.28+h*0.06,0.28+h*0.08,0.16+h*0.07);}
  grass.setColorAt(i,c);}if(grass.instanceColor)grass.instanceColor.needsUpdate=true;grassMat.color.set(0xffffff);}
paintGrass('village');
scene.add(grass);

// ---------- particles: fireflies + falling petals ----------
function particles(count,make,color,size,additive,fall){const g=new THREE.BufferGeometry(),p=[],r=[];for(let i=0;i<count;i++){const v=make(i);p.push(...v);r.push(rnd()*100);}
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('rnd',new THREE.Float32BufferAttribute(r,1));
  const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:additive?THREE.AdditiveBlending:THREE.NormalBlending,
   uniforms:{time:uTime,color:{value:color},size:{value:size},fall:{value:fall}},
   vertexShader:`uniform float time,size,fall;attribute float rnd;varying float vA;varying float vR;void main(){vec3 p=position;float t=time+rnd*10.;
    if(fall>0.){float ph=fract(t*0.055+rnd*.37);p.y=position.y*(1.-ph);p.x+=sin(t*0.9+rnd)*0.8+ph*3.;p.z+=cos(t*0.7+rnd*2.)*0.8;float gust=pow(max(0.,sin(time*.23+1.1)),4.);float sa=time*1.9+rnd*6.28;p.x+=gust*(cos(sa)*2.4+7.*ph);p.z+=gust*sin(sa)*2.2;p.y+=gust*(sin(sa*.7)*1.1+1.2);vA=smoothstep(0.,.08,ph)*smoothstep(1.,.85,ph);}
    else{p+=vec3(sin(t*.5+rnd),sin(t*.8+rnd*3.)*.5,cos(t*.43+rnd*2.))*1.2;vA=pow(.5+.5*sin(t*2.3+rnd*7.),3.);}
    vR=rnd;vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=size*(300./-mv.z);gl_Position=projectionMatrix*mv;}`,
   fragmentShader:`uniform vec3 color;uniform float fall;varying float vA;varying float vR;void main(){vec2 c=gl_PointCoord-.5;float d;
    if(fall>0.){float a=vR*6.;c=mat2(cos(a),-sin(a),sin(a),cos(a))*c;d=length(c*vec2(1.,2.2));if(d>.5)discard;gl_FragColor=vec4(color,vA);}
    else{d=length(c);float a=smoothstep(.5,0.,d);gl_FragColor=vec4(color*a*vA,1.);}}`});
  const pts=new THREE.Points(g,mat);pts.frustumCulled=false;pts.renderOrder=3;scene.add(pts);return pts;}
particles(140,()=>[(rnd()*2-1)*32,0.4+rnd()*2.5,12-rnd()*130],new THREE.Color(1.6,2.4,0.7),0.32,true,0);
const petals=particles(420,()=>{const tp=treePos[(rnd()*treePos.length)|0];return[tp[0]+(rnd()-0.5)*5,tp[1]+1+rnd()*1.5,tp[2]+(rnd()-0.5)*5];},new THREE.Color(1.0,0.62,0.78),0.16,false,1);
const guide=new THREE.Group();scene.add(guide);
for(let i=0;i<16;i++){const leaf=new THREE.Mesh(new THREE.CircleGeometry(0.18,7),new THREE.MeshBasicMaterial({color:0xffe7b0,transparent:true,opacity:0.88,side:THREE.DoubleSide,depthWrite:false}));leaf.scale.set(1.45,0.7,1);leaf.userData.ph=i*0.7;guide.add(leaf);}

// ---------- characters ----------
const skinM=T(0xf0c8a0);
function rimify(m,col,pow=2.6){m.onBeforeCompile=s=>{s.uniforms.rimC={value:col};s.fragmentShader='uniform vec3 rimC;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nfloat rimF=pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.,1.),'+pow.toFixed(1)+');totalEmissiveRadiance+=rimC*rimF;');};m.customProgramCacheKey=()=>'rim'+pow;return m;}
const NRIM=new THREE.Color(0.2,0.32,0.75),GRIM=new THREE.Color(0.18,0.22,0.4);
function limb(r,len,mat){const piv=new THREE.Group();const m=new THREE.Mesh(new THREE.CapsuleGeometry(r,len,6,16),mat);m.position.y=-len/2-r*0.5;piv.add(m);return piv;}
function limb2(r1,l1,r2,l2,m1,m2){const root=new THREE.Group();const a=new THREE.Mesh(new THREE.CapsuleGeometry(r1,l1,6,16),m1);a.position.y=-l1/2;root.add(a);
  const j=new THREE.Group();j.position.y=-l1;root.add(j);const b=new THREE.Mesh(new THREE.CapsuleGeometry(r2,l2,6,16),m2||m1);b.position.y=-l2/2-r2*0.2;j.add(b);root.userData.j=j;root.userData.up=a;root.userData.lo=b;return root;}
const ninjaSys=createNinja({T,rimify,inkHull,RAMP,RAMP2,skinM});
const ninja=ninjaSys.group;scene.add(ninja);
const clothTex=clothMaps();
dressNinja(ninja,{rope:T(0xc9b48a),steel:T(0x8a9098),pouch:rimify(T(0x2a2430),NRIM),pouchDark:T(0x1a1620),wrap:rimify(T(0x5c6e92),NRIM),cloth:rimify(T(0x3d5278),NRIM)},inkHull);
ninja.traverse(o=>{if(o.isMesh&&o.material&&o.material.isMeshToonMaterial&&o.material.color&&o.material.color.getHex()!==0xf0c8a0){o.material.bumpMap=clothTex.weave;o.material.bumpScale=0.28;}});
const rope=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]),new THREE.LineBasicMaterial({color:0xddccaa}));rope.visible=false;scene.add(rope);
const hookRig=createGrappleRig(scene);
let nSpeed=0,nTurn=0;
function animateNinja(dt){ninjaSys.animate(dt,{P,yaw,pitch,turn:nTurn,t:performance.now()*0.001,stepFx,bow:{aim:bowAim,draw:bowDraw}});nSpeed=ninja.userData.speed;if(ninjaModelReady()){mountPlayerNinja(ninja);updatePlayerNinja(ninja,dt,{P,bow:{aim:bowAim,draw:bowDraw}});}}
loadNinjaModel().then(()=>{if(ninjaModelReady())mountPlayerNinja(ninja);});

// ---------- guards ----------
function sprite(txt,col){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.font='bold 54px Arial';x.textAlign='center';x.fillStyle=col;x.strokeStyle='#000';x.lineWidth=5;x.strokeText(txt,32,52);x.fillText(txt,32,52);
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false}));s.scale.set(1,1,1);s.position.y=2.75;s.visible=false;return s;}
const RANGE=15,FOV=Math.cos(THREE.MathUtils.degToRad(33));
const coneGeo=new THREE.ConeGeometry(RANGE*Math.tan(THREE.MathUtils.degToRad(33)),RANGE,24,1,true);coneGeo.translate(0,-RANGE/2,0);coneGeo.rotateX(-Math.PI/2);
const guardDefs=[
  {kind:'spear',wps:[[-1.5,-14],[1.5,-40]]},
  {kind:'archer',wps:[[2,-30],[-2,-62],[2,-62]]},
  {kind:'spear',wps:[[0,-55],[0,-90]]},
  {kind:'elite',wps:[[-10,-97],[10,-97],[10,-118],[-10,-118]]},
  {kind:'dog',wps:[[3.3,-18],[3.3,-42],[-3.3,-42],[-3.3,-18]]},
  {kind:'spear',wps:[[-13,-72],[-13,-88],[-6,-80]]},
  {kind:'archer',wps:[[-8,-48],[-8,-52]]},
  {kind:'archer',wps:[[8,-64],[8,-70]]},
  {kind:'spear',wps:[[-9,-50],[-9,-56]]},
  {kind:'elite',wps:[[6,-80],[6,-86]]},
  {kind:'dog',wps:[[-4,-60],[-4,-74]]},
  {kind:'archer',wps:[[-7,-84],[-7,-90]]}
];
const SILLY_SEE=['Must have been a very large cat.','Hmm? ...probably my imagination again.','Was that a shadow or a raccoon in pajamas?','I should not have eaten that third rice ball.'];
const SILLY_ALERT=['NINJA! Everyone act natural!','INTRUDER! Somebody grab my sandals!','A NINJA?! On a WEDNESDAY?!','HALT! Or... continue, but slower!'];
const SILLY_KO=['zzz... five more minutes, mom...','*bonk* ...I see tiny cranes...','"Tell my goldfish... I loved him."','*falls over like a polite tree*'];
const fanGeo=new THREE.CircleGeometry(RANGE,36,-Math.PI/2-THREE.MathUtils.degToRad(33),THREE.MathUtils.degToRad(66));fanGeo.rotateX(-Math.PI/2);
const fanMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{col:{value:new THREE.Color(1,.9,.5)},op:{value:.22},R:{value:RANGE},time:uTime},
 vertexShader:'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform vec3 col;uniform float op,R,time;varying vec2 vP;void main(){float r=length(vP)/R;float a=abs(atan(vP.x,vP.y));float edge=smoothstep(.5,.574,a);float rim=smoothstep(.93,.99,r);float sweep=smoothstep(.06,0.,abs(fract(r*1.-time*.35)-.5)-.44);float body=(1.-r*.8)*.5;gl_FragColor=vec4(col,op*(body+rim*1.2+edge*.9*(1.-r*.5)+sweep*.25)*smoothstep(0.,.08,r));}'});
const robeM=rimify(T(0x3a5d9a),GRIM),robeM2=rimify(T(0x24375e),GRIM),hatM=rimify(T(0xd9b56a),GRIM),pantsM=T(0x2a2a36);
const guards=guardDefs.map((def,i)=>{const wps=def.wps,kind=def.kind,spec=kindOf(kind);const g=new THREE.Group();const body=new THREE.Group();
  const legL=limb(0.11,0.44,pantsM),legR=limb(0.11,0.44,pantsM);legL.position.set(-0.15,0.62,0);legR.position.set(0.15,0.62,0);
  const robe=new THREE.Mesh(new THREE.CylinderGeometry(0.34,0.52,0.75,14),robeM);robe.position.y=0.78;
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(0.33,0.35,8,20),robeM2);torso.position.y=1.25;
  const sash=new THREE.Mesh(new THREE.TorusGeometry(0.34,0.05,6,16),T(0xe8d8b0));sash.rotation.x=Math.PI/2;sash.position.y=1.08;
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.25,18,14),skinM);head.position.y=1.72;
  const hat=new THREE.Mesh(new THREE.ConeGeometry(0.62,0.3,18),hatM);hat.position.y=1.95;
  const eyes=[];[-1,1].forEach(s=>{const e=new THREE.Mesh(new THREE.SphereGeometry(0.035,6,6),new THREE.MeshBasicMaterial({color:0x111111}));e.position.set(s*0.08,1.74,0.235);e.userData.noHull=true;eyes.push(e);});
  const armL=limb(0.09,0.4,robeM2),armR=limb(0.09,0.4,robeM2);armL.position.set(-0.4,1.45,0);armR.position.set(0.4,1.45,0);
  const spear=new THREE.Group();const shaft=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,2.6,6),T(0x5a3a1c));const tip=new THREE.Mesh(new THREE.ConeGeometry(0.07,0.32,6),T(0xdfe6ee));tip.position.y=1.45;
  spear.add(shaft,tip);spear.position.set(0,-0.5,0.12);armR.add(spear);armR.rotation.x=-0.25;
  const lamp=new THREE.Group();const lb=new THREE.Mesh(new THREE.SphereGeometry(0.15,10,8),new THREE.MeshBasicMaterial({color:new THREE.Color(3,1.6,0.6)}));lb.scale.y=1.3;lb.position.y=-0.25;lb.userData.noHull=true;
  const str=new THREE.Mesh(new THREE.CylinderGeometry(0.01,0.01,0.25),darkWood);str.position.y=-0.05;lamp.add(lb,str);lamp.position.set(0,-0.55,0.15);armL.add(lamp);armL.rotation.x=-0.6;
  body.add(legL,legR,robe,torso,sash,armL,armR);const headG=new THREE.Group();headG.position.y=1.6;body.add(headG);[head,hat,...eyes].forEach(o=>{o.position.y-=1.6;headG.add(o);});g.add(body);body.traverse(o=>{if(o.isMesh)o.castShadow=true;});inkHull(body);
  const cm=new THREE.MeshBasicMaterial({color:0xffee88,transparent:true,opacity:0.05,depthWrite:false,side:THREE.FrontSide,fog:false});cm.onBeforeCompile=s=>{s.vertexShader='varying float vD;varying float vT;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvD=-mvPosition.z;vT=position.z/'+RANGE.toFixed(1)+';');s.fragmentShader='varying float vD;varying float vT;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=smoothstep(2.5,8.,vD)*(1.-vT*vT)*1.6;');};const cone=new THREE.Mesh(coneGeo,cm);cone.position.y=1.5;cone.rotation.x=0.12;g.add(cone);
  const q=sprite('?','#ffdd33'),ex=sprite('!','#ff3322'),zz=sprite('z','#cfe2ff');zz.material.transparent=true;zz.scale.setScalar(0.6);g.add(q,ex,zz);const fan=new THREE.Mesh(fanGeo,fanMat.clone());fan.material.uniforms.time=uTime;fan.position.y=0.07;fan.renderOrder=2;g.add(fan);
  g.userData.dyn=1;const y=(wps[0][1]<-100)?1:0;g.position.set(wps[0][0],y,wps[0][1]);scene.add(g);
  if(kind==='dog'){body.visible=false;const dog=new THREE.Group();const fur=rimify(T(0x7a5538),GRIM),dark=T(0x2a1c16);const torso=new THREE.Mesh(new THREE.CapsuleGeometry(0.26,0.62,6,10),fur);torso.rotation.z=Math.PI/2;torso.position.y=0.48;const chest=new THREE.Mesh(new THREE.SphereGeometry(0.24,10,8),fur);chest.position.set(0,0.5,0.28);const head=new THREE.Mesh(new THREE.SphereGeometry(0.2,10,8),fur);head.position.set(0,0.62,0.5);const snout=new THREE.Mesh(new THREE.ConeGeometry(0.09,0.24,6),dark);snout.rotation.x=Math.PI/2;snout.position.set(0,0.56,0.7);const earL=new THREE.Mesh(new THREE.ConeGeometry(0.07,0.2,5),dark),earR=earL.clone();earL.position.set(-0.12,0.8,0.46);earR.position.set(0.12,0.8,0.46);const tail=new THREE.Mesh(new THREE.ConeGeometry(0.06,0.38,5),fur);tail.position.set(0,0.62,-0.48);tail.rotation.x=-0.9;const collar=new THREE.Mesh(new THREE.TorusGeometry(0.16,0.03,6,12),T(0xb3261e));collar.rotation.x=Math.PI/2;collar.position.set(0,0.58,0.38);dog.add(torso,chest,head,snout,earL,earR,tail,collar);for(const [x,z] of [[-0.14,0.26],[0.14,0.26],[-0.14,-0.22],[0.14,-0.22]]){const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.055,0.38,6),fur);leg.position.set(x,0.19,z);dog.add(leg);}dog.scale.setScalar(1.55);dog.traverse(o=>{if(o.isMesh)o.castShadow=true;});inkHull(dog);g.add(dog);g.userData.dog=dog;}
  if(kind==='archer'){spear.visible=false;}
  if(kind==='elite'||kind==='boss'){robe.material=rimify(T(kind==='boss'?0x4a2030:0x6a2430),GRIM);torso.material=rimify(T(0x3a1820),GRIM);hat.scale.set(kind==='boss'?1.28:1.15,kind==='boss'?1.5:1.35,kind==='boss'?1.28:1.15);hat.material=rimify(T(0x2a2428),GRIM);}
  if(kind==='archer'){robe.material=rimify(T(spec.color),GRIM);}
  const hp=guardHp(kind);
  return {g,body,cone,q,ex,zz,fan,headG,lamp,robe,torso,hat,spear,bow:null,wait:0,invT:0,baseDir:null,wps,wi:1,state:'patrol',susp:0,lost:0,ko:false,dir:0,lastSeen:new THREE.Vector3(),y,hitCd:0,id:i,kind,spec,search:null,shotCd:0,hp,maxHp:hp,wind:0,atkCd:0.4,stun:0,limbs:{legL,legR,armL,armR},ph:i,prev:new THREE.Vector3(wps[0][0],y,wps[0][1])};});
function ensureDog(g){if(g.g.userData.dog)return g.g.userData.dog;const dog=new THREE.Group();const fur=rimify(T(0x7a5538),GRIM),dark=T(0x2a1c16);const torso=new THREE.Mesh(new THREE.CapsuleGeometry(0.26,0.62,6,10),fur);torso.rotation.z=Math.PI/2;torso.position.y=0.48;const chest=new THREE.Mesh(new THREE.SphereGeometry(0.24,10,8),fur);chest.position.set(0,0.5,0.28);const head=new THREE.Mesh(new THREE.SphereGeometry(0.2,10,8),fur);head.position.set(0,0.62,0.5);const snout=new THREE.Mesh(new THREE.ConeGeometry(0.09,0.24,6),dark);snout.rotation.x=Math.PI/2;snout.position.set(0,0.56,0.7);const earL=new THREE.Mesh(new THREE.ConeGeometry(0.07,0.2,5),dark),earR=earL.clone();earL.position.set(-0.12,0.8,0.46);earR.position.set(0.12,0.8,0.46);const tail=new THREE.Mesh(new THREE.ConeGeometry(0.06,0.38,5),fur);tail.position.set(0,0.62,-0.48);tail.rotation.x=-0.9;const collar=new THREE.Mesh(new THREE.TorusGeometry(0.16,0.03,6,12),T(0xb3261e));collar.rotation.x=Math.PI/2;collar.position.set(0,0.58,0.38);dog.add(torso,chest,head,snout,earL,earR,tail,collar);for(const [x,z] of [[-0.14,0.26],[0.14,0.26],[-0.14,-0.22],[0.14,-0.22]]){const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.055,0.38,6),fur);leg.position.set(x,0.19,z);dog.add(leg);}dog.scale.setScalar(1.55);dog.traverse(o=>{if(o.isMesh)o.castShadow=true;});inkHull(dog);g.g.add(dog);g.g.userData.dog=dog;return dog;}
const guardMats={plate:rimify(T(0x3a342c),GRIM),dark:rimify(T(0x1c1a22),GRIM),skin:skinM,hair:T(0x1a1412),eye:new THREE.MeshBasicMaterial({color:0x111111}),lip:T(0x6a3030),white:new THREE.MeshBasicMaterial({color:0xe8e0d2}),glint:new THREE.MeshBasicMaterial({color:0xfff6e0}),wood:T(0x6a4424),sash:T(0xe8d8b0),gold:T(0xc9a24a),wrap:T(0xd8c8a0),collar:T(0xf0e6cc),robe:rimify(T(0x3a5d9a),GRIM),hakama:rimify(T(0x243044),GRIM),pleat:T(0x1a2434),elite:rimify(T(0x6a2430),GRIM),eliteDark:rimify(T(0x3a1820),GRIM),archer:rimify(T(0x3d5a3a),GRIM)};
function restyleGuard(g,kind){g.kind=kind;g.spec=kindOf(kind);g.maxHp=guardHp(kind);g.hp=g.maxHp;const dog=kind==='dog';g.body.visible=!dog;if(dog)ensureDog(g).visible=true;else if(g.g.userData.dog)g.g.userData.dog.visible=false;
  if(!dog){const col=kind==='boss'?0x4a2030:kind==='elite'?0x6a2430:kind==='archer'?g.spec.color:0x3a5d9a;g.robe.material=rimify(T(col),GRIM);g.torso.material=rimify(T(kind==='elite'||kind==='boss'?0x3a1820:0x24375e),GRIM);g.hat.scale.set(kind==='boss'?1.28:kind==='elite'?1.15:1,kind==='boss'?1.5:kind==='elite'?1.35:1,kind==='boss'?1.28:kind==='elite'?1.15:1);g.hat.material=rimify(T(kind==='elite'||kind==='boss'?0x2a2428:0xd9b56a),GRIM);g.spear.visible=kind!=='archer';
    if(kind==='archer'&&!g.bow){g.bow=new THREE.Mesh(new THREE.TorusGeometry(0.38,0.025,6,14,Math.PI),T(0x6a4424));g.bow.rotation.y=Math.PI/2;g.bow.position.set(0,-0.45,0.1);g.limbs.armL.add(g.bow);}
    if(g.bow)g.bow.visible=kind==='archer';
    dressGuard(g,kind,guardMats,inkHull);if(g.robe&&g.robe.material){g.robe.material.bumpMap=clothTex.weave;g.robe.material.bumpScale=0.35;}
    if(kind!=='dog'&&samuraiReady())mountSamurai(g,kind);else unmountSamurai(g);}}
loadSamurai().then(()=>{if(samuraiReady())guards.forEach(g=>{if(g.kind!=='dog')mountSamurai(g,g.kind);});});
guards.forEach(g=>restyleGuard(g,g.kind));
function animateGuards(dt){for(const g of guards){const v=g.prev.distanceTo(g.g.position)/Math.max(dt,1e-3);g.prev.copy(g.g.position);
  if(g.kind==='dog'&&g.g.userData.dog){const dog=g.g.userData.dog;if(g.ko){dog.rotation.z=Math.min((dog.rotation.z||0)+dt*6,Math.PI/2);dog.position.y=0.18;}else{dog.rotation.z=0;dog.position.y=Math.abs(Math.sin(performance.now()*0.012+g.id))*0.05*(v>0.3?1:0);}continue;}
  if(g.rig&&g.rig.root.visible){updateSamurai(g,dt,v);if(g.ko)continue;}
  if(g.ko)continue;
  const a=Math.min(1,v/2.5);g.ph+=dt*v*2.6;const s=Math.sin(g.ph);const L=g.limbs;
  const kb=1-Math.exp(-dt*10),t=performance.now()*0.001;g.sm=(g.sm||0)+(a-(g.sm||0))*kb;const b=g.sm;
  L.legL.rotation.x+=(s*0.6*b-L.legL.rotation.x)*kb;L.legR.rotation.x+=(-s*0.6*b-L.legR.rotation.x)*kb;
  L.armL.rotation.x+=(-0.6-s*0.25*b+Math.sin(t*1.3+g.id)*0.04-L.armL.rotation.x)*kb;
  L.armR.rotation.x+=((g.state==='alert'?-1.3:g.state==='suspicious'?-0.7:-0.25)+s*0.2*b-L.armR.rotation.x)*kb;
  g.body.rotation.y+=(0-g.body.rotation.y)*kb;g.headG.rotation.y+=(((g.wait>0||g.state==='suspicious')&&b<0.2?Math.sin(t*2.1+g.id)*0.5:0)-g.headG.rotation.y)*kb;g.body.rotation.x+=((g.state==='alert'&&b>0.5?0.16:0)-g.body.rotation.x)*kb;L.armL.rotation.z=Math.sin(g.ph)*0.12*b;g.lamp.rotation.x=Math.sin(t*2+g.id)*0.12+Math.sin(g.ph)*0.25*b;
  if(b>0.3&&Math.floor(g.ph/Math.PI)!==g.lastStep){g.lastStep=Math.floor(g.ph/Math.PI);if(g.g.position.distanceTo(P.pos)<25)stepFx(g.g.position.x,g.g.position.y,g.g.position.z,2);}}}

// ---------- moonlight shafts ----------
const shaftMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,side:THREE.DoubleSide,uniforms:{time:uTime,amt:{value:1}},
 vertexShader:`varying vec2 vUv;varying float vF;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vF=smoothstep(4.,22.,-mv.z);gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`uniform float time,amt;varying vec2 vUv;varying float vF;void main(){float e=smoothstep(0.,.35,vUv.x)*smoothstep(1.,.65,vUv.x);
  float a=e*smoothstep(0.,.25,vUv.y)*smoothstep(1.,.55,vUv.y)*(.65+.35*sin(time*.35+vUv.x*7.+vUv.y*3.));gl_FragColor=vec4(vec3(.52,.68,1.)*a*.54*vF*amt,1.);}`});
// ---------- drifting mist layers ----------
const mistMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,uniforms:{time:uTime,fogC:{value:new THREE.Color(0.05,0.078,0.15)},amt:{value:1}},
 vertexShader:`varying vec3 vWP;varying float vF;void main(){vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;vec4 mv=viewMatrix*w;vF=smoothstep(3.,16.,-mv.z);gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`uniform float time,amt;uniform vec3 fogC;varying vec3 vWP;varying float vF;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
 void main(){vec2 p=vWP.xz*.045+vec2(time*.012,time*.004)+vWP.y;float m=n(p)*.6+n(p*2.3-time*.01)*.4;float a=smoothstep(.45,.8,m);
  vec2 e=abs(vWP.xz-vec2(0.,-53.))/vec2(36.,75.);float edge=1.-smoothstep(.6,1.,max(e.x,e.y));gl_FragColor=vec4(fogC,a*.98*vF*amt*edge);}`});
const mistLayers=[], shaftCards=[];
{for(let i=0;i<3;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(90,160),mistMat);m.rotation.x=-Math.PI/2;m.position.set(0,0.28+i*0.62,-52);m.renderOrder=4;m.userData.dyn=1;scene.add(m);mistLayers.push(m);}
 for(let i=0;i<8;i++){const card=new THREE.Mesh(new THREE.PlaneGeometry(2.7+(i%3)*0.85,17.2),shaftMat);card.position.set((i%2?2.15:-1.9)+Math.sin(i*1.7)*0.7,7.6,-16-i*11);
  card.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),MOONDIR);card.rotateY(i*0.28);card.renderOrder=3;card.userData.dyn=1;card.frustumCulled=false;scene.add(card);shaftCards.push(card);}}
// ---------- footstep dust / leaves / splashes (pooled) ----------
const DN=220,dPos=new Float32Array(DN*3),dVel=new Float32Array(DN*3),dLife=new Float32Array(DN),dCol=new Float32Array(DN*3);let dI=0;
const dGeo=new THREE.BufferGeometry();dGeo.setAttribute('position',new THREE.BufferAttribute(dPos,3));dGeo.setAttribute('life',new THREE.BufferAttribute(dLife,1));dGeo.setAttribute('col',new THREE.BufferAttribute(dCol,3));
const dust=new THREE.Points(dGeo,new THREE.ShaderMaterial({transparent:true,depthWrite:false,
 vertexShader:`attribute float life;attribute vec3 col;varying float vL;varying vec3 vC;void main(){vL=life;vC=col;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=(life>0.?(1.6-life)*7.*(300./-mv.z)*.06:0.);gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`varying float vL;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);if(d>.5||vL<=0.)discard;gl_FragColor=vec4(vC,smoothstep(.5,.2,d)*min(vL,1.)*.75);}`}));
dust.frustumCulled=false;dust.renderOrder=6;scene.add(dust);
function emit(x,y,z,n,col,spd,up){for(let i=0;i<n;i++){const k=dI++%DN;dPos.set([x+(Math.random()-.5)*.3,y+.05,z+(Math.random()-.5)*.3],k*3);
  dVel.set([(Math.random()-.5)*spd,up*(0.5+Math.random()),(Math.random()-.5)*spd],k*3);dLife[k]=1;dCol.set([col.r,col.g,col.b],k*3);}}
function updateDust(dt){for(let k=0;k<DN;k++){if(dLife[k]<=0)continue;dLife[k]-=dt*1.6;dVel[k*3+1]-=dt*2.2;for(let j=0;j<3;j++)dPos[k*3+j]+=dVel[k*3+j]*dt;}
  dGeo.attributes.position.needsUpdate=dGeo.attributes.life.needsUpdate=dGeo.attributes.col.needsUpdate=true;}
const DUSTC=new THREE.Color(0.55,0.55,0.65),LEAFC=new THREE.Color(0.3,0.6,0.35),SPLASHC=new THREE.Color(0.8,0.9,1.3),PETALC=new THREE.Color(1,0.65,0.8);
function stepFx(x,y,z,n=4){if(y>0.3){emit(x,y,z,n,DUSTC,0.8,0.4);return;}if(inPond(x,z))emit(x,0.1,z,n*2,SPLASHC,1.6,1.8);else if(Math.abs(x)>4.3)emit(x,y,z,n,Math.random()<0.3?PETALC:LEAFC,1,0.9);else emit(x,y,z,n,DUSTC,0.9,0.35);}

// ---------- village props: lantern garlands, sake barrels, stepping stones ----------
{const ropeM=T(0x2a1d18),gl=new THREE.MeshBasicMaterial({color:new THREE.Color(2.0,0.75,0.3)}),gl2=new THREE.MeshBasicMaterial({color:new THREE.Color(1.8,1.4,0.8)});
 [-16.5,-38.5,-60.5,-82.5].forEach((z,k)=>{const pts=[];for(let i=0;i<=16;i++){const u=i/16;pts.push(new THREE.Vector3(-4.4+8.8*u,4.55-Math.sin(Math.PI*u)*0.9,z+Math.sin(u*3+k)*0.25));}
  const curve=new THREE.CatmullRomCurve3(pts);scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve,32,0.02,4),ropeM));
  for(let i=1;i<8;i++){const p=curve.getPointAt(i/8);const b=new THREE.Mesh(new THREE.SphereGeometry(0.16,10,8),(i+k)%3?gl:gl2);b.scale.y=1.25;b.position.copy(p);b.position.y-=0.24;scene.add(b);
   const cap=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.08,0.05,8),darkWood);cap.position.copy(b.position);cap.position.y+=0.21;scene.add(cap);}});
 const barM=T(0x7a4a2a),bandM=T(0x2b2220),lidM=T(0x5c3a22),strawM=T(0xc9b27a);
 function barrel(x,z,y0=0,s=1){const b=new THREE.Mesh(new THREE.CylinderGeometry(0.42*s,0.38*s,0.95*s,14),barM);b.position.set(x,y0+0.475*s,z);b.castShadow=b.receiveShadow=true;scene.add(b);solids.push(b);
  [0.18,0.77].forEach(h=>{const r=new THREE.Mesh(new THREE.TorusGeometry(0.42*s,0.028,4,18),bandM);r.rotation.x=Math.PI/2;r.position.set(x,y0+h*s,z);scene.add(r);});
  const lid=new THREE.Mesh(new THREE.CylinderGeometry(0.36*s,0.36*s,0.04,14),lidM);lid.position.set(x,y0+0.96*s,z);scene.add(lid);
  colliders.push({minX:x-0.4*s,maxX:x+0.4*s,minZ:z-0.4*s,maxZ:z+0.4*s,top:y0+0.95*s,bot:y0});}
 barrel(-3.3,-29.4);barrel(-3.3,-30.3);barrel(3.3,-45);barrel(3.3,-45.9);barrel(3.3,-45.45,0.97,0.85);barrel(-3.3,-60.4);barrel(3.3,-64);barrel(3.25,-64.9,0,0.9);
 [[-8,-99.2],[-7.1,-99.2],[-7.55,-99.2,0.9]].forEach(([x,z,y])=>{const c=new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.45,0.85,12),strawM);c.rotation.z=Math.PI/2;c.position.set(x,(y||0)+0.45,z);c.castShadow=true;scene.add(c);});
 colliders.push({minX:-8.5,maxX:-6.6,minZ:-99.7,maxZ:-98.7,top:1.4,bot:0});
 for(let i=0;i<6;i++){const t=i/5;const s=new THREE.Mesh(new THREE.CylinderGeometry(0.45,0.52,0.12,9),stoneM);s.position.set(-11.8-t*4.4,0.05,-104.5-Math.sin(t*3)*0.8);s.rotation.y=i;s.receiveShadow=true;scene.add(s);}
 // bamboo fences and stacked firewood along the street
 const fenceM=T(0x6a5330);
 for(let z=-18;z>-90;z-=24){for(const side of[-1,1]){if(rnd()<0.35)continue;const x=side*4.55;for(let k=0;k<5;k++){const p=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.04,1.15,5),fenceM);p.position.set(x,0.55,z+k*0.38);p.castShadow=true;scene.add(p);}
   const rail=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.06,1.9),fenceM);rail.position.set(x,0.85,z+0.76);scene.add(rail);}}
 const logM=T(0x5a3a22);[[-3.4,-52],[3.4,-76]].forEach(([x,z])=>{for(let i=0;i<4;i++){const lg=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.13,1.1,7),logM);lg.rotation.z=Math.PI/2;lg.position.set(x,0.14+(i>1?0.24:0),z+(i%2)*0.28);lg.castShadow=true;scene.add(lg);}});
}
// ---------- static geometry merge (draw-call reduction) ----------
function mergeStatic(){scene.updateMatrixWorld(true);const skip=new Set();[...lanterns,scroll,exitRing,ground,street].forEach(o=>o.traverse(c=>skip.add(c)));
 const groups=new Map(),remove=[];
 scene.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||skip.has(o))return;const m=o.material;if(Array.isArray(m)||m.isShaderMaterial||m.transparent)return;
  for(let p=o;p;p=p.parent)if(p.userData.dyn)return;
  const key=m.uuid+(o.castShadow?'s':'')+(o.receiveShadow?'r':'');if(!groups.has(key))groups.set(key,{m,cast:o.castShadow,rec:o.receiveShadow,geos:[]});
  let g=o.geometry.clone();if(g.index)g=g.toNonIndexed();g.applyMatrix4(o.matrixWorld);
  for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);
  if(!g.attributes.normal)g.computeVertexNormals();if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
  g.morphAttributes={};g.clearGroups();groups.get(key).geos.push(g);remove.push(o);});
 remove.forEach(o=>o.parent&&o.parent.remove(o));let n=0;
 for(const {m,cast,rec,geos} of groups.values()){const mg=mergeGeometries(geos,false);if(!mg)continue;const mesh=new THREE.Mesh(mg,m);mesh.castShadow=cast;mesh.receiveShadow=rec;mesh.matrixAutoUpdate=false;scene.add(mesh);n++;}
 return [remove.length,n];}
const MERGE_STATS=mergeStatic();
const progress=loadProgress();
let missionIx=0, mission=MISSIONS[0], storyStep=0, loadPick=clampLoadout(progress.loadout||defaultLoadout());
let toolIx=0, ammo=ammoFor(loadPick), filmOn=!!progress.film;
const drops=[], smokes=[], blades=[];
let bowAim=0, bowDraw=0, bowHeld=0, bowAmmo=8, arrowIx=0, aiming=false, drawing=false, mouseAim=false, mouseDraw=false;
const arrows=[], ropeHooks=[];
const bowMesh=(()=>{const g=new THREE.Group();const limb=new THREE.Mesh(new THREE.TorusGeometry(0.42,0.018,6,16,Math.PI),T(0x6a4424));limb.rotation.y=Math.PI/2;g.add(limb);g.visible=false;scene.add(g);return g;})();
const rainN=2200, rainPos=new Float32Array(rainN*3);
for(let i=0;i<rainN;i++){rainPos[i*3]=(Math.random()-0.5)*46;rainPos[i*3+1]=Math.random()*16;rainPos[i*3+2]=(Math.random()-0.5)*46;}
const rainCv=document.createElement('canvas');rainCv.width=8;rainCv.height=32;{const x=rainCv.getContext('2d'),gr=x.createLinearGradient(0,0,0,32);gr.addColorStop(0,'rgba(230,240,255,0)');gr.addColorStop(0.35,'rgba(230,240,255,0.95)');gr.addColorStop(1,'rgba(230,240,255,0)');x.fillStyle=gr;x.fillRect(3,0,2,32);}
const rain=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(rainPos,3)),new THREE.PointsMaterial({map:new THREE.CanvasTexture(rainCv),color:0xe7f0ff,size:1.15,transparent:true,opacity:0.95,depthWrite:false}));
rain.visible=false;rain.frustumCulled=false;scene.add(rain);
const dress={castle:new THREE.Group(),temple:new THREE.Group(),harbor:new THREE.Group()};
{const stone=T(0x8a8680),bamboo=T(0x2f4a2c),leaf=T(0x3d5c34),plank=T(0x6a4a32),banner=T(0x8a1f18),crate=T(0x7a5530),lanternM=new THREE.MeshBasicMaterial({color:new THREE.Color(2.2,1.4,0.55)}),hutM=T(0x5a3d2a),roofM=T(0x2a2420);
 const wall=(x,z,w,d,h)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),stone);m.position.set(x,h/2,z);m.castShadow=true;m.receiveShadow=true;dress.castle.add(m);colliders.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,top:h,wallH:h,bot:0,mission:'castle'});};
 [[-16,-100,2,18,5],[16,-100,2,18,5],[-8,-122,14,2,5],[8,-122,14,2,5]].forEach(a=>wall(...a));
 for(let z=-18;z>=-112;z-=12){wall(-18.5,z,1.4,8,4.2);wall(18.5,z,1.4,8,4.2);[-1,1].forEach(s=>{const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,3.4,6),T(0x2b1d18));pole.position.set(s*6.4,1.7,z);dress.castle.add(pole);const cloth=new THREE.Mesh(new THREE.BoxGeometry(0.08,1.5,0.7),banner);cloth.position.set(s*6.4,2.3,z+0.2);dress.castle.add(cloth);});}
 const gateL=new THREE.Mesh(new THREE.BoxGeometry(1.2,4.6,1.2),stone),gateR=gateL.clone(),lintel=new THREE.Mesh(new THREE.BoxGeometry(8.2,0.7,1.3),stone);gateL.position.set(-3.6,2.3,-8);gateR.position.set(3.6,2.3,-8);lintel.position.set(0,4.5,-8);dress.castle.add(gateL,gateR,lintel);
 for(let i=0;i<88;i++){const row=i%3,x=(i%2?1:-1)*(6.35+row*0.72+(i%4)*0.18), z=4-i*1.22;const H=7.6+(i%5)*0.42;const b=new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.085,H,6),bamboo);b.position.set(x,H/2,z);dress.temple.add(b);const crown=new THREE.Mesh(new THREE.SphereGeometry(0.55,6,4),leaf);crown.position.set(x+(i%2?0.18:-0.18),H-0.28,z);crown.scale.set(1.35,0.38,1.35);dress.temple.add(crown);}
 for(let z=-14;z>=-100;z-=16){[-1,1].forEach(s=>{const post=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.1,1.3,6),stone);post.position.set(s*5.1,0.65,z);dress.temple.add(post);const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.16,8,6),lanternM);lamp.position.set(s*5.1,1.4,z);dress.temple.add(lamp);});}
 {const torii=T(0x8a1f18);[-1,1].forEach(s=>{const post=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.2,4.4,8),torii);post.position.set(s*2.5,2.2,1.2);dress.temple.add(post);});const lint=new THREE.Mesh(new THREE.BoxGeometry(6.4,0.28,0.42),torii);lint.position.set(0,4.35,1.2);dress.temple.add(lint);const cap=new THREE.Mesh(new THREE.BoxGeometry(7.1,0.16,0.55),T(0x2a1d18));cap.position.set(0,4.62,1.2);dress.temple.add(cap);}
 {const hall=new THREE.Mesh(new THREE.BoxGeometry(5.6,3.1,5.2),T(0x6a3a28));hall.position.set(10.4,1.55,-78.4);hall.castShadow=hall.receiveShadow=true;dress.temple.add(hall);const hallRoof=new THREE.Mesh(new THREE.BoxGeometry(6.6,0.32,6.1),T(0x2a2420));hallRoof.position.set(10.4,3.25,-78.4);dress.temple.add(hallRoof);colliders.push({minX:7.6,maxX:13.2,minZ:-81.0,maxZ:-75.8,top:3.3,wallH:3.3,bot:0,mission:'temple'});}
 const pier=new THREE.Mesh(new THREE.BoxGeometry(11.2,0.28,22),plank);pier.position.set(14.8,0.18,-62);pier.receiveShadow=true;dress.harbor.add(pier);
 const water=new THREE.Mesh(new THREE.PlaneGeometry(24,70),new THREE.MeshBasicMaterial({color:0x16344c,transparent:true,opacity:0.78}));water.rotation.x=-Math.PI/2;water.position.set(22.4,0.05,-58);dress.harbor.add(water);
 const canal=new THREE.Mesh(new THREE.PlaneGeometry(4.4,120),new THREE.MeshBasicMaterial({color:0x1c4664,transparent:true,opacity:0.88}));canal.rotation.x=-Math.PI/2;canal.position.set(-7.4,0.05,-48);dress.harbor.add(canal);
 const quay=new THREE.Mesh(new THREE.BoxGeometry(1.1,0.22,120),plank);quay.position.set(-5.1,0.12,-48);dress.harbor.add(quay);
 for(let i=0;i<10;i++){const x=7.2+(i%2)*1.1,z=-18-i*7;const c=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.7,0.9),crate);c.position.set(x,0.4,z);c.rotation.y=i*0.4;dress.harbor.add(c);colliders.push({minX:x-0.55,maxX:x+0.55,minZ:z-0.55,maxZ:z+0.55,top:0.75,wallH:0.75,bot:0,mission:'harbor'});}
 const mast=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.16,7,6),T(0x3a2a20));mast.position.set(19.2,3.5,-70);dress.harbor.add(mast);
 const boatM=T(0x3d2a20),sailM=T(0xd8c8a4);
 [[21.6,-54],[23.4,-66]].forEach(([bx,bz],i)=>{const hull=new THREE.Mesh(new THREE.BoxGeometry(2.4,0.55,5.2),boatM);hull.position.set(bx,0.22,bz);hull.rotation.y=0.12*i;dress.harbor.add(hull);const mastB=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.08,3.6,6),boatM);mastB.position.set(bx,2.1,bz);dress.harbor.add(mastB);const sail=new THREE.Mesh(new THREE.BoxGeometry(0.06,2.2,1.6),sailM);sail.position.set(bx+0.2,2.3,bz);dress.harbor.add(sail);});
 for(let z=-8;z>=-96;z-=14){const post=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.09,1.6,6),T(0x2b1d18));post.position.set(-4.6,0.8,z);dress.harbor.add(post);const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.14,8,6),lanternM);lamp.position.set(-4.6,1.7,z);dress.harbor.add(lamp);}
 const hut=new THREE.Mesh(new THREE.BoxGeometry(3.4,2.5,3.6),hutM);hut.position.set(17.6,1.45,-64.6);hut.castShadow=hut.receiveShadow=true;dress.harbor.add(hut);
 const hutRoof=new THREE.Mesh(new THREE.BoxGeometry(4.1,0.28,4.3),roofM);hutRoof.position.set(17.6,2.82,-64.6);hutRoof.castShadow=true;dress.harbor.add(hutRoof);
 const hutLamp=new THREE.Mesh(new THREE.SphereGeometry(0.16,8,6),lanternM);hutLamp.position.set(15.7,2.15,-62.6);dress.harbor.add(hutLamp);
 colliders.push({minX:9.2,maxX:20.4,minZ:-73,maxZ:-51,top:0.28,wallH:0.28,bot:0,mission:'harbor',deck:1});
 colliders.push({minX:15.9,maxX:19.3,minZ:-66.4,maxZ:-62.8,top:2.7,wallH:2.7,bot:0.28,mission:'harbor'});}
Object.values(dress).forEach(g=>{g.visible=false;g.userData.dyn=1;scene.add(g);});
const edo=new THREE.Group();edo.userData.dyn=1;scene.add(edo);
function hangSign(x,y,z,rotY,text,parent=edo){const tex=jpTex(96,220,(c,w,h)=>paintVert(c,w,h,text,'#1b1712','#f3e6c8'));const m=new THREE.Mesh(new THREE.PlaneGeometry(0.72,1.7),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));m.position.set(x,y,z);m.rotation.y=rotY;m.userData.dyn=1;parent.add(m);const cord=new THREE.Mesh(new THREE.CylinderGeometry(0.015,0.015,0.35,5),darkWood);cord.position.set(x,y+1.0,z);parent.add(cord);}
function koshi(x,y,z,rotY,w=1.6){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=rotY;const bar=T(0x3a2418);for(let i=0;i<7;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(0.035,1.15,0.035),bar);b.position.set(-w/2+i*(w/6),0,0);g.add(b);}const rail=new THREE.Mesh(new THREE.BoxGeometry(w,0.04,0.04),bar);rail.position.y=0.52;g.add(rail);const rail2=rail.clone();rail2.position.y=-0.52;g.add(rail2);edo.add(g);}
function tatami(x,z,rot=0){const t=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.04,1.8),T(0xcbb57a,{map:ENV.tatami}));t.position.set(x,0.4,z);t.rotation.y=rot;t.receiveShadow=true;edo.add(t);const edge=new THREE.Mesh(new THREE.BoxGeometry(0.94,0.02,0.06),T(0x2f4a32));edge.position.set(x,0.43,z-0.87);edge.rotation.y=rot;edo.add(edge);}
[[-5.15,-12,'茶屋',Math.PI/2],[5.15,-24,'酒屋',-Math.PI/2],[-5.15,-36,'旅籠',Math.PI/2],[5.15,-48,'米屋',-Math.PI/2],[-5.15,-60,'薬屋',Math.PI/2],[5.15,-72,'呉服',-Math.PI/2]].forEach(([x,z,tx,r])=>{hangSign(x,2.55,z,r,tx);koshi(x+(x<0?0.08:-0.08),1.35,z+1.3,r);tatami(x+(x<0?0.55:-0.55),z);});
{const stone=T(0x7d7a74),plaster=T(0xd9cbb0),tile=roofMats[0];const keep=new THREE.Group();keep.position.set(-12.4,0,-112.2);
 const base=new THREE.Mesh(new THREE.BoxGeometry(7.4,2.6,7.4),stone);base.position.y=1.3;base.castShadow=base.receiveShadow=true;keep.add(base);
 for(let i=0;i<15;i++){const s=new THREE.Mesh(new THREE.BoxGeometry(1.05,0.52,0.62),T(i%2?0x6e6a64:0x8a8680));s.position.set(-2.6+(i%5)*1.3,0.32+Math.floor(i/5)*0.52,3.85);s.rotation.y=(i%3)*0.04;keep.add(s);}
 [[5.4,3.2,2.8],[4.3,2.7,5.9],[3.2,2.3,8.5]].forEach(([s,h,y])=>{const wall=new THREE.Mesh(new THREE.BoxGeometry(s,h,s),plaster);wall.position.y=y;wall.castShadow=true;keep.add(wall);const roof=new THREE.Mesh(new THREE.ConeGeometry(s*0.95,1.2,4),tile);roof.rotation.y=Math.PI/4;roof.position.y=y+h*0.5+0.38;roof.castShadow=true;keep.add(roof);});
 const plaque=new THREE.Mesh(new THREE.PlaneGeometry(1.1,0.42),new THREE.MeshBasicMaterial({map:jpTex(128,48,(c,w,h)=>{c.fillStyle='#1b1712';c.fillRect(0,0,w,h);c.fillStyle='#f3e6c8';c.font='800 28px '+JP_FONT;c.textAlign='center';c.textBaseline='middle';c.fillText('天守',w/2,h/2);})}));plaque.position.set(0,3.5,2.75);keep.add(plaque);
 keep.userData.dyn=1;dress.castle.add(keep);colliders.push({minX:-16.2,maxX:-8.6,minZ:-116,maxZ:-108.4,top:11.2,wallH:11.2,bot:0,mission:'castle'});}
{const hallRoof=new THREE.Mesh(new THREE.ConeGeometry(4.4,1.3,4),roofMats[1]);hallRoof.rotation.y=Math.PI/4;hallRoof.position.set(10.4,3.85,-78.4);hallRoof.castShadow=true;dress.temple.add(hallRoof);
 const shoji=new THREE.Mesh(new THREE.PlaneGeometry(2.2,1.6),shojiMat);shoji.position.set(7.55,1.7,-78.4);shoji.rotation.y=-Math.PI/2;dress.temple.add(shoji);
 hangSign(6.3,2.7,-74.2,Math.PI/2,'寺',dress.temple);
 const kasagi=new THREE.Mesh(new THREE.BoxGeometry(7.4,0.18,0.5),T(0x8a1f18));kasagi.position.set(0,4.78,1.2);dress.temple.add(kasagi);}
{const hutRoof=new THREE.Mesh(new THREE.ConeGeometry(2.8,0.9,4),roofMats[2]);hutRoof.rotation.y=Math.PI/4;hutRoof.position.set(17.6,3.15,-64.6);dress.harbor.add(hutRoof);
 hangSign(15.5,2.35,-62.2,Math.PI/2,'魚屋',dress.harbor);hangSign(-4.4,2.4,-40,Math.PI/2,'問屋',dress.harbor);
 const shoji=new THREE.Mesh(new THREE.PlaneGeometry(1.3,1.1),shojiDim);shoji.position.set(15.88,1.55,-64.6);shoji.rotation.y=-Math.PI/2;dress.harbor.add(shoji);}
{[-1,1].forEach(s=>{const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,4.6,6),darkWood);pole.position.set(s*7.1,2.3,-22);dress.castle.add(pole);const f=new THREE.Mesh(new THREE.PlaneGeometry(0.7,2.5,8,12).translate(0.35,0,0),clothMat(banTex[1],false));f.position.set(s*7.1,2.85,-22);f.rotation.y=s>0?-Math.PI/2:Math.PI/2;f.userData.dyn=1;dress.castle.add(f);});
 hangSign(0,3.55,-8.7,0,'城門',dress.castle);}
document.fonts?.ready?.then(()=>signRedraw.forEach(fn=>fn()));
cullPierGrass();
const harborSolids=[],templeSolids=[],castleSolids=[];
dress.harbor.traverse(o=>{if(o.isMesh)harborSolids.push(o);});
dress.temple.traverse(o=>{if(o.isMesh)templeSolids.push(o);});
dress.castle.traverse(o=>{if(o.isMesh)castleSolids.push(o);});
function missionSolids(){return mission.id==='harbor'?solids.concat(harborSolids):mission.id==='temple'?solids.concat(templeSolids):mission.id==='castle'?solids.concat(castleSolids):solids;}
function onHarborPier(x,z){return mission.id==='harbor'&&x>9.2&&x<20.4&&z<-50&&z>-74;}
function cullPierGrass(){const m=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),s=new THREE.Vector3();for(let i=0;i<grass.userData.max;i++){grass.getMatrixAt(i,m);m.decompose(p,q,s);if(p.x>8.55&&p.x<21.1&&p.z<-47.4&&p.z>-76.2){s.set(0,0,0);m.compose(p,q,s);grass.setMatrixAt(i,m);}}grass.instanceMatrix.needsUpdate=true;}
function inHarborWater(x,z){return mission.id==='harbor'&&!onHarborPier(x,z)&&((x>-9.6&&x<-5.2&&z<8&&z>-108)||(x>9.1&&z<-42&&z>-92));}
function inCoverGrass(x,z){return (inGrass(x,z)||inPampas(x,z))&&!(x>9.0&&x<20.6&&z<-49&&z>-75);}
// ---------- twinkling stars (cheap points, hidden behind baked clouds) ----------
const stars=(()=>{const g=new THREE.BufferGeometry(),p=[],r=[];for(let i=0;i<1100;i++){const a=rnd()*6.283,y=0.06+Math.pow(rnd(),0.8)*0.94,h=Math.sqrt(1-y*y);p.push(Math.cos(a)*h*420,y*420,Math.sin(a)*h*420);r.push(rnd());}
 g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('rnd',new THREE.Float32BufferAttribute(r,1));
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,uniforms:{time:uTime,sky:{value:skyRT.texture},moonDir:{value:MOONDIR}},
  vertexShader:`uniform float time;uniform samplerCube sky;uniform vec3 moonDir;attribute float rnd;varying float vA;void main(){vec3 d=normalize(position);
   float L=dot(textureLod(sky,d,0.).rgb,vec3(.3,.5,.2));float vis=1.-smoothstep(.09,.16,L);vis*=1.-smoothstep(.93,.99,dot(d,moonDir));
   vA=vis*(.55+.45*sin(time*(1.5+rnd*3.)+rnd*60.))*(.4+.6*rnd);vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=1.5+rnd*2.2;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vec3(1.,.95,.85)*vA*smoothstep(.5,.0,d)*1.8,1.);}`});
 const s=new THREE.Points(g,m);s.frustumCulled=false;s.renderOrder=-5;scene.add(s);return s;})();
// ---------- distant temple lights on the hills ----------
{const g=new THREE.BufferGeometry(),p=[],r=[];
 [[-170,22,-260],[150,16,-230],[-40,34,-330],[220,26,-120],[-230,20,-90]].forEach(([x,y,z],k)=>{for(let t=0;t<4;t++)for(let i=0;i<4+(3-t);i++){p.push(x+(i-(3-t)/2)*2.2+(rnd()-0.5),y+t*3.2,z+(rnd()-0.5)*2);r.push(rnd());}
   for(let i=0;i<14;i++){p.push(x+18+i*2.4+Math.sin(i)*3,y-14+i*1.0,z+12-i*1.5);r.push(rnd());}});
 g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('rnd',new THREE.Float32BufferAttribute(r,1));
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false,uniforms:{time:uTime},
  vertexShader:`uniform float time;attribute float rnd;varying float vA;void main(){vA=.65+.35*sin(time*(2.+rnd*5.)+rnd*40.)*sin(time*1.3+rnd*9.);vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=2.+rnd*2.;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vec3(2.4,1.2,.45)*vA*smoothstep(.5,0.,d),1.);}`});
 const pts=new THREE.Points(g,m);pts.frustumCulled=false;scene.add(pts);}
// ---------- swaying bamboo groves (instanced) ----------
const bambooT={value:0};
function swayMat(col,leaf){const m=T(col,leaf?{side:THREE.DoubleSide}:{});m.onBeforeCompile=s=>{s.uniforms.time=uTime;s.vertexShader='uniform float time;varying float vY;\n'+s.vertexShader.replace('#include <begin_vertex>',
  leaf?`vec3 transformed=position;vec3 ip=instanceMatrix[3].xyz;float h=clamp(ip.y/7.,0.,1.);transformed.x+=(sin(time*1.3+ip.x*.5+ip.z*.3)*.35*h*h+sin(time*7.+ip.z*9.)*.03)/max(.3,length(instanceMatrix[0].xyz));vY=0.;`
      :`vec3 transformed=position;vec3 ip=instanceMatrix[3].xyz;transformed.x+=sin(time*1.3+ip.x*.5+ip.z*.3)*.35*position.y*position.y/max(.05,length(instanceMatrix[0].xyz));vY=position.y;`);
  if(!leaf)s.fragmentShader='varying float vY;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=.78+.22*smoothstep(.0,.03,abs(fract(vY*9.)-.04));');};m.customProgramCacheKey=()=>leaf?'leaf':'stalk';return m;}
{const stalks=[],leaves=[];const groves=[[-22,8,9,5,40],[25,-106,6,11,46]];
 groves.forEach(([cx,cz,rx,rz,n])=>{for(let i=0;i<n;i++){const x=cx+(rnd()*2-1)*rx,z=cz+(rnd()*2-1)*rz;if(colliders.some(c=>x>c.minX-0.5&&x<c.maxX+0.5&&z>c.minZ-0.5&&z<c.maxZ+0.5))continue;
  const H=5+rnd()*3.5;stalks.push([x,z,H]);for(let k=0;k<12;k++){const y=H*(0.55+rnd()*0.45);leaves.push([x+(rnd()-0.5)*0.4,y,z+(rnd()-0.5)*0.4,rnd()*6.28,(rnd()-0.5)*1.2]);}}});
 const sm=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06,0.085,1,6,6).translate(0,0.5,0),swayMat(0x7fae5a,false),stalks.length);
 const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler();stalks.forEach(([x,z,H],i)=>{e.set((rnd()-0.5)*0.08,0,(rnd()-0.5)*0.08);q.setFromEuler(e);m4.compose(new THREE.Vector3(x,0,z),q,new THREE.Vector3(1,H,1));sm.setMatrixAt(i,m4);});
 sm.castShadow=sm.receiveShadow=true;scene.add(sm);
 const lg=new THREE.PlaneGeometry(0.75,0.13).translate(0.37,0,0);const lm=new THREE.InstancedMesh(lg,swayMat(0x5f9a4c,true),leaves.length);
 leaves.forEach(([x,y,z,ry,rz],i)=>{e.set(0.2,ry,rz-0.4);q.setFromEuler(e);m4.compose(new THREE.Vector3(x,y,z),q,new THREE.Vector3(1,1,1));lm.setMatrixAt(i,m4);});lm.castShadow=true;scene.add(lm);}
// ---------- crows that take off when you run near ----------
const crows=[];{const bm=T(0x16161e),beakM=T(0xc9a24a);const roofs=colliders.filter(c=>c.h&&Math.abs((c.minX+c.maxX)/2)<20);
 for(let i=0;i<6&&roofs.length;i++){const c=roofs[(rnd()*roofs.length)|0];const g=new THREE.Group();const body=new THREE.Mesh(new THREE.SphereGeometry(0.16,10,8),bm);body.scale.set(0.8,0.75,1.5);body.position.y=0.18;
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.1,8,6),bm);head.position.set(0,0.3,0.2);const beak=new THREE.Mesh(new THREE.ConeGeometry(0.035,0.14,5),beakM);beak.rotation.x=Math.PI/2;beak.position.set(0,0.29,0.33);
  const tail=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.02,0.22),bm);tail.position.set(0,0.16,-0.28);
  const wl=new THREE.Group(),wr=new THREE.Group();[wl,wr].forEach((w,k)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.02,0.2).translate((k?1:-1)*0.21,0,0),bm);w.add(m);w.position.set(0,0.22,0);g.add(w);});
  g.add(body,head,beak,tail);const px=(c.minX+c.maxX)/2,pz=c.minZ+(c.maxZ-c.minZ)*(0.2+rnd()*0.6);const perch=new THREE.Vector3(px,c.top-0.1,pz);g.position.copy(perch);g.rotation.y=rnd()*6.28;
  g.scale.setScalar(1.6);g.traverse(o=>o.castShadow=true);g.userData={dyn:1};inkHull(g);scene.add(g);crows.push({g,wl,wr,head,perch,state:'perch',t:rnd()*5,vel:new THREE.Vector3()});}}
function updateCrows(dt,t){for(const c of crows){c.t+=dt;
  if(c.state==='perch'){c.head.rotation.x=Math.max(0,Math.sin(c.t*2.3))>0.95?0.6:0;c.wl.rotation.z=0.15;c.wr.rotation.z=-0.15;
    if(mode==='play'){const d=c.g.position.distanceTo(P.pos);if(d<2.5||(d<8&&nSpeed>4.5&&!P.crouch)){c.state='fly';c.t=0;tmp.subVectors(c.g.position,P.pos).setY(0).normalize();c.vel.set(tmp.x*5,4.5,tmp.z*5);c.g.rotation.y=Math.atan2(c.vel.x,c.vel.z);snd.sfx('crow');}}}
  else{const f=Math.sin(c.t*22);c.wl.rotation.z=f*0.9;c.wr.rotation.z=-f*0.9;c.vel.y+=dt*0.6;c.g.position.addScaledVector(c.vel,dt);c.g.rotation.x=-0.3;
    if(c.t>14){c.state='perch';c.g.position.copy(c.perch);c.g.rotation.x=0;}}}}


// ---------- post-processing: ink edges + bloom + ACES + grade ----------
const rtScene=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:QP[quality].msaa});
rtScene.depthTexture=new THREE.DepthTexture(1,1);rtScene.depthTexture.type=THREE.UnsignedIntType;
const composer=new EffectComposer(renderer);
const inkPass=new ShaderPass({uniforms:{tScene:{value:null},tDepth:{value:null},near:{value:camera.near},far:{value:camera.far},res:{value:new THREE.Vector2()},ink:{value:1},inkS:{value:1},vol:{value:0},lp:{value:Array.from({length:8},()=>new THREE.Vector4())},ao:{value:0},atmo:{value:1},shafts:{value:1},time:uTime,invProj:{value:new THREE.Matrix4()},camW:{value:new THREE.Matrix4()},camPos:{value:new THREE.Vector3()},moonDir:{value:MOONDIR}},
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`#include <packing>
 uniform sampler2D tScene,tDepth;uniform float near,far,ink,inkS,vol,atmo,shafts,time,ao;uniform vec4 lp[8];uniform vec2 res;uniform mat4 invProj,camW;uniform vec3 camPos,moonDir;varying vec2 vUv;
 float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y);}
 vec3 atmos(vec3 col){float dr=texture2D(tDepth,vUv).x;vec4 v=invProj*vec4(vUv*2.-1.,dr*2.-1.,1.);v/=v.w;vec3 wp=(camW*v).xyz;vec3 rd=wp-camPos;float L=length(rd);rd/=L;L=min(L,140.);
  float H=1.3,y0=max(camPos.y,0.),y1=y0+rd.y*L,dy=y1-y0;float I=abs(dy)<1e-3?L*exp(-y0/H):L*H*(exp(-y0/H)-exp(-max(y1,-1.)/H))/dy;
  vec3 mp=camPos+rd*min(L,30.)*.7;float nz=nn(mp.xz*.09+vec2(time*.03,time*.01))*.6+nn(mp.xz*.23-time*.02)*.4;
  float mist=1.-exp(-max(I,0.)*.07*(.5+nz)*atmo);col=mix(col,vec3(.02,.038,.086),mist*.88);
  if(vol>0.){float Lr=length(wp-camPos);float acc2=0.;for(int i=0;i<8;i++){vec4 l=lp[i];if(l.w<=0.)continue;vec3 oc=l.xyz-camPos;float t0=dot(oc,rd);float hd=max(length(oc-rd*t0),.45);acc2+=(atan((Lr-t0)/hd)-atan(-t0/hd))/hd*l.w*(.75+.5*nz)*smoothstep(2.,8.,length(oc));}
   col+=vec3(1.,.54,.24)*min(acc2*.0016,.2)*vol;float mf=pow(max(dot(rd,moonDir),0.),5.);col+=vec3(.2,.32,.68)*mist*mf*.3*vol;}
  if(shafts>0.){vec3 ax=normalize(cross(moonDir,vec3(0,1,0))),ay=cross(ax,moonDir);float Ls=min(L,46.),st=Ls/8.,acc=0.,j=hh(vUv*res);
   for(int i=0;i<8;i++){vec3 q=camPos+rd*(st*(float(i)+j));vec2 pq=vec2(dot(q,ax),dot(q,ay));float s=smoothstep(.64,.88,nn(pq*vec2(.13,.035)+vec2(time*.015,0.)));acc+=s*smoothstep(16.,2.4,q.y)*smoothstep(-.2,1.15,q.y)*st;}
   float lum=dot(col,vec3(.3,.5,.2));float shaftK=min(acc*.05,.17)*shafts*(1.-smoothstep(.34,.84,lum))*smoothstep(70.,14.,L);
   col+=vec3(.5,.64,1.)*shaftK;}
  return col;}
 float lz(vec2 uv){float d=texture2D(tDepth,uv).x;return -perspectiveDepthToViewZ(d,near,far);}
 // plane-aware screen-space AO: pairs of opposite taps, 1/z is linear on flat surfaces so only creases darken
 float ssao(vec2 uv,float c){float R=clamp(.42*res.y*.83/c,3.,46.);float occ=0.;
  for(int i=0;i<6;i++){float fi=float(i);float a=hh(uv*res*.37)*6.283+fi*.5236;float rr=R*(.3+.7*hh(uv*res+fi*7.1));vec2 o=vec2(cos(a),sin(a))*rr/res;
   float zA=lz(uv+o),zB=lz(uv-o);float r=(1./zA+1./zB)*.5*c-1.;occ+=smoothstep(.004,.05,r)*step(c-min(zA,zB),2.2);}
  return 1.-occ/6.;}
 void main(){vec3 col=texture2D(tScene,vUv).rgb;if(ink<.5){gl_FragColor=vec4(atmos(col),1.);return;}
  vec2 px=1./res;float c=lz(vUv);if(ao>0.&&c<far*.5){float o=ssao(vUv,c);col*=mix(vec3(.36,.42,.7),vec3(1.),mix(1.,o,ao*.9*exp(-c*.01)));}
  float l=lz(vUv-vec2(px.x,0.)),r=lz(vUv+vec2(px.x,0.)),u=lz(vUv+vec2(0.,px.y)),d=lz(vUv-vec2(0.,px.y));
  float sil=max(max(l,r),max(u,d))-c;float silE=smoothstep(.06,.12,sil/c);
  float ic=1./c;float lap=abs(1./l+1./r-2.*ic)+abs(1./u+1./d-2.*ic);float crE=smoothstep(.0035,.008,lap/ic);
  float e=max(silE,crE*.8)*exp(-c*.012)*step(c,far*.8);
  col=mix(col,vec3(.008,.008,.025),e*.88*inkS);
  gl_FragColor=vec4(atmos(col),1.);}`},'tNone');
inkPass.uniforms.tScene.value=rtScene.texture;inkPass.uniforms.tDepth.value=rtScene.depthTexture;composer.addPass(inkPass);
const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),0.6,0.5,0.95);composer.addPass(bloom);
composer.addPass(new OutputPass());
const gradePass=new ShaderPass({uniforms:{tDiffuse:{value:null},tDepth:{value:null},near:{value:camera.near},far:{value:camera.far},res:{value:new THREE.Vector2(1,1)},focus:{value:6},dof:{value:0},hit:{value:0},lens:{value:0},time:uTime,hid:{value:0},alert:{value:0},film:{value:0}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`#include <packing>
 uniform sampler2D tDiffuse,tDepth;uniform float time,hid,alert,near,far,focus,dof,hit,lens,film;uniform vec2 res;varying vec2 vUv;
 float lz(vec2 uv){return -perspectiveDepthToViewZ(texture2D(tDepth,uv).x,near,far);}
 float coc(float z){return clamp((z-max(focus*3.5,22.))/75.,0.,1.);}
 float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float dn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+1.),f.x),f.y);}
 void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;
  if(lens>0.){vec2 dq=vUv-.5;vec2 off=dq*dot(dq,dq)*.014*lens;c.r=texture2D(tDiffuse,vUv+off).r;c.b=texture2D(tDiffuse,vUv-off).b;
   vec3 gl=vec3(0.);for(int i=0;i<8;i++){float a=float(i)*.785+.3;gl+=texture2D(tDiffuse,vUv+vec2(cos(a),sin(a))*vec2(.05,.085)).rgb;}gl/=8.;float gL=max(dot(gl,vec3(.3,.5,.2))-.85,0.);
   float dirt=smoothstep(.5,.9,dn(vUv*vec2(6.,3.5)))*.6+smoothstep(.55,.95,dn(vUv*vec2(15.,9.)+7.))*.4;c+=vec3(1.,.82,.62)*gL*dirt*.22*lens;}
  if(dof>0.){float z=lz(vUv);float k=coc(z);if(k>.01){float R=k*3.2*res.y/720.;vec3 acc=c;float ws=1.;
   for(int i=0;i<12;i++){float fi=float(i);float a=fi*2.39996;vec2 u=vUv+vec2(cos(a),sin(a))*R*sqrt((fi+.5)/12.)/res;float w=min(1.,coc(lz(u))*1.6+.05);acc+=texture2D(tDiffuse,u).rgb*w;ws+=w;}
   c=mix(c,acc/ws,clamp(k*1.6,0.,1.)*dof);}}
  float L=dot(c,vec3(.299,.587,.114));
  c=mix(vec3(L),c,1.18-hid*.45);vec2 qq=vUv-.5;float vg=smoothstep(.25,.75,length(qq*vec2(1.3,1.)));c=mix(c,c*vec3(.35,.42,.7),vg*hid*.8);c=mix(c,c*vec3(1.28,.62,.55),vg*alert*(.32+.12*sin(time*7.)));c+=vec3(-.028,.0,.07)*(1.-L);c=mix(c,c*vec3(1.06,.98,.9),smoothstep(.48,1.,L));
  c=c*vec3(.99,.995,1.01)+vec3(.001,.004,.02)*(1.-L);c=mix(c,c*c*(3.-2.*c),.24+.12*dof);
  c=mix(c,vec3(L)*vec3(1.2,.92,.85),hit*.6);c*=1.-hit*.55*smoothstep(.15,.7,length(qq));
  vec2 q=vUv-.5;c*=1.-dot(q,q)*.75;float g=fract(sin(dot(vUv*999.+time,vec2(12.9,78.2)))*43758.5);c+=(g-.5)*.012;if(film>0.){float Lf=dot(c,vec3(.299,.587,.114));Lf=smoothstep(.03,.94,Lf);Lf=pow(Lf,.78);Lf=mix(Lf,Lf*Lf*(3.-2.*Lf),.35);c=vec3(Lf);float scratch=step(.992,fract(sin(floor(vUv.x*180.)+floor(time*12.))*43758.5));c+=scratch*.18;c+=(g-.5)*.11*film;c*=1.-dot(q,q)*.55;}gl_FragColor=vec4(c,1.);}`});
gradePass.uniforms.tDepth.value=rtScene.depthTexture;gradePass.uniforms.film.value=filmOn?1:0;composer.addPass(gradePass);

// ---------- UE pass: physically based look (a PBR twin for every toon material, swapped per tier) ----------
const smaa=new SMAAPass(innerWidth,innerHeight);smaa.enabled=false;composer.addPass(smaa);
const pmrem=new THREE.PMREMGenerator(renderer);let envTex=null;
const SURF_GLSL='varying vec3 msP;varying vec3 msN;uniform float msK;\n'+
 'float msH3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}\n'+
 'float msN3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(msH3(i),msH3(i+vec3(1,0,0)),f.x),mix(msH3(i+vec3(0,1,0)),msH3(i+vec3(1,1,0)),f.x),f.y),mix(mix(msH3(i+vec3(0,0,1)),msH3(i+vec3(1,0,1)),f.x),mix(msH3(i+vec3(0,1,1)),msH3(i+1.),f.x),f.y),f.z);}\n'+
 'float msHeight(vec3 p){\n#if SURF==1\n return msN3(p*6.)*.55+msN3(p*21.)*.3+msN3(p*63.)*.15;\n#elif SURF==2\n float gr=sin((p.x*.7+p.z)*38.+msN3(p*vec3(2.5,.35,2.5))*14.)*.5+.5;return gr*.55+msN3(p*vec3(26.,3.,26.))*.45;\n'+
 '#elif SURF==3\n return msN3(p*3.2)*.5+msN3(p*11.)*.32+msN3(p*37.)*.18;\n#elif SURF==4\n float tl=abs(fract(p.z*2.2)-.5);float ch=abs(fract(p.x*3.3)-.5);return smoothstep(.04,.2,tl)*.55+smoothstep(.0,.5,ch)*.2+msN3(p*14.)*.25;\n'+
 '#elif SURF==5\n return msN3(p*2.5)*.5+msN3(p*9.)*.3+msN3(p*31.)*.2;\n#else\n return msN3(p*8.)*.6+msN3(p*29.)*.4;\n#endif\n}\n';
const COLOR_INJ='float msHt=msHeight(msP);float msPud=0.;diffuseColor.rgb*=.88+.24*msHt;\n#if SURF>0 && SURF<4\n{float msV=1.-smoothstep(.4,.7,abs(msN.y));diffuseColor.rgb*=mix(1.,mix(.58,1.,smoothstep(0.,1.3,msP.y)),msV);}\n#endif\n#if SURF==3\nmsPud=smoothstep(.66,.72,msN3(msP*vec3(.45,1.,.3)))*smoothstep(.9,.97,msN.y);diffuseColor.rgb*=1.-msPud*.45;\n#endif\n';
const ROUGH_INJ='roughnessFactor=clamp(roughnessFactor*(.75+.5*msHt),.04,1.);\n#if SURF==3\nroughnessFactor=mix(roughnessFactor,.16,msPud);\n#endif\n';
const NORM_INJ='{float msA=msK*exp(-length(vViewPosition)*.045)*(1.-msPud);vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);float hx=dFdx(msHt)*msA,hy=dFdy(msHt)*msA;vec3 r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1)*faceDirection;normal=normalize(abs(dt)*normal-sign(dt)*(hx*r1+hy*r2));}\n';
const SU=(list,surf,rough,bump)=>list.forEach(m=>{if(m&&m.userData){m.userData.surf=surf;m.userData.rough=rough;m.userData.bump=bump;}});
SU([...wallMats,wm,...pagWall],1,0.88,0.006);SU([woodMat,darkWood,trunkM,crateM,typeof barM!=='undefined'&&barM,typeof lidM!=='undefined'&&lidM],2,0.55,0.004);
SU([stoneM],3,0.7,0.02);SU([...roofMats],4,0.36,0.025);SU([ground.material],5,0.95,0.02);SU([street.material],3,0.6,0.025);SU([grassMat],-1,0.8,0);
SU([pineM,pineM2,sakM,sakM2],0,0.78,0.004);
{const dynM=new Set();scene.traverse(o=>{if(!o.isMesh)return;for(let p=o;p;p=p.parent)if(p.userData&&p.userData.dyn){dynM.add(o.material);break;}});guards.forEach(g=>g.g.traverse(o=>{if(o.isMesh)dynM.add(o.material);}));
 dynM.forEach(m=>{if(m&&m.isMeshToonMaterial&&m.userData.surf===undefined){m.userData.surf=-1;m.userData.rough=0.62;}});}
function makeTwin(m){const t=new THREE.MeshStandardMaterial({color:m.color,map:m.map,emissive:m.emissive,emissiveIntensity:m.emissiveIntensity,emissiveMap:m.emissiveMap,transparent:m.transparent,opacity:m.opacity,side:m.side,alphaTest:m.alphaTest,depthWrite:m.depthWrite,vertexColors:m.vertexColors,fog:m.fog,roughness:m.userData.rough??0.72,metalness:0,envMapIntensity:0.55});
 const sf=m.userData.surf??0,hasBase=Object.prototype.hasOwnProperty.call(m,'onBeforeCompile'),base=m.onBeforeCompile,key0=hasBase?(m.customProgramCacheKey?m.customProgramCacheKey():'')+base.toString().length:'';
 t.onBeforeCompile=(s,r)=>{if(hasBase)base(s,r);if(sf<0)return;s.uniforms.msK={value:m.userData.bump??0.004};
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 msP;varying vec3 msN;').replace('#include <fog_vertex>','#include <fog_vertex>\nmsP=(modelMatrix*vec4(transformed,1.)).xyz;msN=normalize(mat3(modelMatrix)*objectNormal);');
  s.fragmentShader='#define SURF '+sf+'\n'+s.fragmentShader.replace('#include <common>','#include <common>\n'+SURF_GLSL).replace('#include <color_fragment>','#include <color_fragment>\n'+COLOR_INJ).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+ROUGH_INJ).replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+NORM_INJ);};
 t.customProgramCacheKey=()=>'pbr'+sf+'|'+key0;t.userData={...m.userData,twinOf:true};return t;}
const TWIN=new Map();let lookPBR=false;
let boldInk=localStorage.getItem('ms_ink')==='1';
function applyInk(){const soft=lookPBR&&!boldInk;hullMat.visible=treeHull.visible=!soft;inkPass.uniforms.inkS.value=soft?0.38:1;}
function setLook(on){on=!!on;if(on===lookPBR)return;lookPBR=on;if(on&&!TWIN.size)TOONS.forEach(m=>TWIN.set(m,makeTwin(m)));const back=new Map();if(!on)TWIN.forEach((t,m)=>back.set(t,m));
 scene.traverse(o=>{if(!o.material||Array.isArray(o.material))return;const n=on?TWIN.get(o.material):back.get(o.material);if(n)o.material=n;});
 scene.environment=on?envTex:null;renderer.toneMappingExposure=on?0.82:0.92;applyInk();}
// volumetric lantern scattering: 8 nearest flickering lights feed the analytic in-scatter in the atmosphere pass
const vlights=flick.map(f=>f[0]);
function updVol(){const cp=camera.position,U=inkPass.uniforms.lp.value;const arr=vlights.filter(l=>l.visible).map(l=>[l,l.position.distanceToSquared(cp)]).sort((a,b)=>a[1]-b[1]);
 for(let i=0;i<8;i++){const a=arr[i];if(a&&a[1]<4900)U[i].set(a[0].position.x,a[0].position.y,a[0].position.z,a[0].intensity);else U[i].set(0,0,0,0);}}
// embers rising from lit lanterns
const EMB=(()=>{const src=vlights.map(l=>l.position);const N=src.length*22;const p=new Float32Array(N*3),r=new Float32Array(N);for(let i=0;i<N;i++){const s=src[i%src.length];p[i*3]=s.x;p[i*3+1]=s.y;p[i*3+2]=s.z;r[i]=rnd();}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('rnd',new THREE.BufferAttribute(r,1));
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{time:uTime,pr:{value:1}},
  vertexShader:'uniform float time,pr;attribute float rnd;varying float vA;void main(){float ph=fract(time*(.07+rnd*.06)+rnd*7.);vec3 p=position;p.y+=-.1+ph*3.4;p.x+=sin(time*1.3+rnd*40.)*.4*ph+sin(rnd*91.)*.3;p.z+=cos(time*1.1+rnd*23.)*.4*ph+cos(rnd*57.)*.3;'+
   'vec4 mv=modelViewMatrix*vec4(p,1.);vA=smoothstep(0.,.08,ph)*(1.-ph)*(.55+.45*sin(time*13.+rnd*80.))*smoothstep(1.5,4.,-mv.z);gl_PointSize=min((1.4+rnd*1.6)*pr*60./max(-mv.z,.5),12.*pr);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'varying float vA;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(vec3(3.2,1.3,.35)*vA*smoothstep(.5,0.,d),1.);}'});
 const o=new THREE.Points(g,m);o.frustumCulled=false;scene.add(o);return o;})();
// sight fans clipped against walls (rebuilt each frame from 2D ray casts)
const FAN_N=24,FAN_HALF=THREE.MathUtils.degToRad(33);
guards.forEach(g=>{const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array((FAN_N+2)*3),3));const idx=[];for(let i=0;i<FAN_N;i++)idx.push(0,i+1,i+2);geo.setIndex(idx);geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),RANGE+1);g.fan.geometry=geo;});
const fanCol=colliders.filter(c=>!c.h&&c.bot<1.5&&c.top>0.9);
function rayBox(ox,oz,dx,dz,c,max){let t0=0,t1=max;
 if(Math.abs(dx)<1e-6){if(ox<c.minX||ox>c.maxX)return max;}else{let a=(c.minX-ox)/dx,b=(c.maxX-ox)/dx;if(a>b){const q=a;a=b;b=q;}t0=Math.max(t0,a);t1=Math.min(t1,b);}
 if(Math.abs(dz)<1e-6){if(oz<c.minZ||oz>c.maxZ)return max;}else{let a=(c.minZ-oz)/dz,b=(c.maxZ-oz)/dz;if(a>b){const q=a;a=b;b=q;}t0=Math.max(t0,a);t1=Math.min(t1,b);}
 return (t0<=t1&&t0>0)?t0:max;}
function updateFans(){for(const g of guards){if(!g.fan.visible)continue;const sc=g.fan.scale.x||1,R=RANGE*sc,ox=g.g.position.x,oz=g.g.position.z,rel=g.dir-g.g.rotation.y;
 const near=fanCol.filter(c=>c.maxX>ox-R&&c.minX<ox+R&&c.maxZ>oz-R&&c.minZ<oz+R);const pa=g.fan.geometry.attributes.position;pa.setXYZ(0,0,0,0);
 for(let i=0;i<=FAN_N;i++){const al=-FAN_HALF+2*FAN_HALF*i/FAN_N;const wa=g.dir+al,dx=Math.sin(wa),dz=Math.cos(wa);let d=R;for(const c of near)d=Math.min(d,rayBox(ox,oz,dx,dz,c,d));const s=d/sc,la=rel+al;pa.setXYZ(i+1,Math.sin(la)*s,0,Math.cos(la)*s);}
 pa.needsUpdate=true;}}
let dynPR=1,autoLvl=0;const PRMIN=0.5;
function setShadow(ss){if(moon.shadow.mapSize.x!==ss){moon.shadow.mapSize.set(ss,ss);if(moon.shadow.map)moon.shadow.map.setSize(ss,ss);moon.shadow.needsUpdate=true;}}
function applyQuality(){const q=QP[quality];dynPR=Math.min(devicePixelRatio,q.pr);renderer.setPixelRatio(dynPR);onResize();if(rtScene.samples!==q.msaa){rtScene.samples=q.msaa;rtScene.dispose();}inkPass.uniforms.shafts.value=quality==='low'?0:1;moon.shadow.autoUpdate=true;setShadow(q.shadow);
 bloom.enabled=q.bloom;bloom.strength=quality==='ultra'?0.26:quality==='high'?0.22:0.2;bloom.radius=quality==='ultra'?0.32:0.28;bloom.threshold=quality==='ultra'?1.48:1.52;inkPass.uniforms.ink.value=q.ink?1:0;inkPass.uniforms.ao.value=q.ao;gradePass.uniforms.dof.value=q.dof;grass.count=Math.floor(grass.userData.max*q.grass);
 setLook(q.pbr);if(reflector){reflector.visible=!!q.refl;if(q.refl)reflector.getRenderTarget().setSize(q.refl,q.refl);}waterMat.uniforms.useRefl.value=q.refl?1:0;inkPass.uniforms.vol.value=q.vol;gradePass.uniforms.lens.value=q.lens;smaa.enabled=!!q.smaa;EMB.visible=quality!=='low';
 mistLayers.forEach((m,i)=>m.visible=quality!=='low'&&(quality!=='medium'||i<2));
 shaftCards.forEach((c,i)=>c.visible=quality!=='low'&&(quality!=='medium'||i<4));
 shaftMat.uniforms.amt.value=quality==='medium'?0.72:1;
 if(q.adaptive)setAuto(0);localStorage.setItem('ms_quality',quality);document.querySelectorAll('#qlabel,.qlabel2').forEach(e=>{e.textContent=quality.toUpperCase();});}
function onResize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);
  const pr=renderer.getPixelRatio();rtScene.setSize(innerWidth*pr,innerHeight*pr);inkPass.uniforms.res.value.set(innerWidth*pr,innerHeight*pr);gradePass.uniforms.res.value.set(innerWidth*pr,innerHeight*pr);EMB.material.uniforms.pr.value=pr*innerHeight/720;}
addEventListener('resize',onResize);applyQuality();
let fpsAcc=0,fpsN=0,fpsT=0,fpsShow=0;
function adapt(dt){fpsAcc+=dt;fpsN++;if(fpsAcc<1)return;const fps=fpsN/fpsAcc;fpsShow=fps;fpsAcc=0;fpsN=0;if(!QP[quality].adaptive)return;
  let np=dynPR;if(fps<45)np=Math.max(PRMIN,dynPR*(fps<20?0.7:0.88));else if(fps>58)np=Math.min(Math.min(devicePixelRatio,QP.auto.pr),dynPR*1.08);
  if(Math.abs(np-dynPR)>0.02){dynPR=np;renderer.setPixelRatio(dynPR);onResize();}
  // degrade ladder once resolution is at its floor: 1 bloom off, 2 fewer grass + cheap shadows, 3 no MSAA + no ink
  if(dynPR<=PRMIN+0.01&&fps<30&&autoLvl<4)setAuto(autoLvl+1);else if(fps>55&&autoLvl>0)setAuto(autoLvl-1);}
// auto ladder: 1 AO+DOF off, 2 bloom off, 3 fewer grass + cheap shadows + no shafts, 4 no MSAA + no ink
function setAuto(l){autoLvl=l;setLook(l<3);if(reflector)reflector.visible=l<1;waterMat.uniforms.useRefl.value=l<1?1:0;inkPass.uniforms.vol.value=l<2?1:0;gradePass.uniforms.lens.value=l<1?1:0;inkPass.uniforms.ao.value=l>=1?0:1;gradePass.uniforms.dof.value=l>=1?0:1;bloom.enabled=l<2;bloom.strength=0.22;bloom.threshold=1.52;grass.count=Math.floor(grass.userData.max*(l>=3?0.25:QP.auto.grass));
  setShadow(l>=3?1024:2048);inkPass.uniforms.ink.value=l>=4?0:1;inkPass.uniforms.shafts.value=l>=3?0:1;shaftCards.forEach(c=>c.visible=l<3);const ms=l>=4?0:QP.auto.msaa;if(rtScene.samples!==ms){rtScene.samples=ms;rtScene.dispose();}}
let frameN=0;
function render(){uTime.value=performance.now()*0.001;camera.updateMatrixWorld();inkPass.uniforms.invProj.value.copy(camera.projectionMatrixInverse);inkPass.uniforms.camW.value.copy(camera.matrixWorld);inkPass.uniforms.camPos.value.copy(camera.position);stars.position.copy(camera.position);bakeSky(uTime.value);if(!envTex&&skyT>-99){envTex=pmrem.fromCubemap(skyRT.texture).texture;if(lookPBR)scene.environment=envTex;}updVol();updateFans();frameN++;if(quality==='low'||(QP[quality].adaptive&&autoLvl>=3))moon.shadow.autoUpdate=frameN%3===0;renderer.setRenderTarget(rtScene);renderer.render(scene,camera);renderer.setRenderTarget(null);composer.render();}

// ---------- state ----------
const keys={};let yaw=Math.PI,pitch=0.25;
const P={pos:new THREE.Vector3(),vy:0,ground:true,crouch:false,crawl:false,grap:null,hp:3,inv:0,face:Math.PI,hug:null,peek:0,lean:0,carry:null,noise:0,light:0.5,surface:'stone',grass:false,bush:false,reed:false,beam:false,breath:8,landT:0,wasGround:true,block:false,blockAt:0,dodge:0,combo:0,comboT:0,hook:null,ledge:null,mantle:null,roll:0,airY:0,ledgeCool:0,whistleT:0,coins:3};
let mode='title',stats,hasScroll=false,toastT=0,cine=null,chainT=0,chainN=0,listenT=0,listenLeft=3.4,killFxT=0,duelT=0,duelDone=false,mapOn=false,stickCrouch=false,standoffT=0,photoCam=null;
function reset(){const st=mission.start||[0,0,6];P.pos.set(st[0],st[1],st[2]);P.vy=0;P.vx=0;P.vz=0;P.hp=3;P.grap=null;P.hook=null;P.ledge=null;P.mantle=null;P.roll=0;P.airY=0;P.ledgeCool=0;P.hug=null;P.peek=0;P.lean=0;P.carry=null;P.noise=0;P.light=0.5;P.surface='stone';P.grass=false;P.bush=false;P.reed=false;P.beam=false;P.landT=0;P.wasGround=true;P.crouch=false;P.crawl=false;P.whistleT=0;P.coins=3;P.breath=8;yaw=Math.PI;hideRig(hookRig);hasScroll=false;scroll.visible=true;scrollLight.visible=true;exitRing.visible=false;ninjaSys.reset();
  stats={kills:0,spotted:0,time:0,pebbles:0,bodiesFound:0,alerts:0};P.hp=difficulty.hp;P.grace=difficulty.grace;hasKey=false;yardOpen=false;alertHold=0;if(keyMesh)keyMesh.visible=true;colliders.forEach(c=>{if(c.door)c.top=c.bot+3.2;});P.block=false;P.blockAt=0;P.dodge=0;P.combo=0;P.comboT=0;cine=null;chainT=0;chainN=0;listenT=0;listenLeft=3.4;killFxT=0;duelT=0;duelDone=false;mapOn=false;stickCrouch=false;standoffT=0;$('hud')?.classList.remove('listen');$('killfx')?.classList.remove('on');$('nmap')?.classList.add('hidden');toolIx=0;ammo=ammoFor(loadPick);bowAmmo=8;arrowIx=0;aiming=false;drawing=false;mouseAim=false;mouseDraw=false;bowHeld=0;bowDraw=0;arrows.splice(0).forEach(a=>scene.remove(a.m));ropeHooks.length=0;drops.splice(0).forEach(d=>{if(d.m)scene.remove(d.m);});smokes.splice(0).forEach(s=>{if(s.m)scene.remove(s.m);});blades.splice(0).forEach(s=>scene.remove(s.m));pebLeft=ammo.pebble??5;pebbles.forEach(p=>scene.remove(p.m));pebbles.length=0;hitStop=0;shake=0;guards.forEach(g=>{g.ko=false;g.hidden=false;g.carried=false;g.found=false;g.state='patrol';g.susp=0;g.wi=1;g.hp=g.maxHp;g.wind=0;g.atkCd=0.4;g.stun=0;g.body.rotation.set(0,0,0);g.body.position.y=0;g.body.visible=g.kind!=='dog';g.cone.visible=true;g.fan.visible=true;g.zz.visible=false;g.wait=0;g.invT=0;g.baseDir=null;g.lost=0;g.search=null;g.shotCd=1.2;g.g.visible=true;g.g.traverse(o=>{if(o.isMesh)o.visible=true;});if(g.kind==='dog'){g.body.visible=false;if(g.g.userData.dog){g.g.userData.dog.rotation.z=0;g.g.userData.dog.position.y=0;}}g.g.position.set(g.wps[0][0],g.y,g.wps[0][1]);g.dir=Math.atan2(g.wps[1][0]-g.wps[0][0],g.wps[1][1]-g.wps[0][1]);g.g.rotation.y=g.dir;g.prev.copy(g.g.position);});}
const scrV=new THREE.Vector3();
function toScreen(p){scrV.copy(p).project(camera);const behind=scrV.z>1;let x=scrV.x,y=scrV.y;if(behind){x=-x;y=-y;if(Math.abs(y)<0.6)y=-0.8;}
  const off=behind||Math.abs(x)>0.92||Math.abs(y)>0.78;if(off){const m=Math.max(Math.abs(x)/0.92,Math.abs(y)/0.78,1e-3);x/=m;y/=m;}return {x:(x*0.5+0.5)*innerWidth,y:(-y*0.5+0.5)*innerHeight,off};}
const inds=guards.map(()=>{const d=document.createElement('div');d.className='ind';d.style.display='none';$('hud').appendChild(d);return d;});
const tdRing=new THREE.Mesh(new THREE.RingGeometry(0.75,0.95,6),new THREE.MeshBasicMaterial({color:new THREE.Color(2.4,0.35,0.3),transparent:true,opacity:0.8,depthWrite:false,side:2}));tdRing.rotation.x=-Math.PI/2;tdRing.visible=false;scene.add(tdRing);
function toast(t,d=2.5){$('toast').textContent=t;$('toast').style.opacity=1;toastT=d;}
function show(id,on){$(id).classList.toggle('hidden',!on);}
function lock(){if(pad.state.using)return;try{const r=renderer.domElement.requestPointerLock();if(r&&r.catch)r.catch(()=>{});}catch(e){}}
function syncSoundHint(){const hint=$('soundHint');if(!hint)return;hint.classList.toggle('hidden',!snd.suspended());}
function unlockAudio(){snd.unlock().then(syncSoundHint);}
addEventListener('pointerdown',unlockAudio,true);
addEventListener('keydown',unlockAudio,true);
addEventListener('touchstart',unlockAudio,{capture:true,passive:true});
function start(){ninjaSys.reset();unlockAudio();applyMission();reset();applyMission();camRig.arm=camDist;camRig.armVel=0;yaw=Math.PI;pitch=0.18;camera.position.set(P.pos.x,P.pos.y+2.4,P.pos.z+4.6);camLook.set(P.pos.x,P.pos.y+1.5,P.pos.z-6);camera.lookAt(camLook);mode='play';show('title',0);show('end',0);show('pause',0);show('controls',0);show('loadout',0);show('story',0);show('hud',1);lock();toast(mission.jp+' · '+(mission.objective||mission.brief),1.8);}
function pause(on){if(mode!=='play'&&mode!=='pause')return;mode=on?'pause':'play';show('pause',on);show('hud',!on);if(!on)lock();}
$('startBtn').onclick=()=>openLoadout();$('againBtn').onclick=()=>openLoadout();$('resumeBtn').onclick=()=>pause(false);
$('loadGo').onclick=()=>{progress.loadout=loadPick.slice();saveProgress(progress);openStory(0);};
$('loadBack').onclick=()=>{show('loadout',0);show('title',1);mode='title';};
$('storyGo').onclick=()=>{if(mode==='outrocard'){show('story',0);showEnd(outro.won);return;}if(storyStep+1<(mission.cards||[]).length)openStory(storyStep+1);else start();};
$('ctrlBtn').onclick=()=>{show('title',0);show('controls',1);menuIx=0;};
$('pauseCtrl').onclick=()=>{show('pause',0);show('controls',1);menuIx=0;};
$('ctrlClose').onclick=()=>{show('controls',0);if(mode==='pause')show('pause',1);else if(mode==='end')show('end',1);else show('title',1);};
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&mode==='play'&&!pad.state.using)pause(true);});
let sens=parseFloat(localStorage.getItem('ms_sens'))||1,padSens=parseFloat(localStorage.getItem('ms_pad_sens'))||1,invY=localStorage.getItem('ms_invy')==='1',camDist=4.85;
let lockOn=null;
function syncSettings(){document.querySelectorAll('.sens').forEach(e=>{e.value=sens;});document.querySelectorAll('.sensv').forEach(e=>{e.textContent=sens.toFixed(2)+'×';});document.querySelectorAll('.psens').forEach(e=>{e.value=padSens;});document.querySelectorAll('.psensv').forEach(e=>{e.textContent=padSens.toFixed(2)+'×';});document.querySelectorAll('.invy').forEach(e=>{e.checked=invY;});document.querySelectorAll('.inkb').forEach(e=>{e.checked=boldInk;});document.querySelectorAll('.filmb').forEach(e=>{e.checked=filmOn;});document.querySelectorAll('.musicv').forEach(e=>{e.value=snd.musicVol;});document.querySelectorAll('.musicvv').forEach(e=>{e.textContent=Math.round(snd.musicVol*100)+'%';});document.querySelectorAll('.sfxv').forEach(e=>{e.value=snd.sfxVol;});document.querySelectorAll('.sfxvv').forEach(e=>{e.textContent=Math.round(snd.sfxVol*100)+'%';});}
document.querySelectorAll('.inkb').forEach(e=>e.addEventListener('change',()=>{boldInk=e.checked;localStorage.setItem('ms_ink',boldInk?'1':'0');applyInk();syncSettings();}));
document.querySelectorAll('.filmb').forEach(e=>e.addEventListener('change',()=>{filmOn=e.checked;progress.film=filmOn;saveProgress(progress);gradePass.uniforms.film.value=filmOn?1:0;syncSettings();}));
document.querySelectorAll('.sens').forEach(e=>e.addEventListener('input',()=>{sens=parseFloat(e.value)||1;localStorage.setItem('ms_sens',sens);syncSettings();}));
document.querySelectorAll('.psens').forEach(e=>e.addEventListener('input',()=>{padSens=parseFloat(e.value)||1;localStorage.setItem('ms_pad_sens',padSens);syncSettings();}));
document.querySelectorAll('.invy').forEach(e=>e.addEventListener('change',()=>{invY=e.checked;localStorage.setItem('ms_invy',invY?'1':'0');syncSettings();}));
document.querySelectorAll('.musicv').forEach(e=>e.addEventListener('input',()=>{snd.setMusicVol(parseFloat(e.value)||0);syncSettings();}));
document.querySelectorAll('.sfxv').forEach(e=>e.addEventListener('input',()=>{snd.setSfxVol(parseFloat(e.value)||0);syncSettings();}));
syncSettings();
function menuItems(){const root=controlsOpen()?$('controls'):!$('loadout').classList.contains('hidden')?$('loadout'):!$('story').classList.contains('hidden')?$('story'):mode==='pause'?$('pause'):mode==='end'?$('end'):$('title');if(!root||root.classList.contains('hidden'))return[];return [...root.querySelectorAll('button, input, .mission, .toolpick')].filter(el=>el.offsetParent!==null);}
let menuIx=0;
function paintMenu(){document.querySelectorAll('.menu-focus').forEach(el=>el.classList.remove('menu-focus'));const items=menuItems();if(!items.length)return;menuIx=((menuIx%items.length)+items.length)%items.length;items[menuIx].classList.add('menu-focus');items[menuIx].focus?.();}
function nudgeMenu(dir){const items=menuItems();if(!items.length)return;menuIx=(menuIx+dir+items.length)%items.length;paintMenu();}
function activateMenu(){const items=menuItems();const el=items[menuIx];if(!el)return;if(el.tagName==='INPUT'&&el.type==='checkbox'){el.checked=!el.checked;el.dispatchEvent(new Event('change'));}else if(el.tagName==='INPUT'){el.value=String(Math.min(+el.max,(+el.value||0)+(+el.step||0.05)));el.dispatchEvent(new Event('input'));}else el.click();}
function openControls(on){show('controls',on);if(on){show('title',mode==='title'?0:!$('title').classList.contains('hidden'));} }
addEventListener('mousemove',e=>{if(mode!=='play'){if(Math.abs(e.movementX)+Math.abs(e.movementY)>2)pad.markKeyboard();return;}if(!document.pointerLockElement)return;pad.markKeyboard();yaw-=e.movementX*0.0025*sens;pitch=THREE.MathUtils.clamp(pitch+e.movementY*0.0025*sens*(invY?-1:1),-0.6,1.2);});
addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('mousedown',e=>{if(mode!=='play')return;pad.markKeyboard();if(!document.pointerLockElement&&!pad.state.using){if(e.target===renderer.domElement)lock();return;}
  if(e.button===2){mouseAim=true;return;}
  if(e.button===0){if(aiming||mouseAim){mouseDraw=true;return;}attack();}
  else if(e.button===1){e.preventDefault();useTool();}});
addEventListener('mouseup',e=>{if(e.button===2)mouseAim=false;if(e.button===0&&mouseDraw){mouseDraw=false;if(drawing)releaseArrow();}});
addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault();});
addEventListener('wheel',e=>{if(mode==='play')camDist=THREE.MathUtils.clamp(camDist+Math.sign(e.deltaY)*0.5,2.8,9);},{passive:true});
function doJump(){if(P.grap||P.mantle)return;if(P.ledge){beginMantle(P,P.ledge);snd.sfx('jump');return;}const climb=climbableHug(P,colliders,mission.id);if(climb){beginMantle(P,climb);P.hug=null;snd.sfx('jump');toast('You pull up onto the roof.',0.9);return;}if(!P.ground)return;const push=P.hug;P.vy=P.crouch?6:8.5;P.ground=false;P.hug=null;if(push){P.vx=push.nx*3.4;P.vz=push.nz*3.4;}snd.sfx('jump');if(nSpeed>5&&!P.crouch)ninja.userData.flipT=0;}
function doDrop(){if(!P.ledge)return false;const nx=P.ledge.nx,nz=P.ledge.nz;dropLedge(P);yaw=Math.atan2(-nx,-nz);pitch=0.16;camRig.arm=Math.max(camRig.arm,Math.max(camDist,4.6));camRig.armVel=0;snd.sfx('hug');toast('Dropped from the ledge.',0.8);return true;}
addEventListener('keydown',e=>{keys[e.code]=true;pad.markKeyboard();
  if(e.code==='KeyQ'&&!(mode==='play'&&P.hug)){quality=QUALS[(QUALS.indexOf(quality)+1)%QUALS.length];applyQuality();toast('Graphics quality: '+quality.toUpperCase(),1.5);}
  if(e.code==='KeyM'){unlockAudio();snd.setMuted(!snd.muted);toast(snd.muted?'Muted':'Sound on',1);}
  if(e.code==='Escape'){if(!$('controls').classList.contains('hidden')){$('ctrlClose').click();return;}if(mode==='pause')pause(false);else if(mode==='play')pause(true);}
  if(!$('controls').classList.contains('hidden'))return;
  if(mode==='title'&&(e.code==='Enter'||e.code==='Space'))openLoadout();
  if(mode==='loadout'&&(e.code==='Enter'||e.code==='Space'))$('loadGo').click();
  if((mode==='story'||mode==='outrocard')&&(e.code==='Enter'||e.code==='Space'))$('storyGo').click();
  if(mode==='pause'&&(e.code==='Enter'||e.code==='Space'))pause(false);
  if(mode!=='play')return;
  if(e.code==='Space')doJump();
  if(e.code==='KeyS'&&P.ledge)doDrop();
  if(e.code==='KeyE'&&!(P.hug&&!grappleTarget()))grapple(); if(e.code==='KeyF'&&!aiming&&!mouseAim)attack(); if(e.code==='KeyG')useTool(); if(e.code==='Digit1')toolIx=0; if(e.code==='Digit2')toolIx=1; if(e.code==='Digit3')toolIx=2; if(e.code==='Digit4')cycleArrow(); if(e.code==='Digit5')throwCoin(); if(e.code==='KeyC'){stickCrouch=!stickCrouch;P.crouch=stickCrouch;if(!stickCrouch)P.crawl=false;} if(e.code==='ControlLeft'||e.code==='ControlRight'){P.crawl=!P.crawl;if(P.crawl){stickCrouch=true;P.crouch=true;toast('Crawl. Stay low under the engawa.',1.1);} } if(e.code==='KeyB')whistle(); if(e.code==='KeyX')toggleCarry(); if(e.code==='KeyR')startBlock(); if(e.code==='KeyV')doDodge(); if(e.code==='Tab'){e.preventDefault();if(!e.repeat)toast('Listen. Nearby guards show through the walls.',1.1);} if(e.code==='KeyN')toggleMap();});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='KeyR'&&!pad.state.down.lock)P.block=false;});
function nearestGuard(){let best=null,bd=16;for(const g of guards){if(g.ko)continue;const d=g.g.position.distanceTo(P.pos);if(d<bd){bd=d;best=g;}}return best;}
function controlsOpen(){return !$('controls').classList.contains('hidden');}
function drawMap(){const c=$('nmapc');if(!c)return;const ctx=c.getContext('2d');const w=c.width,h=c.height;ctx.clearRect(0,0,w,h);ctx.fillStyle='#efe2c4';ctx.fillRect(0,0,w,h);ctx.fillStyle='rgba(40,28,18,.08)';for(let i=0;i<40;i++)ctx.fillRect((i*47)%w,(i*29)%h,18,2);ctx.strokeStyle='#1a120c';ctx.lineWidth=4;ctx.strokeRect(3,3,w-6,h-6);ctx.fillStyle='#8a1f18';ctx.fillRect(w-28,10,16,16);ctx.fillStyle='#f6ecd6';ctx.font='12px '+JP_FONT;ctx.fillText('図',w-25,22);
  const z0=16,z1=(mission.itemPos&&mission.itemPos[2]?mission.itemPos[2]:-100)-14,x0=-24,x1=24;
  const mx=x=>(x-x0)/(x1-x0)* (w-28)+14, mz=z=>(z0-z)/(z0-z1)*(h-36)+18;
  ctx.fillStyle='rgba(80,60,40,.18)';for(const col of colliders){if(col.mission&&col.mission!==mission.id)continue;if((col.top||0)<1.2)continue;const x=mx(col.minX),y=mz(col.maxZ),rw=Math.max(2,mx(col.maxX)-x),rh=Math.max(2,mz(col.minZ)-y);ctx.fillRect(x,y,rw,rh);}
  const mark=hasScroll?[0,9]:[scroll.position.x,scroll.position.z];ctx.fillStyle='#b3261e';ctx.beginPath();ctx.arc(mx(mark[0]),mz(mark[1]),5,0,6.28);ctx.fill();
  ctx.fillStyle='#1b1712';ctx.font='12px Georgia';ctx.fillText(hasScroll?'門':'的',mx(mark[0])+7,mz(mark[1])+4);
  for(const g of guards){if(g.ko&&g.hidden)continue;const known=!g.ko&&(g.susp>0.08||g.state!=='patrol'||listenT>0||g.g.position.distanceTo(P.pos)<16);if(!known&&!g.ko)continue;ctx.fillStyle=g.ko?'#6a5a48':g.state==='alert'?'#b3261e':'#8a5a18';ctx.beginPath();ctx.arc(mx(g.g.position.x),mz(g.g.position.z),g.ko?3:4,0,6.28);ctx.fill();}
  ctx.save();ctx.translate(mx(P.pos.x),mz(P.pos.z));ctx.rotate(-P.face);ctx.fillStyle='#1d3f8a';ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,6);ctx.lineTo(-5,6);ctx.closePath();ctx.fill();ctx.restore();
  ctx.fillStyle='#1b1712';ctx.font='12px '+JP_FONT;ctx.fillText((mission.jp||'地図')+' · '+(mission.en||'Map'),12,h-8);}
function closeControls(){show('controls',0);if(mode==='pause')show('pause',1);else if(mode==='end')show('end',1);else show('title',1);}
function toggleMap(){if(mode!=='play')return;mapOn=!mapOn;$('nmap').classList.toggle('hidden',!mapOn);if(mapOn)drawMap();}
function selectQuick(i){if(i<0||i>=loadPick.length)return;if(toolIx===i)useTool();else{toolIx=i;toast(TOOLS[selectedTool()].en+' ready.',0.8);}}
function useTriangle(){if(grappleTarget())grapple();else useTool();}
function pollPad(dt){const s=pad.poll();
  if(controlsOpen()||mode!=='play'){
    if(s.menuEdgeY)nudgeMenu(s.menuEdgeY);
    if(s.menuEdgeX){const items=menuItems();const el=items[menuIx];if(el&&el.tagName==='INPUT'&&el.type==='range'){el.value=String(THREE.MathUtils.clamp((+el.value)+s.menuEdgeX*(+el.step||0.05),+el.min,+el.max));el.dispatchEvent(new Event('input'));}else nudgeMenu(s.menuEdgeX);}
    if(s.edge.jump||s.edge.attack){if(controlsOpen())closeControls();else activateMenu();}
    if(s.edge.crouch){if(controlsOpen())closeControls();else if(mode==='loadout')$('loadBack').click();else if(mode==='pause')pause(false);else if(mode==='story'||mode==='outrocard')$('storyGo').click();}
    if(s.edge.pause){if(controlsOpen())closeControls();else if(mode==='pause')pause(false);else if(mode==='play')pause(true);else if(mode==='title')openLoadout();else if(mode==='loadout')$('loadGo').click();else if(mode==='story'||mode==='outrocard')$('storyGo').click();else if(mode==='end')$('againBtn').click();}
    if(s.edge.map&&(mode==='title'||mode==='pause')&&!controlsOpen()){show('controls',1);show('title',0);show('pause',0);menuIx=0;}
    if(s.using)paintMenu();
    return s;
  }
  if(s.edge.pause){pause(true);return s;}
  if(s.using){const curve=v=>{const a=Math.abs(v);return Math.sign(v)*Math.pow(a,1.32);};yaw-=curve(s.rx)*2.15*padSens*dt;pitch=THREE.MathUtils.clamp(pitch+curve(s.ry)*1.55*padSens*(invY?-1:1)*dt,P.crouch?-0.42:P.pos.y>1.4?-0.35:-0.55,P.pos.y>1.4?0.85:1.15);}
  aiming=!!(s.down.lock||mouseAim);
  if(aiming){lockOn=null;if(!keys.KeyR)P.block=false;}
  else{lockOn=null;if(!keys.KeyR)P.block=false;}
  if(s.edge.jump)doJump();
  if(s.edge.crouch&&P.ledge){doDrop();return s;}
  if(s.edge.crouch){if(P.crawl){P.crawl=false;stickCrouch=true;P.crouch=true;}else if(stickCrouch){P.crawl=true;P.crouch=true;toast('Crawl.',0.8);}else{stickCrouch=true;P.crouch=true;}}
  if(s.edge.left)whistle();
  if(s.edge.attack&&!aiming)attack();
  if(s.edge.tool)useTriangle();
  if(s.edge.use&&!aiming)useTool();
  if(s.edge.r3)doDodge();
  if(aiming&&(s.edge.cycleL||s.edge.cycleR))cycleArrow();
  else{if(s.edge.cycleL)toolIx=(toolIx+loadPick.length-1)%loadPick.length;
  if(s.edge.cycleR)toolIx=(toolIx+1)%loadPick.length;}
  if(s.edge.up)selectQuick(0);
  if(s.edge.right)selectQuick(1);
  if(s.edge.down)selectQuick(2);
  if(s.edge.map)toggleMap();
  if(s.edge.l3)toast('Listen. Nearby guards show through the walls.',1.1);
  return s;}

// ---------- mechanics ----------
const ray=new THREE.Raycaster(),tmp=new THREE.Vector3(),tmp2=new THREE.Vector3();
function grappleTarget(){ray.setFromCamera({x:0,y:0},camera);ray.far=60;const h=ray.intersectObjects(missionSolids(),false)[0];
  let rope=null,ropeD=9;for(const r of ropeHooks){const d=r.distanceTo(P.pos);if(d<ropeD&&d>1.2){rope=r;ropeD=d;}}
  if(rope&&(!h||ropeD<h.distance+1.5))return rope.clone();
  if(!h)return null;
  const p=h.point;let best=null;for(const c of colliders){if(c.beam||(c.mission&&c.mission!==mission.id))continue;if(p.x>c.minX-0.45&&p.x<c.maxX+0.45&&p.z>c.minZ-0.45&&p.z<c.maxZ+0.45&&c.top>1.2&&p.y<=c.top+0.55&&p.y>=(c.bot||0)-(c.h?3.2:0.45)&&(!best||(c.h&&!best.h)||((!!c.h)===(!!best.h)&&c.top<best.top)))best=c;}
  if(!best){for(const c of colliders){if(c.mission&&c.mission!==mission.id)continue;if(!c.h||c.gapCut)continue;if(p.x>c.minX-0.7&&p.x<c.maxX+0.7&&p.z>c.minZ-0.7&&p.z<c.maxZ+0.7&&p.y>=-0.2&&p.y<=c.top+0.8){best=c;break;}}}
  if(!best||best.top-P.pos.y>22||p.distanceTo(P.pos)>42)return null;
  return p.clone();}
function grapple(){if(P.grap||P.mantle||P.ledge)return;const t=grappleTarget();if(!t){toast('No roof to hook onto there.',1);return;}const edge=edgeFor(t,P.pos,colliders,mission.id);beginGrapple(P,edge.point,edge);snd.sfx('rope');}
function clearCam(from,to){const dir=to.clone().sub(from),L=dir.length();if(L<0.05)return to;ray.set(from,dir.normalize());ray.far=L;const hit=ray.intersectObjects(missionSolids(),false)[0];if(!hit)return to;return from.clone().addScaledVector(dir,Math.max(0.45,hit.distance-0.35));}
function camClear(from,want){const dir=want.clone().sub(from),L=dir.length();if(L<0.05)return{pos:want.clone(),dist:L};ray.set(from,dir.normalize());ray.far=L;const hit=ray.intersectObjects(missionSolids(),false)[0];if(!hit)return{pos:want.clone(),dist:L};const dd=Math.max(0.42,hit.distance-0.32);return{pos:from.clone().addScaledVector(dir,dd),dist:dd};}
function camInSolid(p){for(const c of colliders){if(c.mission&&c.mission!==mission.id)continue;if((c.top||0)<1.15)continue;if(p.x>c.minX-0.1&&p.x<c.maxX+0.1&&p.z>c.minZ-0.1&&p.z<c.maxZ+0.1&&p.y<(c.top||0)+0.12&&p.y>(c.bot||0)-0.04)return c;}return null;}
function pushCamOut(p){const c=camInSolid(p);if(!c)return p;const dx1=p.x-(c.minX-0.28),dx2=(c.maxX+0.28)-p.x,dz1=p.z-(c.minZ-0.28),dz2=(c.maxZ+0.28)-p.z,m=Math.min(dx1,dx2,dz1,dz2);if(m===dx1)p.x=c.minX-0.32;else if(m===dx2)p.x=c.maxX+0.32;else if(m===dz1)p.z=c.minZ-0.32;else p.z=c.maxZ+0.32;return p;}
function resolveCam(from,want,cd){let best=camClear(from,want);const jammed=best.dist<Math.min(2.6,cd*0.72)||!!camInSolid(want)||!!camInSolid(best.pos);if(jammed||P.hug){const side=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));const cands=[];for(const sh of[-1.2,1.2,-1.9,1.9,-2.6,2.6]){const w=want.clone().addScaledVector(side,sh);w.y=Math.max(w.y,P.pos.y+1.75);cands.push(w);}for(const pt of[0.55,0.85,1.15]){cands.push(from.clone().add(new THREE.Vector3(-Math.sin(yaw)*Math.cos(pt)*cd,0.55+Math.sin(Math.max(pt,0.2))*cd,-Math.cos(yaw)*Math.cos(pt)*cd)));}const street=want.clone();street.x+=Math.sign(-P.pos.x||1)*1.8;street.y=Math.max(street.y,P.pos.y+2.05);cands.push(street);cands.push(from.clone().add(new THREE.Vector3(Math.sign(-P.pos.x||1)*2.2,1.15,-Math.cos(yaw)*2.4)));if(P.hug){const nx=P.hug.nx,nz=P.hug.nz,tx=-nz,tz=nx;const along=Math.sin(yaw)*tx+Math.cos(yaw)*tz;const back=along>=0?-1:1;cands.push(new THREE.Vector3(P.pos.x+nx*2.7+tx*back*1.7,P.pos.y+2.35,P.pos.z+nz*2.7+tz*back*1.7));cands.push(new THREE.Vector3(P.pos.x+nx*3.1,P.pos.y+2.55,P.pos.z+nz*3.1));if(P.peek)cands.push(new THREE.Vector3(P.pos.x+nx*2.2+tx*P.peek*1.4,P.pos.y+2.25,P.pos.z+nz*2.2+tz*P.peek*1.4));}if(onHarborPier(P.pos.x,P.pos.z)){const w=want.clone();w.x+=1.8;w.y=Math.max(w.y,P.pos.y+1.9);cands.push(w);}for(const w of cands){if(camInSolid(w))continue;const got=camClear(from,w);if(camInSolid(got.pos))continue;if(got.dist>best.dist+0.12)best=got;}}best.pos.copy(pushCamOut(best.pos));best.pos.y=Math.max(best.pos.y,P.pos.y+1.05);return best;}
function frameCine(focus,prefer){const eye=focus.clone();eye.y+=1.15;const lift=Math.max(1.15,prefer.y);const cands=[new THREE.Vector3(prefer.x,lift,prefer.z),new THREE.Vector3(-prefer.x,lift,-prefer.z),new THREE.Vector3(prefer.z,lift,-prefer.x),new THREE.Vector3(-prefer.z,lift,prefer.x)];let best=eye.clone().add(cands[0]),bestD=-1;for(const off of cands){const want=eye.clone().add(off);want.y=Math.max(want.y,focus.y+1.05);const got=clearCam(eye,want);got.y=Math.max(got.y,focus.y+0.85);const d=got.distanceTo(eye);if(d>bestD){bestD=d;best=got;}}return best;}
function inFight(){return guards.some(g=>!g.ko&&g.state==='alert'&&g.g.position.distanceTo(P.pos)<8);}
function startBlock(){if(!P.block)P.blockAt=performance.now();P.block=true;}
function doDodge(){if(!P.ground||P.grap||P.dodge>0)return;P.dodge=0.38;P.inv=Math.max(P.inv,0.32);const side=keys.KeyA||pad.state.lx<-0.3?-1:keys.KeyD||pad.state.lx>0.3?1:0;const fx=Math.sin(P.face),fz=Math.cos(P.face);P.vx=(-fz*side-fx)*7.2;P.vz=(fx*side-fz)*7.2;snd.sfx('dodge');}
function tdTarget(){if(P.grap||P.carry)return null;let best=null,bd=9,kind=null;const water=inPond(P.pos.x,P.pos.z)||inHarborWater(P.pos.x,P.pos.z);
  for(const g of guards){const wet=inPond(g.g.position.x,g.g.position.z)||inHarborWater(g.g.position.x,g.g.position.z);const k=killContext(P,g,{water:water&&wet,chain:chainT>0});if(!k)continue;const d=g.g.position.distanceTo(P.pos);if(d<bd){bd=d;best=g;kind=k;}}
  if(best)best._kill=kind;return best;}
let hitStop=0,shake=0;const INKC=new THREE.Color(0.04,0.04,0.09);
function showKill(kind){const info=killInfo(kind);const el=$('killfx');el.querySelector('b').textContent=info.kanji;el.querySelector('span').textContent=info.en;el.classList.add('on');killFxT=1.15;}
function doTakedown(g,kind){kind=kind||g._kill||'behind';g.ko=true;g.state='ko';g.susp=0;g.hp=0;g.zzT=0;g.hidden=false;g.carried=false;g.found=false;g.wind=0;g.cone.visible=false;g.fan.visible=false;g.q.visible=g.ex.visible=false;stats.kills++;snd.sfx('takedown');pad.rumble(0.82,0.48,260);showKill(kind);
  const u=ninja.userData;u.act='strike';u.actT=0;u.actDur=0.62;P.face=Math.atan2(g.g.position.x-P.pos.x,g.g.position.z-P.pos.z);
  hitStop=0.28;shake=0.52;gradePass.uniforms.hit.value=1;chainN=kind==='chain'?chainN+1:1;const nxt=chainN<3?guards.find(o=>!o.ko&&o!==g&&killContext(P,o,{chain:true})):null;cine={t:0,dur:nxt?0.34:Math.max(0.95,killInfo(kind).dur+0.28),g,a:P.face+1.05};camera.fov=32;camera.updateProjectionMatrix();chainT=chainN<3?2.15:0;if(nxt){const step=Math.min(1.35,Math.hypot(nxt.g.position.x-P.pos.x,nxt.g.position.z-P.pos.z)*0.42);P.pos.x+=(nxt.g.position.x-P.pos.x)/(Math.hypot(nxt.g.position.x-P.pos.x,nxt.g.position.z-P.pos.z)||1)*step;P.pos.z+=(nxt.g.position.z-P.pos.z)/(Math.hypot(nxt.g.position.x-P.pos.x,nxt.g.position.z-P.pos.z)||1)*step;collide(P.pos,0.4,1.6);P.face=Math.atan2(nxt.g.position.x-P.pos.x,nxt.g.position.z-P.pos.z);}
  const p=g.g.position;emit(p.x,p.y+1.3,p.z,28,INKC,4.2,2.2);emit(p.x,p.y+1.4,p.z,14,PETALC,3,2.6);}
function takedown(){const g=tdTarget();if(g){doTakedown(g,g._kill);return true;}if(!inFight()&&guards.some(o=>!o.ko&&o.g.position.distanceTo(P.pos)<4))toast(chainT>0?'Chain: strike the next unaware guard.':'Get closer — and sneak up from BEHIND!',1.2);return false;}
function slash(){const u=ninja.userData;if(u.act&&u.act!=='slash')return;u.act='slash';u.actT=0;u.actDur=0.46;P.combo=P.comboT>0?P.combo+1:1;P.comboT=0.72;snd.sfx('slash');
  let hit=null,bd=2.15;for(const g of guards){if(g.ko)continue;const d=Math.hypot(g.g.position.x-P.pos.x,g.g.position.z-P.pos.z);if(d>bd||Math.abs(g.g.position.y-P.pos.y)>1.6)continue;const fx=Math.sin(P.face),fz=Math.cos(P.face);const dx=g.g.position.x-P.pos.x,dz=g.g.position.z-P.pos.z;if(d>0.2&&(fx*dx+fz*dz)/d<0.15)continue;hit=g;bd=d;}
  if(!hit)return;hit.hp-=slashDamage(P.combo,hit.kind);hit.stun=0.28;hit.susp=1.05;hit.state='alert';hit.lastSeen.copy(P.pos);shake=Math.max(shake,0.22);pad.rumble(0.35,0.2,90);
  if(hit.hp<=0)doTakedown(hit,'behind');else toast((P.combo>1?'Combo '+P.combo+' · ':'')+(hit.spec.label||'Guard')+' reels.',0.8);}
function incoming(g){if(P.dodge>0||P.inv>0)return;if(P.block){const age=(performance.now()-P.blockAt)/1000;if(age<=parryWindow(g.kind)+0.05){g.stun=1.15;g.wind=0;snd.sfx('parry');pad.rumble(0.55,0.3,140);toast('Parry.',0.8);hitStop=0.12;return;}snd.sfx('block');pad.rumble(0.28,0.18,80);toast('Blocked.',0.6);return;}hurt(g);}
function bodyTarget(){if(P.carry)return P.carry;let best=null,bd=1.8;for(const g of guards){if(!g.ko||g.hidden||g.carried)continue;const d=g.g.position.distanceTo(P.pos);if(d<bd){bd=d;best=g;}}return best;}
function toggleCarry(){if(P.carry){const g=P.carry;g.carried=false;g.body.rotation.set(Math.PI/2,0,0);g.body.position.y=0.2;
    const dx=P.pos.x+Math.sin(P.face)*0.85,dz=P.pos.z+Math.cos(P.face)*0.85;g.g.position.set(dx,groundAt(dx,dz,P.pos.y+0.4),dz);g.g.rotation.y=P.face;
    g.g.traverse(o=>{if(o.isMesh)o.visible=true;});
    if(inCoverGrass(g.g.position.x,g.g.position.z)||inEngawa(g.g.position.x,g.g.position.z)||lightAt(g.g.position.x,g.g.position.y,g.g.position.z,lanterns,colliders,MOONDIR)<0.38){g.hidden=true;g.g.visible=false;toast('Body hidden. A patrol will not find it here.',1.5);}
    else toast('Body dropped in the open. Hide it in grass or shadow.',1.7);
    P.carry=null;snd.sfx('thunk');return;}
  const g=bodyTarget();if(!g){toast('No body to lift.',1);return;}g.carried=true;g.hidden=false;g.g.visible=true;P.carry=g;P.crouch=true;snd.sfx('hug');toast('Carrying the body. Drop it in grass or shadow.',1.8);}
function nearLantern(){let best=null,bd=1.7;for(const L of lanterns){if(L.userData.snuffed)continue;const d=Math.hypot(L.position.x-P.pos.x,L.position.z-P.pos.z);if(d<bd&&Math.abs((L.position.y||0)-P.pos.y)<2.4){bd=d;best=L;}}return best;}
function snuffNear(){const L=nearLantern();if(!L)return false;snuffLantern(L);snd.sfx('snuff');pad.rumble(0.18,0.12,70);return true;}
function whistle(){if(P.whistleT>0||mode!=='play')return;P.whistleT=1.4;snd.sfx('whistle');const x=P.pos.x+Math.sin(P.face)*7.5,z=P.pos.z+Math.cos(P.face)*7.5;let n=0;for(const g of guards){if(g.ko||g.state==='alert')continue;if(Math.hypot(g.g.position.x-x,g.g.position.z-z)<13||g.g.position.distanceTo(P.pos)<16){g.susp=Math.max(g.susp,0.48);g.lastSeen.set(x,0,z);g.invT=4.5;n++;}}toast(n?'口笛 · A guard turns toward the whistle.':'口笛 · The whistle fades into the street.',1.3);}
function throwCoin(){if(P.coins<=0){toast('No coins left.',1);return;}P.coins--;const x=P.pos.x+Math.sin(yaw)*6.2,z=P.pos.z+Math.cos(yaw)*6.2;snd.sfx('coin');let n=0;for(const g of guards){if(g.ko||g.state==='alert')continue;if(Math.hypot(g.g.position.x-x,g.g.position.z-z)<11){g.susp=Math.max(g.susp,0.44);g.lastSeen.set(x,0,z);g.invT=4;n++;}}toast(n?'銭 · The coin clinks and a guard looks over.':'銭 · The coin skitters away.',1.2);}
function interact(){if(takedown())return true;if(bodyTarget()||P.carry){toggleCarry();return true;}if(snuffNear())return true;return false;}
function attack(){if(standoffT>0){standoffT=0;toast('Steel is drawn.',0.8);}if(!interact())slash();}
const pebbles=[],pebM=T(0xa8a6b0),pebGeo=new THREE.IcosahedronGeometry(0.09,0);let pebLeft=5;
function throwPebble(){if(P.grap)return;if(pebLeft<=0){toast('Out of pebbles!',1);return;}pebLeft--;stats.pebbles++;const m=new THREE.Mesh(pebGeo,pebM);m.position.set(P.pos.x,P.pos.y+1.5,P.pos.z);
  const vel=new THREE.Vector3();camera.getWorldDirection(vel);vel.multiplyScalar(17);vel.y+=3.5;scene.add(m);pebbles.push({m,vel,t:0});
  const u=ninja.userData;u.act='throw';u.actT=0;u.actDur=0.4;P.face=Math.atan2(vel.x,vel.z);snd.sfx('jump');}
function updatePebbles(dt){for(let i=pebbles.length-1;i>=0;i--){const p=pebbles[i];p.t+=dt;p.vel.y-=22*dt;const q=p.m.position,py=q.y;q.addScaledVector(p.vel,dt);p.m.rotation.x+=dt*14;
    let hit=false;for(const c of colliders){if(q.x>c.minX&&q.x<c.maxX&&q.z>c.minZ&&q.z<c.maxZ&&q.y<topAt(c,q.x,q.z)&&q.y>c.bot){hit=true;break;}}
    if(hit){const back=p.vel.clone().setY(0).normalize();q.addScaledVector(back,-0.7);q.y=groundAt(q.x,q.z,py+0.5);}
    const gy=groundAt(q.x,q.z,py);if(q.y<=gy){q.y=gy;hit=true;}
    if(hit||p.t>4){scene.remove(p.m);pebbles.splice(i,1);pebbleLand(q.clone());}}}
function pebbleLand(q){emit(q.x,q.y,q.z,10,DUSTC,1.5,1.2);snd.sfx('thunk');let n=0;
  for(const g of guards){if(g.ko||g.state==='alert')continue;if(g.g.position.distanceTo(q)<12){g.susp=Math.max(g.susp,0.42);g.lastSeen.copy(q);g.lastSeen.y=0;g.invT=5;g.wait=0;n++;}}
  if(n)toast('Guard: "Hm? What was that noise?"',1.6);}
function groundAt(x,z,y,r0=0.35){let gy=0;for(const c of colliders){const r=c.h?0.05:r0;if(x>c.minX-r&&x<c.maxX+r&&z>c.minZ-r&&z<c.maxZ+r&&topAt(c,x,z)<=y+0.45&&topAt(c,x,z)>gy)gy=topAt(c,x,z);}return gy;}
function inEngawa(x,z){return engawas.some(e=>x>e.minX&&x<e.maxX&&z>e.minZ&&z<e.maxZ);}
function collide(p,r,h){for(const c of colliders){if(c.mission&&c.mission!==mission.id)continue;if(p.y>=topAt(c,p.x,p.z)-0.45||p.y+h<=c.bot)continue;
  if(P.crawl&&c.house&&p.y<0.55){const face=c.engawa||0;if(face<0&&p.x>c.maxX-0.72)continue;if(face>0&&p.x<c.minX+0.72)continue;}
  if(p.x>c.minX-r&&p.x<c.maxX+r&&p.z>c.minZ-r&&p.z<c.maxZ+r){const dx1=p.x-(c.minX-r),dx2=(c.maxX+r)-p.x,dz1=p.z-(c.minZ-r),dz2=(c.maxZ+r)-p.z,m=Math.min(dx1,dx2,dz1,dz2);
   if(m===dx1)p.x=c.minX-r;else if(m===dx2)p.x=c.maxX+r;else if(m===dz1)p.z=c.minZ-r;else p.z=c.maxZ+r;}}}
function canSee(g){tmp.copy(g.g.position);tmp.y+=g.kind==='dog'?0.7:1.6;const to=tmp2.copy(P.pos);to.y+=P.crawl?0.32:P.reed?0.28:P.crouch?0.6:1.2;to.sub(tmp);const dist=to.length();
  const grass=inCoverGrass(P.pos.x,P.pos.z),hug=!!P.hug;const vm=visMul(P.light,P.crouch||P.crawl,grass,hug,P.pos.y-g.g.position.y>2.5,{crawl:P.crawl,bush:P.bush,reed:P.reed,beam:P.beam,lean:!!P.lean});
  const spec=g.spec||kindOf('spear');const fov=Math.cos(THREE.MathUtils.degToRad(spec.fov));
  let range=spec.range*vm*difficulty.sight;if(g.roof)range*=P.pos.y>2.1?1.25:0.82;else if(P.pos.y-g.g.position.y>2.5)range*=g.kind==='dog'?0.85:0.6;
  if(P.crouch&&inPampas(P.pos.x,P.pos.z))range*=0.62;if(dist>range)return 0;const hz=Math.hypot(to.x,to.z)||1;if((Math.sin(g.dir)*to.x+Math.cos(g.dir)*to.z)/hz<fov&&dist>1.5)return 0;
  if(inSmoke(P.pos.x,P.pos.z)||inSmoke(g.g.position.x,g.g.position.z))return 0;
  ray.set(tmp,to.clone().normalize());ray.far=dist;if(ray.intersectObjects(missionSolids(),false).length)return 0;return (1-dist/range*0.6)*vm;}
function canSeeBody(g,body){if(!body.ko||body.hidden||body.carried||body===g)return 0;tmp.copy(g.g.position);tmp.y+=g.kind==='dog'?0.7:1.6;tmp2.copy(body.g.position);tmp2.y+=0.4;tmp2.sub(tmp);const dist=tmp2.length();
  const spec=g.spec||kindOf('spear');const fov=Math.cos(THREE.MathUtils.degToRad(spec.fov));
  if(dist>spec.range*0.85)return 0;const hz=Math.hypot(tmp2.x,tmp2.z)||1;if((Math.sin(g.dir)*tmp2.x+Math.cos(g.dir)*tmp2.z)/hz<fov&&dist>1.8)return 0;
  ray.set(tmp,tmp2.clone().normalize());ray.far=dist;if(ray.intersectObjects(missionSolids(),false).length)return 0;return 0.7;}
function hurt(g){if(P.inv>0)return;P.hp--;P.inv=2;shake=Math.max(shake,0.5);snd.sfx('hurt');pad.rumble(0.85,0.45,240);tmp.subVectors(P.pos,g.g.position).setY(0).normalize().multiplyScalar(4);P.pos.add(tmp);collide(P.pos,0.4,1.6);P.vy=5;P.ground=false;
  toast(P.hp>0?'Ouch! Poked by a spear!':'Captured! (They make you wash the dishes.)');if(P.hp<=0)finish(false);}
function updateGuards(dt){let maxS=0,anyAlert=false;P.grace=Math.max(0,(P.grace||0)-dt);const fanS=visMul(P.light,P.crouch||P.crawl,inCoverGrass(P.pos.x,P.pos.z),!!P.hug,false,{crawl:P.crawl,bush:P.bush,reed:P.reed,beam:P.beam,lean:!!P.lean});
  if(P.carry){const c=P.carry;c.g.visible=true;
    c.g.traverse(o=>{if(o.isMesh)o.visible=true;});
    const sx=Math.cos(P.face),sz=-Math.sin(P.face);
    c.g.position.set(P.pos.x+sx*0.55,P.pos.y+0.15,P.pos.z+sz*0.55);
    c.g.rotation.set(0,P.face,0);c.body.rotation.set(0.55,0,0.7);c.body.position.y=0;c.zz.visible=false;}
  for(const g of guards){if(g.ko){if(g.hidden){g.g.visible=false;g.fan.visible=false;continue;}if(g.carried){g.g.visible=true;g.fan.visible=false;g.zz.visible=false;g.cone.visible=false;continue;}g.g.visible=true;g.body.rotation.x=Math.min(g.body.rotation.x+dt*5,Math.PI/2);g.body.position.y=Math.min(g.body.position.y+dt,0.2);g.fan.visible=false;
      g.zzT=(g.zzT||0)+dt;const zk=(g.zzT*0.5)%1;g.zz.visible=g.zzT>0.6&&!g.carried;g.zz.position.set(Math.sin(g.zzT*2)*0.25,0.7+zk*0.9,0);g.zz.material.opacity=1-zk;continue;}
    const v=P.grace>0?0:canSee(g);let noise=0;tmp.subVectors(P.pos,g.g.position);const d=tmp.length();
    const spec=g.spec||kindOf('spear');
    const hear=hearRange(P.noise)*spec.hear*(g.kind==='dog'?difficulty.dog:1);if(P.grace<=0&&d<hear)noise=P.noise*(1-d/hear);
    let bodySeen=0,body=null;for(const b of guards){const s=canSeeBody(g,b);if(s>bodySeen){bodySeen=s;body=b;}}
    if(v||noise||bodySeen){g.susp+=dt*spec.rise*difficulty.rise*(v?(P.crouch?0.55:1.0)*(0.35+v):Math.max(noise,bodySeen*0.55));if(v||noise)g.lastSeen.copy(P.pos);else if(body)g.lastSeen.copy(body.g.position);g.lost=0;g.invT=bodySeen&&!v?5:0;if(bodySeen)g.search=null;}
    else{g.lost+=dt;if(g.invT>0){g.invT-=dt;g.susp=Math.max(g.susp,0.36);}else if(g.state!=='alert'||g.lost>5)g.susp-=dt*(g.state==='alert'?0.15:0.22);}
    if(body&&bodySeen&&g.g.position.distanceTo(body.g.position)<1.7&&g.state!=='alert'){g.susp=1.05;g.lastSeen.copy(body.g.position);if(!body.found){body.found=true;stats.bodiesFound=(stats.bodiesFound||0)+1;}toast(g.kind==='dog'?'The hound found a body!':'Guard: "A body! Someone is here!"',1.8);snd.sfx('huh');
      const rad=spreadRadius(g.kind);guards.forEach(o=>{if(!o.ko&&o!==g&&o.g.position.distanceTo(g.g.position)<rad){o.susp=Math.max(o.susp,0.62);o.lastSeen.copy(body.g.position);o.search=null;}});}
    g.susp=THREE.MathUtils.clamp(g.susp,0,1.2);const prev=g.state;
    if(g.susp>=1)g.state='alert';else if(g.state==='alert'&&g.susp<0.6)g.state='suspicious';else if(g.state!=='alert')g.state=g.susp>0.3?'suspicious':'patrol';
    if(prev!==g.state){if(g.state==='alert'){stats.alerts=(stats.alerts||0)+1;if(!guards.some(o=>o!==g&&!o.ko&&o.state==='alert')){stats.spotted++;if(standoffT<=0&&duelT<=0){standoffT=2.5;snd.mood='duel';snd.sfx('duel');toast('対峙 · Standoff. Draw steel, or slip into the grass.',1.8);}}snd.sfx(g.kind==='dog'?'crow':'alert');pad.rumble(0.35,0.55,180);if(standoffT<=0)toast(g.kind==='dog'?'The hound barks!':g.kind==='elite'||g.kind==='boss'?(g.spec.label||'Elite')+': "Show yourself."':'Guard: "'+SILLY_ALERT[(Math.random()*4)|0]+'"');shake=Math.max(shake,0.15);
        const rad=spreadRadius(g.kind);guards.forEach(o=>{if(!o.ko&&o!==g&&o.g.position.distanceTo(g.g.position)<rad){o.susp=Math.max(o.susp,0.7);o.lastSeen.copy(P.pos);o.search=null;}});}
      else if(g.state==='suspicious'&&prev==='patrol'){snd.sfx('huh');g.search=null;}
      else if(g.state==='patrol'&&prev==='suspicious'){g.search=null;toast(g.kind==='dog'?'The hound loses the scent.':'Guard: "'+SILLY_SEE[(Math.random()*4)|0]+'"',2);}}
    let target=null,speed=spec.walk,scan=false;
    if(g.state==='patrol'){const w=g.wps[g.wi];target=tmp.set(w[0],0,w[1]);
      if(g.wait>0){g.wait-=dt;speed=0;scan=true;}else if(Math.hypot(target.x-g.g.position.x,target.z-g.g.position.z)<0.4){g.wi=(g.wi+1)%g.wps.length;g.wait=1.2+Math.random()*1.3;speed=0;scan=true;}}
    else if(g.state==='suspicious'){
      const hunt=investigatePoint(g.kind,g.lastSeen,g.g.position);
      const at=Math.hypot(hunt.x-g.g.position.x,hunt.z-g.g.position.z);
      if(at>0.8&&!g.search){target=tmp.set(hunt.x,0,hunt.z);speed=spec.walk+(g.kind==='dog'?0.85:0.45);}
      else{if(!g.search)g.search=searchRing(g.lastSeen.x,g.lastSeen.z,g.kind==='dog'?5:4,g.kind==='elite'?4.2:3.2);const p=g.search[0];target=tmp.set(p[0],0,p[1]);speed=spec.walk;
        if(Math.hypot(target.x-g.g.position.x,target.z-g.g.position.z)<0.7){g.search.shift();speed=0;scan=true;if(!g.search.length)g.search=null;}}}
    else{target=tmp.copy(g.lost<5?P.pos:g.lastSeen);speed=spec.chase;anyAlert=true;g.wait=0;
      if(g.kind==='archer'&&g.lost<1.2){const dist=g.g.position.distanceTo(P.pos);if(dist>4.5&&dist<18){speed=0;if(g.shotCd<=0){g.shotCd=2.4;if(canSee(g)>0){incoming(g);toast(P.block||P.dodge>0?'The arrow is turned.':'An arrow finds you. Break the archer\'s line.',1.4);}else toast('The archer looses a shot into the dark.',1.1);}}else if(dist<=4.5)speed=spec.chase;}}
    const dx=target.x-g.g.position.x,dz=target.z-g.g.position.z,dl=Math.hypot(dx,dz);
    if(scan){if(g.baseDir==null){g.baseDir=g.dir;g.scanT=0;}g.scanT+=dt;g.dir=g.baseDir+Math.sin(g.scanT*1.4)*0.8;}
    else{g.baseDir=null;if(dl>0.05){const want=Math.atan2(dx,dz);let da=((want-g.dir+Math.PI*3)%(Math.PI*2))-Math.PI;g.dir+=THREE.MathUtils.clamp(da,-dt*(g.state==='alert'?8:2.5),dt*(g.state==='alert'?8:2.5));}}
    if(drops.some(d=>d.kind==='caltrop'&&Math.hypot(d.x-g.g.position.x,d.z-g.g.position.z)<1.1)){speed*=0.25;g.stun=Math.max(g.stun,0.4);}
    if(standoffT>0&&g.state==='alert'){speed=0;g.dir=Math.atan2(P.pos.x-g.g.position.x,P.pos.z-g.g.position.z);}
    if(!scan&&dl>(g.state==='alert'?1.0:0.3)&&speed>0){const s=Math.min(speed*dt,dl);const np=g.g.position.clone();np.x+=Math.sin(g.dir)*s;np.z+=Math.cos(g.dir)*s;np.y=g.y;collide(np,0.4,1.8);g.g.position.copy(np);}
    g.g.rotation.y=g.dir;g.body.position.y=Math.abs(Math.sin(performance.now()*0.008))*0.06*(speed>0&&!scan?1:0);
    if(g.kind==='archer')g.shotCd=Math.max(0,(g.shotCd||0)-dt);
    g.stun=Math.max(0,(g.stun||0)-dt);g.atkCd=Math.max(0,(g.atkCd||0)-dt);
    if(g.stun>0){speed=0;}
    else if(g.wind>0){g.wind-=dt;speed=0;if(g.wind<=0&&d<(g.kind==='dog'?1.35:1.85)&&Math.abs(P.pos.y-g.g.position.y)<1.6)incoming(g);}
    else if(standoffT<=0&&g.state==='alert'&&d<(g.kind==='dog'?1.2:1.55)&&Math.abs(P.pos.y-g.g.position.y)<1.6&&g.atkCd<=0){g.wind=attackWindup(g.kind);g.atkCd=g.kind==='elite'||g.kind==='boss'?0.95:1.2;}
    g.q.visible=g.state==='suspicious';g.ex.visible=g.state==='alert';
    const col=g.state==='alert'?0xff2a22:g.state==='suspicious'?0xffaa22:0xffe9a0;
    g.cone.material.color.set(col);g.cone.material.opacity=g.state==='patrol'?0.035:0.09;
    g.fan.visible=true;g.fan.material.uniforms.col.value.set(col);g.fan.material.uniforms.op.value=g.state==='patrol'?0.16:g.state==='suspicious'?0.28:0.36;
    g.fan.scale.setScalar(fanS*(g.spec.range/RANGE)*(P.pos.y-g.g.position.y>2.5?0.6:1));
    maxS=Math.max(maxS,g.susp);}
  if(difficulty.failAlert&&anyAlert&&P.grace<=0){alertHold+=dt;if(alertHold>difficulty.failAlert){toast('Master watch. The alarm held. Mission failed.',2);finish(false);}}else alertHold=Math.max(0,alertHold-dt*0.6);
  snd.alert=anyAlert?1:0;return maxS;}
function rankFor(s){const t=s.time,sp=s.spotted,k=s.kills;
  if(sp===0&&k===0)return['Ghost of the Pickle Jar','Nobody even knew you existed. Including your mom.'];
  if(sp===0&&k>=4)return['Silent Nap-Giver Supreme','Six guards, six naps. Very generous.'];
  if(sp===0)return['Shadow Noodle Grandmaster','Unseen, unheard, slightly smelling of soy sauce.'];
  if(sp<=2&&t<180)return['Respectable Night Raccoon','A few gasps were heard. Mostly yours.'];
  if(sp<=4)return['Apprentice Sock-Ninja','Sneaky-ish. In the way a marching band is sneaky.'];
  return['Loudest Ninja in the Prefecture','They will write songs about you. Bad ones.'];}
let outro=null;
function finish(won){if(mode==='outro'||mode==='outrocard'||mode==='end')return;mode='outro';ninja.userData.flipT=null;ninja.userData.act=null;ninja.userData.hip.rotation.x=0;tdRing.visible=false;outro={t:0,won,a:P.face+0.5};{const r=4.6;camera.position.set(P.pos.x+Math.sin(outro.a)*r,P.pos.y+1.7,P.pos.z+Math.cos(outro.a)*r);camLook.set(P.pos.x,P.pos.y+1,P.pos.z);}show('hud',0);document.exitPointerLock?.();snd.alert=0;snd.mood='explore';snd.sfx(won?'win':'caught');
  if(won)emit(P.pos.x,P.pos.y+1,P.pos.z,40,PETALC,3,3);}
function updateOutro(dt){const o=outro,u=ninja.userData;o.t+=dt;ninja.position.copy(P.pos);ninja.visible=true;const k=1-Math.exp(-dt*8),D=(ob,ax,v)=>{ob.rotation[ax]+=(v-ob.rotation[ax])*k;};
  D(u.knL,'x',o.won?0.3:1.6);D(u.knR,'x',o.won?0.3:1.4);D(u.torso,'x',0);D(u.torso,'y',0);D(u.elL,'x',-0.3);D(u.elR,'x',-0.2);if(o.won){const j=o.t<0.7?Math.sin(Math.PI*o.t/0.7):0;u.hip.position.y=0.78+j*0.7;u.hip.rotation.y=Math.min(1,o.t/0.7)*Math.PI*2;D(u.armR,'x',-3);D(u.armR,'z',0.2);D(u.armL,'x',-0.5);D(u.armL,'z',-0.7);
    D(u.legL,'x',o.t<0.7?-0.8:0);D(u.legR,'x',o.t<0.7?-0.3:0);D(u.hip,'x',0);if(o.t>0.7&&o.t-dt<=0.7)stepFx(P.pos.x,P.pos.y,P.pos.z,16);}
  else{D(u.hip,'x',0.9);u.hip.position.y+=(0.42-u.hip.position.y)*k;D(u.legL,'x',-1.5);D(u.legR,'x',-1.3);D(u.armL,'x',-0.2);D(u.armR,'x',-0.2);D(u.armL,'z',-0.4);D(u.armR,'z',0.4);D(u.head,'x',0.5);
    if(o.t>0.35&&o.t-dt<=0.35)stepFx(P.pos.x,P.pos.y,P.pos.z,14);}
  const a=o.a+o.t*0.45,r=4.6-Math.min(o.t,2)*0.5;camera.position.lerp(tmp.set(P.pos.x+Math.sin(a)*r,P.pos.y+1.7+o.t*0.3,P.pos.z+Math.cos(a)*r),1-Math.exp(-dt*4));camLook.lerp(tmp2.set(P.pos.x,P.pos.y+1,P.pos.z),1-Math.exp(-dt*6));camera.lookAt(camLook);
  if(o.t>2.6){showOutroCard(o.won);}}
function showOutroCard(won){mode='outrocard';const card=won?(mission.outro||{jp:mission.jp,en:mission.en,line:'The work is done.'}):{jp:'捕縛',en:'Taken',line:'The watch has you. The night keeps the objective.'};$('storyJp').textContent=card.jp;$('storyEn').textContent=card.en;$('cardline').textContent=card.line;$('storyGo').textContent=won?'See the rank':'Return';show('story',1);menuIx=0;}
function showEnd(won){
  mode='end';
  if($('storyGo'))$('storyGo').textContent='Continue';
  $('endTitle').textContent=won?'任務完了 · Mission complete':'任務失敗 · Mission failed';
  const rank=rankForMission(stats,won);const [r,sub]=[rank.jp+' · '+rank.en,rank.sub];
  $('rank').innerHTML=`Rank: <b>${r}</b><div style="font-size:16px;color:#4a3a2a;margin-top:4px">${sub}</div><div style="font-size:14px;margin-top:6px">${route.jp} · ${route.en} — ${route.line}</div>`;
  const m=Math.floor(stats.time/60),s=Math.floor(stats.time%60);
  $('stats').innerHTML='<tr><td>Stealth takedowns</td><td>'+stats.kills+'</td></tr><tr><td>Times spotted</td><td>'+stats.spotted+'</td></tr><tr><td>Bodies found</td><td>'+(stats.bodiesFound||0)+'</td></tr><tr><td>Pebbles thrown</td><td>'+stats.pebbles+'</td></tr><tr><td>Time</td><td>'+m+':'+String(s).padStart(2,'0')+'</td></tr><tr><td>Health left</td><td>'+'❤'.repeat(Math.max(0,P.hp))+'</td></tr><tr><td>'+(mission.item||'Scroll')+'</td><td>'+(hasScroll?'Secured':'Still missing')+'</td></tr>';
  const route=routeRank(routeTime,stats,won);const routeBonus=won&&stats.spotted===0&&route.used!=='roof'?400:won&&route.used==='water'?180:0;
  const sc=won?Math.max(0,Math.round(1000+stats.kills*150+(stats.spotted===0?1500:0)-stats.spotted*120+P.hp*150+Math.max(0,300-stats.time)*4+routeBonus)):0;
  const stars=won?(stats.spotted===0?3:stats.spotted<=2?2:1):0;const best=parseInt(localStorage.getItem('ms_best'))||0;const nb=sc>best;if(nb)localStorage.setItem('ms_best',sc);
  if(won)recordClear(progress,missionIx,rank.id,sc);
  $('score').innerHTML='<div class="stars">'+'★'.repeat(stars)+'<span class="dim">'+'★'.repeat(3-stars)+'</span></div><div>Score <b>'+sc.toLocaleString()+'</b>'+(nb&&sc>0?' <span class="nb">New best!</span>':' &nbsp;·&nbsp; Best '+Math.max(best,sc).toLocaleString())+'</div>'+(won?'<div class="tip">'+(stats.spotted?'Tip: never let a guard\'s sight fan touch you. Crouch in the tall grass for a clean unseen run.':'Flawless. The Grandmaster weeps pickle-scented tears of joy.')+'</div>':'<div class="tip">Tip: crouch (Shift) shrinks guards\' sight cones, and a pebble (middle-click / G) pulls them away.</div>');
  show('end',1);}

function inSmoke(x,z){return smokes.some(s=>Math.hypot(s.x-x,s.z-z)<s.r);}
function selectedTool(){return loadPick[toolIx]||loadPick[0]||'pebble';}
function paintMissions(){const box=$('missions');if(!box)return;box.innerHTML='';MISSIONS.forEach((m,i)=>{const b=document.createElement('button');b.type='button';b.className='mission'+(i>=progress.unlocked?' lock':'')+(i===missionIx?' on':'');b.textContent=(i>=progress.unlocked?'🔒 ':'')+m.jp+' · '+m.en+(progress.ranks[String(i)]?' · '+progress.ranks[String(i)]:'');b.onclick=()=>{if(i>=progress.unlocked){toast('Clear the previous mission first.',1.4);return;}missionIx=i;mission=m;paintMissions();$('title').querySelector('h3').textContent=m.jp+' · '+m.en;if($('brief'))$('brief').textContent=m.brief;};box.appendChild(b);});if($('brief')&&mission) $('brief').textContent=mission.brief;}
function paintLoadout(){const box=$('loadList');box.innerHTML='';LOADOUT_IDS.forEach(id=>{const t=TOOLS[id];const b=document.createElement('button');b.type='button';b.className='toolpick'+(loadPick.includes(id)?' on':'');b.textContent=t.jp+' · '+t.en;b.onclick=()=>{if(loadPick.includes(id))loadPick=loadPick.filter(x=>x!==id);else if(loadPick.length<3)loadPick.push(id);else toast('Three tools only.',1);if(!loadPick.length)loadPick=defaultLoadout();paintLoadout();};box.appendChild(b);});}
function openLoadout(){mission=MISSIONS[missionIx]||MISSIONS[0];mode='loadout';show('title',0);show('end',0);show('loadout',1);paintLoadout();menuIx=0;}
function openStory(step){storyStep=step;mode='story';const card=(mission.cards||[])[step]||{jp:mission.jp,en:mission.en,line:mission.brief};$('storyJp').textContent=card.jp;$('storyEn').textContent=card.en;$('cardline').textContent=card.line;if($('storyGo'))$('storyGo').textContent='Continue';show('loadout',0);show('title',0);show('story',1);menuIx=0;}
let difficulty=diffOf(localStorage.getItem('ms_diff')||'normal');
let hasKey=false, yardOpen=false, alertHold=0, routeTime={roof:0,ground:0,water:0};
const challengeBits=[];
function clearChallenge(){for(let i=colliders.length-1;i>=0;i--)if(colliders[i].challenge)colliders.splice(i,1);challengeBits.forEach(o=>scene.remove(o));challengeBits.length=0;restoreRoofs(colliders,roofMeshes);}
function addChallengeBox(x,z,w,d,h,bot=0){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),h>2.2?woodMat:crateM);m.position.set(x,bot+h/2,z);m.castShadow=true;scene.add(m);challengeBits.push(m);const c={minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,top:bot+h,bot,challenge:true,gate:bot<0.2};colliders.push(c);return c;}
function applyChallenge(){clearChallenge();hasKey=false;yardOpen=false;alertHold=0;routeTime={roof:0,ground:0,water:0};const lay=layoutOf(mission.id);cutRoofGaps(colliders,roofMeshes,lay.gaps);
  (lay.covers||[]).forEach(([x,z,w,d,h])=>addChallengeBox(x,z,w,d,h));
  const g=lay.gate, half=g.w/2, win=lay.window.w;
  addChallengeBox(g.x-half/2-win/2,g.z,half-win,g.d,g.h);
  addChallengeBox(g.x+half/2+win/2,g.z,half-win,g.d,g.h);
  const door=addChallengeBox(g.x,g.z,win+0.4,g.d+0.15,g.h);door.door=true;
  const lintel=addChallengeBox(lay.window.x,lay.window.z,win,g.d,Math.max(0.6,g.h-1.15),1.15);lintel.gate=false;lintel.window=true;
  const key=new THREE.Mesh(new THREE.OctahedronGeometry(0.22),new THREE.MeshBasicMaterial({color:new THREE.Color(2.2,1.7,0.45)}));key.position.set(lay.key.x,1.05,lay.key.z);scene.add(key);challengeBits.push(key);keyMesh=key;}
let keyMesh=null;
function setDifficulty(id){difficulty=diffOf(id);localStorage.setItem('ms_diff',difficulty.id);document.querySelectorAll('.diffpick').forEach(b=>b.classList.toggle('on',b.dataset.diff===difficulty.id));}
document.querySelectorAll('.diffpick').forEach(b=>b.onclick=()=>setDifficulty(b.dataset.diff));setDifficulty(difficulty.id);
function applyMission(){mission=MISSIONS[missionIx]||MISSIONS[0];
  guards.forEach((g,i)=>{const def=(mission.guards||[])[i];if(!def){g.g.visible=false;g.ko=true;g.fan.visible=false;return;}g.g.visible=true;g.ko=false;g.wps=def.wps;restyleGuard(g,def.kind);g.roof=!!def.roof;if(def.roof){const x=def.wps[0][0],z=def.wps[0][1];let top=0;for(const c of colliders){if(c.mission&&c.mission!==mission.id)continue;if(c.gapCut)continue;if(x>c.minX&&x<c.maxX&&z>c.minZ&&z<c.maxZ)top=Math.max(top,c.top||0);}g.y=top||4.2;g.g.position.set(x,g.y,z);}else{g.y=0;}});
  applyChallenge();
  colliders.forEach(c=>{if(c.mission==='castle')c.top=mission.id==='castle'?(c.wallH||5):0;if(c.mission==='harbor')c.top=mission.id==='harbor'?(c.wallH||2.7):0;if(c.mission==='temple')c.top=mission.id==='temple'?(c.wallH||3.3):0;});
  Object.entries(dress).forEach(([k,g])=>{g.visible=mission.id===k;});
  rain.visible=mission.weather==='rain';
  mistMat.uniforms.amt.value=mission.weather==='mist'?1.45:mission.weather==='rain'?1.2:mission.weather==='wind'?0.9:0.72;
  if(snd.ctx)snd.setWeather(mission.weather);
  scene.fog.density=mission.weather==='rain'?0.05:mission.weather==='mist'?0.046:mission.weather==='wind'?0.036:0.03;
  scene.fog.color.set(mission.id==='harbor'?0x0a121c:mission.id==='temple'?0x141c18:mission.id==='castle'?0x241410:0x070b14);
  mistMat.uniforms.fogC.value.copy(scene.fog.color);
  sky.material.uniforms.fogC.value.copy(scene.fog.color);
  sky.material.uniforms.mood.value.set(mission.id==='castle'?0x6a2418:mission.id==='temple'?0x3a4a40:mission.id==='harbor'?0x163044:0x1a2848);
  skyT=-99;
  if(mission.id==='castle')scene.fog.density=Math.max(scene.fog.density,0.036);if(mission.id==='temple')scene.fog.density=Math.max(scene.fog.density,0.044);
  paintGrass(mission.id);paintTrees(mission.id);
  ground.material.color.set(mission.id==='castle'?0x8a7358:mission.id==='temple'?0x6d7d68:mission.id==='harbor'?0x4e5c66:0x6d7d62);
  street.material.color.set(mission.id==='castle'?0x8a7a68:mission.id==='temple'?0x7d8278:mission.id==='harbor'?0x6a7380:0x8d8a84);
  const petalCol=mission.id==='castle'?0xd6453a:mission.id==='temple'?0xf4f1ea:mission.id==='harbor'?0xb7c6d4:0xf0a0b8;petals.material.uniforms.color.value.set(petalCol);
  petals.material.uniforms.size.value=mission.id==='harbor'?0.14:mission.weather==='wind'?0.26:0.22;
  petals.material.uniforms.fall.value=mission.weather==='clear'?0.85:1.15;
  guide.children.forEach(leaf=>leaf.material.color.set(mission.id==='castle'?0xe07048:mission.id==='temple'?0xf7f4ee:mission.id==='harbor'?0xd5e2ee:0xf0d7a4));
  if(mission.id==='castle'){moon.color.set(0xf0c8a0);hemi.color.set(0x5a3224);}else if(mission.id==='temple'){moon.color.set(0xd5e2f4);hemi.color.set(0x314840);}else if(mission.id==='harbor'){moon.color.set(0xb7c6dc);hemi.color.set(0x1e3040);}else{moon.color.set(0xc9d8f2);hemi.color.set(0x2a3d62);}
  if(scene.background&&scene.background.isColor)scene.background.copy(scene.fog.color);
  const titleH=$('title')&&$('title').querySelector('h3');if(titleH)titleH.textContent=mission.jp+' · '+mission.en;
  if($('brief'))$('brief').textContent=mission.brief;
  const ip=mission.itemPos||[0,null,PZ+4.6];
  itemBaseY=ip[1]==null?scrollEaveTop+0.8:ip[1];
  scroll.position.set(ip[0],itemBaseY,ip[2]);
  scrollLight.position.copy(scroll.position);}
function useTool(){if(P.grap)return;const id=selectedTool();if((ammo[id]||0)<=0){toast('No '+TOOLS[id].en+' left.',1);return;}
  if(id==='pebble'){throwPebble();ammo.pebble=pebLeft;return;}
  ammo[id]--;
  if(id==='caltrop'){const x=P.pos.x-Math.sin(P.face)*0.8,z=P.pos.z-Math.cos(P.face)*0.8;const m=new THREE.Group();for(let i=0;i<4;i++){const s=new THREE.Mesh(new THREE.OctahedronGeometry(0.11),T(0xb0b4bc));s.position.set(Math.cos(i*1.6)*0.22,0.1,Math.sin(i*1.6)*0.22);m.add(s);}m.position.set(x,0,z);scene.add(m);drops.push({kind:'caltrop',x,z,m,t:18});snd.sfx('thunk');toast('Caltrops scattered.',1);}
  else if(id==='smoke'){const cloud=new THREE.Group();for(let i=0;i<6;i++){const puff=new THREE.Mesh(new THREE.SphereGeometry(1.05+(i%3)*0.18,10,8),new THREE.MeshBasicMaterial({color:0xd5d8e0,transparent:true,opacity:0.28,depthWrite:false}));puff.position.set((i-2.5)*0.7,1.05+(i%2)*0.45,(i%3-1)*0.55);cloud.add(puff);}cloud.position.set(P.pos.x+Math.sin(P.face)*1.3,0,P.pos.z+Math.cos(P.face)*1.3);scene.add(cloud);smokes.push({x:cloud.position.x,z:cloud.position.z,r:4.6,t:5.5,m:cloud});emit(P.pos.x,P.pos.y+1,P.pos.z,36,new THREE.Color(0.82,0.84,0.9),1.6,1.3);guards.forEach(g=>{if(!g.ko&&g.g.position.distanceTo(P.pos)<8){g.susp=Math.min(g.susp,0.25);if(g.state==='alert')g.state='suspicious';}});if(standoffT>0)standoffT=0;snd.sfx('smoke');toast('Smoke. Break away.',1.2);}
  else if(id==='rice'){const x=P.pos.x+Math.sin(P.face)*1.1,z=P.pos.z+Math.cos(P.face)*1.1;const m=new THREE.Mesh(new THREE.SphereGeometry(0.2,8,6),T(0xf2efe4));m.position.set(x,0.18,z);scene.add(m);drops.push({kind:'rice',x,z,m,t:16,eat:0});snd.sfx('thunk');toast('Poisoned rice set down.',1.1);}
  else if(id==='decoy'){const x=P.pos.x+Math.sin(P.face)*1.2,z=P.pos.z+Math.cos(P.face)*1.2;const m=new THREE.Group();const bell=new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.2,0.34,8),T(0xd9b56a));bell.position.y=0.85;const cord=new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.02,0.9,5),T(0x2b1d18));cord.position.y=1.3;m.add(bell,cord);m.position.set(x,0,z);scene.add(m);drops.push({kind:'decoy',x,z,m,t:8,pulse:0});snd.sfx('chime');toast('The wind chime rings.',1.1);}
  else if(id==='star'||id==='kunai'){const m=new THREE.Mesh(new THREE.OctahedronGeometry(id==='kunai'?0.12:0.16),T(id==='kunai'?0xc5c0b4:0xdde3ea));m.position.set(P.pos.x,P.pos.y+1.4,P.pos.z);const vel=new THREE.Vector3();camera.getWorldDirection(vel);vel.multiplyScalar(id==='kunai'?18:22);scene.add(m);blades.push({m,vel,t:0,quiet:id==='kunai'});snd.sfx(id==='kunai'?'kunai':'star');const u=ninja.userData;u.act='throw';u.actT=0;u.actDur=0.35;}
  else if(id==='sticky'){const m=new THREE.Mesh(new THREE.SphereGeometry(0.16,8,6),T(0x3a2a22));m.position.set(P.pos.x,P.pos.y+1.3,P.pos.z);const vel=new THREE.Vector3();camera.getWorldDirection(vel);vel.multiplyScalar(14);scene.add(m);drops.push({kind:'sticky',x:m.position.x,z:m.position.z,m,vel,t:8,fuse:1.15,stuck:false});snd.sfx('thunk');toast('Sticky bomb thrown.',0.9);}
  else if(id==='coin'){ammo.coin=(ammo.coin||0)+1;throwCoin();}}
function updateTools(dt){for(let i=drops.length-1;i>=0;i--){const d=drops[i];d.t-=dt;if(d.kind==='decoy'){d.pulse-=dt;if(d.pulse<=0){d.pulse=1.4;snd.sfx('chime');for(const g of guards){if(g.ko||g.state==='alert')continue;if(Math.hypot(g.g.position.x-d.x,g.g.position.z-d.z)<14){g.susp=Math.max(g.susp,0.45);g.lastSeen.set(d.x,0,d.z);g.invT=4;}}}}
    if(d.kind==='rice'){for(const g of guards){if(g.ko||g.kind==='elite'||g.kind==='boss')continue;const dist=Math.hypot(g.g.position.x-d.x,g.g.position.z-d.z);if(dist<10&&g.state!=='alert'){g.susp=Math.max(g.susp,0.4);g.lastSeen.set(d.x,0,d.z);g.invT=3;}if(dist<1.1){d.eat=(d.eat||0)+dt;if(d.eat>1.1){g.ko=true;g.state='ko';g.hp=0;g.cone.visible=false;g.fan.visible=false;stats.kills++;toast(g.kind==='dog'?'The hound ate the rice and dropped.':'The guard ate the rice and dropped.',1.4);d.t=0;}}}}
    if(d.kind==='sticky'){if(!d.stuck){d.vel.y-=10*dt;d.m.position.addScaledVector(d.vel,dt);d.x=d.m.position.x;d.z=d.m.position.z;if(d.m.position.y<=0.18){d.m.position.y=0.18;d.stuck=true;}}d.fuse-=dt;if(d.fuse<=0){snd.sfx('smoke');pad.rumble(0.45,0.3,160);emit(d.x,0.6,d.z,22,new THREE.Color(1.2,0.7,0.3),2.4,1.4);for(const g of guards){if(g.ko)continue;if(Math.hypot(g.g.position.x-d.x,g.g.position.z-d.z)<3.4){g.stun=1.6;g.wind=0;g.susp=Math.max(g.susp,0.55);g.hp-=1;if(g.hp<=0){g.ko=true;g.state='ko';g.cone.visible=false;g.fan.visible=false;stats.kills++;}}}toast('The sticky bomb bursts.',1);d.t=0;}}
    if(d.t<=0){if(d.m)scene.remove(d.m);drops.splice(i,1);}}
  for(let i=smokes.length-1;i>=0;i--){const s=smokes[i];s.t-=dt;if(s.m){s.m.traverse(o=>{if(o.material&&o.material.opacity!=null)o.material.opacity=Math.max(0,s.t/5.5)*0.28;});s.m.scale.setScalar(1+(5.5-s.t)*0.05);}if(s.t<=0){if(s.m)scene.remove(s.m);smokes.splice(i,1);}}
  for(let i=blades.length-1;i>=0;i--){const s=blades[i];s.t+=dt;s.vel.y-=8*dt;s.m.position.addScaledVector(s.vel,dt);s.m.rotation.z+=dt*16;let hit=false;for(const g of guards){if(g.ko)continue;if(g.g.position.distanceTo(s.m.position)<1.1){g.hp-=1;if(s.quiet){g.susp=Math.max(g.susp,0.45);g.lastSeen.copy(P.pos);}else{g.susp=1.05;g.state='alert';g.lastSeen.copy(P.pos);}hit=true;if(g.hp<=0){g.ko=true;g.state='ko';g.cone.visible=false;g.fan.visible=false;stats.kills++;toast((g.spec.label||'Guard')+(s.quiet?' falls to the kunai.':' falls to the shuriken.'),1.1);}break;}}
    if(hit||s.t>2.2||s.m.position.y<0){scene.remove(s.m);blades.splice(i,1);}}
  if(rain.visible){rain.position.set(P.pos.x,0,P.pos.z);const a=rain.geometry.attributes.position;const gust=Math.pow(Math.max(0,Math.sin(performance.now()*0.00023+1.1)),4);for(let i=0;i<rainN;i++){a.array[i*3+1]-=dt*(26+gust*10);a.array[i*3]+=dt*(6.4+gust*8);a.array[i*3+2]+=dt*(1.2+gust*3);if(a.array[i*3+1]<0){a.array[i*3+1]=14+Math.random()*5;a.array[i*3]=(Math.random()-0.5)*52;a.array[i*3+2]=(Math.random()-0.5)*52;}}a.needsUpdate=true;rain.material.size=quality==='low'?0.85:1.35;rain.material.opacity=quality==='low'?0.78:1;}}
function cycleArrow(){arrowIx=(arrowIx+1)%ARROWS.length;const a=ARROWS[arrowIx];toast(a.jp+' · '+a.en+' · '+bowAmmo,1);}
function snuffLantern(L){if(!L||L.userData.snuffed)return;L.userData.snuffed=true;L.power=0;L.userData.power=0;if(L.userData.lamp)L.userData.lamp.intensity=0;if(L.userData.paper)L.userData.paper.material=lanternDark;L.traverse(o=>{if(o.isMesh&&o.material&&o.material.emissive)o.material.emissive.setHex(0x000000);if(o.isMesh&&o.material===toroGlow)o.material=stoneM;});toast('The lantern goes dark.',1);}
function releaseArrow(){if(!drawing)return;drawing=false;const power=drawPower(bowHeld);bowHeld=0;bowDraw=0;if(bowAmmo<=0){toast('No arrows left.',1);return;}bowAmmo--;
  const kind=ARROWS[arrowIx].id;const m=new THREE.Group();const shaft=new THREE.Mesh(new THREE.CylinderGeometry(0.012,0.012,0.72,5),T(kind==='fire'?0xc45a28:kind==='rope'?0xc9b48a:0xd8d2c4));shaft.rotation.x=Math.PI/2;m.add(shaft);
  const dir=new THREE.Vector3();camera.getWorldDirection(dir);const spread=(1-power)*0.045;dir.x+=(Math.random()-0.5)*spread;dir.y+=(Math.random()-0.5)*spread;dir.z+=(Math.random()-0.5)*spread;dir.normalize();
  m.position.set(P.pos.x,P.pos.y+1.35,P.pos.z);scene.add(m);const speed=16+power*22;arrows.push({m,vel:dir.multiplyScalar(speed),kind,power,stuck:false,t:0});
  snd.sfx(kind==='noise'?'chime':'star');pad.rumble(0.2+power*0.25,0.15,70);const u=ninja.userData;u.act='throw';u.actT=0;u.actDur=0.28;}
function updateBow(dt){
  const wantAim=(aiming||mouseAim)&&mode==='play'&&!P.grap?1:0;bowAim+=(wantAim-bowAim)*Math.min(1,dt*10);
  const hold=wantAim&&(mouseDraw||pad.state.down.use||keys.KeyF&&false);
  if(wantAim&&(mouseDraw||pad.state.down.use)){drawing=true;bowHeld=Math.min(1.2,bowHeld+dt);bowDraw=drawPower(bowHeld);}
  else if(drawing&&!mouseDraw&&!pad.state.down.use)releaseArrow();
  if(!wantAim&&drawing){drawing=false;bowHeld=0;bowDraw=0;}
  bowMesh.visible=bowAim>0.2;if(bowMesh.visible){const hand=playerLeftHand(ninja);if(hand)bowMesh.position.copy(hand);else bowMesh.position.set(P.pos.x,P.pos.y+1.15,P.pos.z);bowMesh.rotation.y=P.face;}
  if($('bowRet'))$('bowRet').classList.toggle('hidden',bowAim<0.35);
  for(let i=arrows.length-1;i>=0;i--){const a=arrows[i];a.t+=dt;
    if(!a.stuck){a.vel.y-=14*dt;a.m.position.addScaledVector(a.vel,dt);a.m.lookAt(a.m.position.clone().add(a.vel));
      let hit=false;
      for(const g of guards){if(g.ko)continue;const head=g.g.position.clone();head.y+=g.kind==='dog'?0.7:1.55;if(a.m.position.distanceTo(head)<0.42||a.m.position.distanceTo(g.g.position.clone().setY(g.g.position.y+1))<0.7){
        const headshot=a.m.position.distanceTo(head)<0.48;hit=true;
        if(a.kind==='silent'&&headshot&&g.state!=='alert'){g.ko=true;g.state='ko';g.hp=0;g.cone.visible=false;g.fan.visible=false;stats.kills++;toast('音無し · Silent shot.',1);}
        else{g.hp-=a.kind==='fire'?2:1;g.susp=a.kind==='silent'?Math.max(g.susp,0.4):1.05;if(a.kind!=='silent'){g.state='alert';g.lastSeen.copy(P.pos);}if(g.hp<=0){g.ko=true;g.state='ko';g.cone.visible=false;g.fan.visible=false;stats.kills++;}toast((g.spec.label||'Guard')+' is hit.',0.9);}
        break;}}
      if(!hit){for(const L of lanterns){if(L.userData.snuffed)continue;if(a.m.position.distanceTo(L.position)<0.7){snuffLantern(L);hit=true;break;}}}
      const gy=groundAt(a.m.position.x,a.m.position.z,a.m.position.y+0.2);
      if(hit||a.m.position.y<=gy+0.05||a.t>3.2){a.stuck=true;a.m.position.y=Math.max(a.m.position.y,gy+0.04);
        if(a.kind==='rope'){ropeHooks.push(a.m.position.clone());toast('縄矢 · Rope set. Grapple to it.',1.2);}
        if(a.kind==='noise'){for(const g of guards){if(g.ko)continue;if(g.g.position.distanceTo(a.m.position)<16){g.susp=Math.max(g.susp,0.55);g.lastSeen.copy(a.m.position);g.state=g.state==='alert'?'alert':'suspicious';}}snd.sfx('huh');}
        if(a.kind==='fire'){emit(a.m.position.x,a.m.position.y,a.m.position.z,16,new THREE.Color(1.4,0.55,0.15),1.6,1.1);for(const g of guards){if(!g.ko&&g.g.position.distanceTo(a.m.position)<2.2){g.hp-=1;g.state='alert';if(g.hp<=0){g.ko=true;g.state='ko';stats.kills++;}}}}
      }
    } else if(Math.hypot(a.m.position.x-P.pos.x,a.m.position.z-P.pos.z)<1.3&&Math.abs(a.m.position.y-P.pos.y)<1.6){scene.remove(a.m);arrows.splice(i,1);bowAmmo=Math.min(8,bowAmmo+1);toast('Arrow recovered. '+bowAmmo,0.8);}
  }
}
paintMissions();applyMission();
document.querySelectorAll('.filmb').forEach(()=>{});
if(snd.ctx)snd.setWeather(mission.weather);

// ---------- loop ----------
const clock=new THREE.Clock();const camDes=new THREE.Vector3(),camLook=new THREE.Vector3();let mxS0=0,camFrac=1,ninjaA=1;const camRig=createCameraRig();
const flyPath=new THREE.CatmullRomCurve3([[0,12,30],[3,5,0],[-1,6,-24],[2,9,-48],[-2,7,-72],[-14,9,-96],[-22,7,-112],[-6,14,-128],[18,22,-104],[24,30,-60],[16,18,-10],[8,11,18]].map(a=>new THREE.Vector3(...a)),true,'catmullrom',0.4);
let titleSnap=true;function titleCam(dt){lt+=Math.min(dt,0.25);const u=(lt/75)%1,pos=flyPath.getPointAt(u),ahead=flyPath.getPointAt((u+0.02)%1).sub(pos).normalize();
  ahead.y=0;ahead.normalize();const want=ahead.multiplyScalar(0.4).add(tmp2.set(MOONDIR.x,0,MOONDIR.z).normalize().multiplyScalar(0.6)).normalize();want.y=0.06;
  titleSnap=false;camera.position.copy(pos);camLook.copy(pos).addScaledVector(want,12);camera.lookAt(camLook);
  moon.target.position.set(Math.round(camera.position.x/4)*4,0,Math.round(camera.position.z/4)*4-25);moon.position.copy(moon.target.position).addScaledVector(MOONDIR,120);}
function updateGuide(){const tgt=hasScroll?tmp.set(0,1.1,9):tmp.copy(scroll.position);const now=performance.now()*0.001;guide.visible=mode==='play';const dx=tgt.x-P.pos.x,dz=tgt.z-P.pos.z,len=Math.hypot(dx,dz)||1,nx=dx/len,nz=dz/len;guide.children.forEach((leaf,i)=>{const u=(now*0.16+i/guide.children.length)%1;const dist=2.4+u*11.2;leaf.position.set(P.pos.x+nx*dist+Math.sin(now*1.7+leaf.userData.ph)*0.95,P.pos.y+1.18+Math.sin(now*2.4+i)*0.32,P.pos.z+nz*dist+Math.cos(now*1.3+leaf.userData.ph)*0.7);leaf.rotation.set(0.35+Math.sin(now+i)*0.35,Math.atan2(nx,nz)+now*0.35,0.25);leaf.material.opacity=0.28+0.62*(1-u);});}
function update(dt){stats.time+=dt;P.inv=Math.max(0,P.inv-dt);P.dodge=Math.max(0,P.dodge-dt);P.comboT=Math.max(0,P.comboT-dt);chainT=Math.max(0,chainT-dt);if(chainT<=0)chainN=0;listenT=Math.max(0,listenT-dt);if(killFxT>0){killFxT-=dt;if(killFxT<=0)$('killfx').classList.remove('on');}if(keys.KeyR)startBlock();const gp=pad.state;
  const listening=(keys.Tab||gp.down.l3)&&listenLeft>0;if(listening){listenT=0.3;listenLeft=Math.max(0,listenLeft-dt);}else if(!keys.Tab&&!gp.down.l3)listenLeft=Math.min(3.4,listenLeft+dt*0.55);$('hud').classList.toggle('listen',listening);
  if(standoffT>0){standoffT-=dt;if(P.crouch&&inCoverGrass(P.pos.x,P.pos.z)){standoffT=0;guards.forEach(g=>{if(!g.ko&&g.state==='alert'){g.state='suspicious';g.susp=0.52;}});toast('You slip back into the grass.',1.2);}else if(standoffT<=0)toast('The standoff breaks.',1);}
  updateGuide();
  const shift=keys.ShiftLeft||keys.ShiftRight;
  P.crouch=!!(shift||stickCrouch||(gp.using&&gp.sneak)||P.carry||P.crawl);
  if(gp.using&&!gp.sneak&&!stickCrouch&&!shift&&gp.mag>=0.55)P.crouch=!!(P.carry||P.crawl);
  if(P.crawl)P.crouch=true;
  if(P.mantle){if(updateMantle(dt,P)){snd.sfx('land');yaw=P.face;pitch=0.2;camRig.arm=Math.max(camRig.arm,camDist);camRig.armVel=0;}}
  else if(P.hook){const hooked=updateGrapple(dt,P,hookRig,{sfx:(n)=>snd.sfx(n),spark:(p)=>{emit(p.x,p.y,p.z,16,new THREE.Color(1.4,1.05,0.45),3.2,1.6);shake=Math.max(shake,0.18);},rumble:(a,b,c)=>pad.rumble(a,b,c),hand:playerRightHand(ninja),hip:playerHip(ninja)});if(hooked==='done'){yaw=P.face;pitch=0.2;camRig.arm=Math.max(camRig.arm,camDist);camRig.armVel=0;}}
  else if(P.ledge){const shim=(keys.KeyD||pad.state.lx>0.28?1:0)-(keys.KeyA||pad.state.lx<-0.28?1:0);if(shim){const tx=-P.ledge.nz,tz=P.ledge.nx;P.ledge.hang.x+=tx*shim*1.35*dt;P.ledge.hang.z+=tz*shim*1.35*dt;P.ledge.stand.x+=tx*shim*1.35*dt;P.ledge.stand.z+=tz*shim*1.35*dt;P.ledge.point.x+=tx*shim*1.35*dt;P.ledge.point.z+=tz*shim*1.35*dt;}
    P.pos.lerp(P.ledge.hang,Math.min(1,dt*10));P.vy=0;P.vx=0;P.vz=0;P.ground=false;P.face=Math.atan2(-P.ledge.nx,-P.ledge.nz);yaw=P.face;if(keys.KeyS||pad.state.ly>0.55){doDrop();}else if(keys.KeyW||pad.state.ly<-0.4){beginMantle(P,P.ledge);}}
  else if(P.grap){P.grap=null;}
  else{let f=(keys.KeyW?1:0)-(keys.KeyS?1:0),s=(keys.KeyD?1:0)-(keys.KeyA?1:0);
    if(gp.using&&gp.mag>0){f=-gp.ly;s=gp.lx;}
    const wade=(inPond(P.pos.x,P.pos.z)||inHarborWater(P.pos.x,P.pos.z))&&P.pos.y<0.3;const analog=gp.using&&gp.mag>0?Math.max(0.28,gp.mag):1;
    const wall=P.ground&&!P.grap?wallNear(P.pos,colliders):null;
    P.hug=wall&&(P.crouch||keys.KeyZ||gp.down.lock)?wall:null;
    const peek=P.hug?cornerPeek(P.hug,P.pos,colliders):null;P.peek=peek?peek.side:0;
    P.lean=0;if(P.hug&&peek){const leanIn=(keys.KeyQ?-1:0)+(keys.KeyE&&!grappleTarget()?1:0)+(gp.using&&Math.abs(gp.lx)>0.45?Math.sign(gp.lx):0);if(leanIn)P.lean=Math.sign(leanIn||peek.side);}
    let sp=(P.crawl?0.92:P.crouch?1.55:6.5)*(wade?0.45:1)*(P.carry?0.55:1)*(P.hug?0.55:1)*(P.block?0.42:1)*analog;
    P.vx=P.vx||0;P.vz=P.vz||0;
    if(duelT>0){f=0;s=0;}
    if(f||s){const fx=Math.sin(yaw),fz=Math.cos(yaw);let mx=fx*f-fz*s,mz=fz*f+fx*s;const l=Math.hypot(mx,mz);mx/=l;mz/=l;
      if(P.hug){const tx=-P.hug.nz,tz=P.hug.nx;const slide=mx*tx+mz*tz;mx=tx*slide;mz=tz*slide;P.face=Math.atan2(-P.hug.nx,-P.hug.nz);}
      const acc=P.ground?(P.crouch?14:18):6;P.vx+=(mx*sp-P.vx)*Math.min(1,acc*dt);P.vz+=(mz*sp-P.vz)*Math.min(1,acc*dt);
      if(!P.hug)P.face=Math.atan2(P.vx,P.vz);}
    else{const dec=P.ground?12:1.8;P.vx*=Math.exp(-dec*dt);P.vz*=Math.exp(-dec*dt);}
    P.pos.x+=P.vx*dt;P.pos.z+=P.vz*dt;
    collide(P.pos,P.crawl?0.34:0.4,P.crawl?0.52:P.crouch?1:1.6);
    if(P.hug){const w2=wallNear(P.pos,colliders,0.9);if(w2){P.hug=w2;P.pos.x=w2.x+w2.nx*0.5;P.pos.z=w2.z+w2.nz*0.5;}else{const wrap=wallNear(P.pos,colliders,1.15);if(wrap){P.hug=wrap;P.pos.x=wrap.x+wrap.nx*0.5;P.pos.z=wrap.z+wrap.nz*0.5;snd.sfx('hug');}}
      if(P.lean&&P.hug){const tx=-P.hug.nz,tz=P.hug.nx;P.pos.x+=tx*P.lean*0.42+P.hug.nx*0.12;P.pos.z+=tz*P.lean*0.42+P.hug.nz*0.12;}}
    if(!P.ground)P.airY=Math.max(P.airY||P.pos.y,P.pos.y);
    P.vy-=22*dt;P.pos.y+=P.vy*dt;const gy=groundAt(P.pos.x,P.pos.z,P.pos.y-P.vy*dt);
    const landed=!P.wasGround&&P.pos.y<=gy;if(P.pos.y<=gy){P.pos.y=gy;P.vy=0;P.ground=true;}else P.ground=P.pos.y-gy<0.05;
    if(!P.ground){const ledge=findLedge(P,colliders,mission.id);if(ledge){P.ledge=ledge;P.vy=0;P.vx=0;P.vz=0;P.face=Math.atan2(-ledge.nx,-ledge.nz);yaw=P.face;snd.sfx('hug');toast('Grabbed the ledge. Jump or press forward to mantle.',1.1);}}
    if(landed){const drop=(P.airY||P.pos.y)-gy;P.airY=0;if(drop>2.3&&!P.crouch){P.roll=0.56;P.landT=0.2;snd.sfx('roll');pad.rumble(0.28,0.18,90);P.vx+=Math.sin(P.face)*2.4;P.vz+=Math.cos(P.face)*2.4;}else{P.landT=0.28;snd.sfx(P.crouch?'stepSoft':'land');if(!P.crouch)pad.rumble(0.12,0.08,50);}}
    P.wasGround=P.ground;}
  P.roll=Math.max(0,(P.roll||0)-dt);
  P.ledgeCool=Math.max(0,(P.ledgeCool||0)-dt);
  P.landT=Math.max(0,(P.landT||0)-dt);
  P.camSettle=Math.max(0,(P.camSettle||0)-dt);
  if(P.camSettle>0){pitch+=(0.18-pitch)*Math.min(1,dt*4.5);camRig.arm+=(Math.max(camDist,4.6)-camRig.arm)*Math.min(1,dt*8);}
  if(!P.hook&&!P.ledge&&!P.mantle&&P.pos.y>1.5&&camRig.arm<camDist*0.72){camRig.arm+=(camDist-camRig.arm)*Math.min(1,dt*3.4);}
  const spd=Math.hypot(P.vx||0,P.vz||0);const wet=(inPond(P.pos.x,P.pos.z)||inHarborWater(P.pos.x,P.pos.z))&&P.pos.y<0.3;
  P.grass=inCoverGrass(P.pos.x,P.pos.z);P.bush=treePos.some(tp=>Math.hypot(P.pos.x-tp[0],P.pos.z-tp[2])<2.1);
  P.reed=wet&&(P.crouch||P.crawl)&&(P.breath??8)>0;
  if(P.reed){P.breath=Math.max(0,(P.breath??8)-dt);if(P.breath<=0){P.crouch=false;P.crawl=false;stickCrouch=false;P.reed=false;toast('息 · Breath spent. You have to surface.',1.3);snd.sfx('stepSoft');}}
  else P.breath=Math.min(8,(P.breath??8)+dt*1.6);
  P.beam=hideBeams.some(b=>P.pos.x>b.minX-0.15&&P.pos.x<b.maxX+0.15&&P.pos.z>b.minZ&&P.pos.z<b.maxZ&&Math.abs(P.pos.y-b.top)<0.28)&&(P.crouch||P.crawl);
  P.surface=surfaceAt(P.pos.x,P.pos.z,P.pos.y,{water:wet,grass:P.grass,wood:inEngawa(P.pos.x,P.pos.z)||P.pos.y>1.2,tatami:false});
  P.noise=noiseOf(spd,P.crouch,P.ground,P.landT>0,wet,!!P.hug,P.surface,P.crawl);
  P.light=lightAt(P.pos.x,P.pos.y,P.pos.z,lanterns,colliders,MOONDIR);
  if(P.whistleT>0)P.whistleT-=dt;
  // ninja visuals
  let da=((P.face-ninja.rotation.y+Math.PI*3)%(Math.PI*2))-Math.PI;const turnRate=P.ground?(P.crouch?7:10):5.5;const step=THREE.MathUtils.clamp(da,-turnRate*dt,turnRate*dt);ninja.rotation.y+=step;nTurn=da;ninja.rotation.z+=(THREE.MathUtils.clamp(-da*0.55,-0.32,0.32)*Math.min(1,nSpeed/6)*(P.ground?1:0)-ninja.rotation.z)*Math.min(1,dt*7);
  ninja.position.copy(P.pos);if(inPond(P.pos.x,P.pos.z,-0.3)&&P.pos.y<0.3)ninja.position.y-=P.reed?0.78:0.38;
  reedM.visible=!!P.reed;if(P.reed){reedM.position.set(P.pos.x+Math.sin(P.face)*0.12,P.pos.y+0.42,P.pos.z+Math.cos(P.face)*0.12);reedM.rotation.z=Math.sin(performance.now()*0.004)*0.08;}if(P.roll>0)ninja.position.y+=Math.sin((1-P.roll/0.56)*Math.PI)*0.16;ninja.rotation.x=(!ninja.userData.hero&&P.roll>0)?Math.sin((1-P.roll/0.56)*Math.PI)*1.05:(!ninja.userData.hero&&P.crawl?0.7:0);animateNinja(dt);if(P.hook)syncGrappleHand(P,hookRig,playerRightHand(ninja),playerHip(ninja));ninja.visible=!(P.inv>0&&Math.floor(P.inv*10)%2);
  // camera
  const grappling=!!(P.hook||P.ledge||P.mantle);const cd=camDist*(P.crawl?0.7:P.crouch?0.82:1)*(P.hug?0.92:1)*(P.carry?1.2:1)*(bowAim>0.2?0.62:1)*(grappling?1.28:1);const bob=P.ground&&!P.crouch?Math.sin(performance.now()*0.012)*Math.min(1,nSpeed/6.2)*0.028:0;const peekX=P.hug&&P.peek?P.peek*0.55:0;const hugLift=P.hug?0.55:0;if(P.hug){const nx=P.hug.nx,nz=P.hug.nz,tx=-nz,tz=nx;const along=Math.sin(yaw)*tx+Math.cos(yaw)*tz;const back=along>=0?-1:1;const lean=P.lean||0;camDes.set(P.pos.x+nx*2.55+tx*back*1.55+tx*((P.peek||0)*0.7+lean*0.85),P.pos.y+(P.crawl?1.35:2.28)+hugLift*0.2,P.pos.z+nz*2.55+tz*back*1.55+tz*((P.peek||0)*0.7+lean*0.85));}else camDes.set(P.pos.x-Math.sin(yaw)*Math.cos(pitch)*cd+Math.cos(yaw)*(peekX+bowAim*0.55),P.pos.y+(P.crawl?1.2:1.9)+Math.sin(pitch)*cd+bob,P.pos.z-Math.cos(yaw)*Math.cos(pitch)*cd-Math.sin(yaw)*(peekX+bowAim*0.55));
  let parkLook=null;
  if(grappling){const shot=placeParkourCam(P,colliders,mission.id);camDes.copy(shot.pos);parkLook=shot.look;}
  else if(P.pos.y>1.5||P.camSettle>0)camDes.y=Math.max(camDes.y,P.pos.y+2.15);
  {const h=new THREE.Vector3(P.pos.x,P.pos.y+(P.crouch?1.15:1.55),P.pos.z);camDes.y=Math.max(camDes.y,P.pos.y+(P.pos.y>1.2?1.05:1.05));const direct=sphereSweep(h,camDes,colliders,mission.id,0.36);const jammed=direct.hit||insideSolid(camDes,colliders,mission.id,0.3)||Math.hypot(camDes.x-h.x,camDes.z-h.z)<1.15;const view=jammed?clearView(h,camDes,colliders,mission.id):{pos:camDes.clone(),dist:direct.dist,want:h.distanceTo(camDes)};const arm=stepArm(camRig,dt,view.dist,grappling?1.85:(P.pos.y>1.5?1.2:0.72));const dir=view.pos.clone().sub(h);const span=Math.max(0.2,dir.length());camDes.copy(h).addScaledVector(dir.multiplyScalar(1/span),Math.min(arm,view.dist));camDes.copy(keepFramed(camDes,h,yaw,colliders,mission.id));if(!grappling&&P.pos.y>1.5&&!insideSolid(camDes,colliders,mission.id,0.28))camDes.y=Math.max(camDes.y,P.pos.y+1.7);if(grappling&&Math.hypot(camDes.x-P.pos.x,camDes.z-P.pos.z)<1.7){const shot=parkourShot(P);const away=shot.pos.clone().sub(h);away.y=0;if(away.lengthSq()>0.01){away.normalize();camDes.x=P.pos.x+away.x*2.15;camDes.z=P.pos.z+away.z*2.15;camDes.y=Math.max(camDes.y,P.pos.y+1.35);if(insideSolid(camDes,colliders,mission.id,0.28)){camDes.x=P.pos.x-away.x*2.15;camDes.z=P.pos.z-away.z*2.15;}}}camFrac=THREE.MathUtils.clamp(arm/Math.max(0.2,view.want),0.2,1);}
  camera.position.copy(camDes);camera.position.y=Math.max(camera.position.y,P.pos.y+(grappling?1.2:0.85));if(grappling){const shot=placeParkourCam(P,colliders,mission.id);camera.position.copy(shot.pos);parkLook=shot.look;}fadeOccluders(camRig,camera.position,new THREE.Vector3(P.pos.x,P.pos.y+1.3,P.pos.z),missionSolids(),dt);{const flat=Math.hypot(camera.position.x-P.pos.x,camera.position.z-P.pos.z);const cl=camera.position.distanceTo(tmp.set(P.pos.x,P.pos.y+1.6,P.pos.z)),fw=flat<1.6?0:THREE.MathUtils.clamp((1.8-cl)/1.2,0,1);const lookAhead=flat<1.6?0:Math.min(1,nSpeed/6.2)*1.7;camLook.lerp(tmp2.set(P.pos.x+Math.sin(yaw)*(fw*7+lookAhead),P.pos.y+(flat<1.6?1.25:1.65)+0.5*camFrac+fw*(0.3-Math.sin(pitch)*3),P.pos.z+Math.cos(yaw)*(fw*7+lookAhead)),1-Math.exp(-dt*9.5));if(parkLook)camLook.copy(parkLook);else if(P.hook&&P.hook.hookPos){camLook.lerp(tmp.set((P.pos.x+P.hook.hookPos.x)*0.5,(P.pos.y+P.hook.hookPos.y)*0.5+0.35,(P.pos.z+P.hook.hookPos.z)*0.5),0.42);}}camera.lookAt(camLook);if(cine){cine.t+=dt;const cg=cine.g;if(cine.duel){const mx=(P.pos.x+cg.g.position.x)*0.5,mz=(P.pos.z+cg.g.position.z)*0.5;const focus=new THREE.Vector3(mx,Math.max(P.pos.y,cg.g.position.y),mz);const dx=cg.g.position.x-P.pos.x,dz=cg.g.position.z-P.pos.z,len=Math.hypot(dx,dz)||1;camera.position.copy(frameCine(focus,new THREE.Vector3(-dz/len*9.2,1.15,dx/len*9.2)));camLook.set(mx,focus.y+1.35,mz);}else{const a=cine.a+cine.t*0.55;const focus=new THREE.Vector3((P.pos.x+cg.g.position.x)*0.5,Math.max(P.pos.y,cg.g.position.y), (P.pos.z+cg.g.position.z)*0.5);camera.position.copy(frameCine(focus,new THREE.Vector3(Math.sin(a)*7.2,1.05,Math.cos(a)*7.2)));camLook.set(focus.x,focus.y+1.25,focus.z);}camera.lookAt(camLook);ninja.visible=true;if(cine.t>=cine.dur)cine=null;}if(camera.position.distanceTo(tmp2.set(P.pos.x,P.pos.y+1.6,P.pos.z))<0.42)ninja.visible=false;{const a=THREE.MathUtils.clamp((Math.hypot(camera.position.x-P.pos.x,camera.position.z-P.pos.z)-0.7)/0.8,0.35,1);if(a!==ninjaA){ninjaA=a;ninja.traverse(o=>{if(!o.isMesh)return;if(o.userData.noHull&&o.material.side===THREE.BackSide){o.visible=a>=1;return;}o.material.transparent=a<1;o.material.opacity=a;o.material.depthWrite=a>=1;});}}if(shake>0){camera.rotation.z+=(Math.random()-0.5)*shake*0.12;camera.rotation.x+=(Math.random()-0.5)*shake*0.06;}gradePass.uniforms.focus.value=camera.position.distanceTo(P.pos)+0.5;
  moon.target.position.set(Math.round(P.pos.x/2)*2,0,Math.round(P.pos.z/2)*2);moon.position.copy(moon.target.position).addScaledVector(MOONDIR,120);
  moonRim.position.set(P.pos.x-MOONDIR.x*18,P.pos.y+10,P.pos.z-MOONDIR.z*18);moonRim.target=moon.target;
  gradePass.uniforms.hid.value+=(((P.crouch&&mxS0<0.3)?1:0)-gradePass.uniforms.hid.value)*Math.min(1,dt*3);gradePass.uniforms.alert.value+=((mxS0>=1?1:0)-gradePass.uniforms.alert.value)*Math.min(1,dt*3);
  const maxS=updateGuards(dt);snd.mood=(standoffT>0||duelT>0)?'duel':maxS>=1?'alert':maxS>0.3?'tense':(P.crouch?'hidden':'explore');mxS0=maxS;animateGuards(dt);
  // scroll & exit
  scroll.rotation.y+=dt*1.5;scroll.position.y=itemBaseY+Math.sin(performance.now()*0.003)*0.15;scrollLight.position.copy(scroll.position);
  if(mission.boss&&!duelDone){const boss=guards.find(g=>g.kind==='boss'&&!g.ko);const bd=boss?boss.g.position.distanceTo(P.pos):99;if(boss&&bd<12&&(canSee(boss)>0||boss.state!=='patrol'||bd<7.2)){duelT=2.8;duelDone=true;boss.state='alert';boss.susp=1.1;boss.lastSeen.copy(P.pos);P.face=Math.atan2(boss.g.position.x-P.pos.x,boss.g.position.z-P.pos.z);snd.sfx('duel');snd.mood='duel';toast('一騎討ち · Draw. The harbor is watching.',2.4);cine={t:0,dur:2.8,g:boss,a:P.face+2.4,duel:true};camera.fov=32;camera.updateProjectionMatrix();}}
  if(duelT>0)duelT=Math.max(0,duelT-dt);
  if(keyMesh&&!hasKey&&Math.hypot(P.pos.x-keyMesh.position.x,P.pos.z-keyMesh.position.z)<1.5){hasKey=true;yardOpen=true;keyMesh.visible=false;colliders.forEach(c=>{if(c.door)c.top=0;});snd.sfx('scroll');toast('鍵 · Gate key taken. The compound door is open.',2.2);}
  routeTime[inHarborWater(P.pos.x,P.pos.z)||inPond(P.pos.x,P.pos.z)?'water':P.pos.y>2.15?'roof':'ground']+=dt;
  if(!yardOpen&&P.crouch&&Math.hypot(P.pos.x-layoutOf(mission.id).window.x,P.pos.z-layoutOf(mission.id).window.z)<1.3){yardOpen=true;toast('You slip the side window. The yard is open.',1.6);}
  if(!hasScroll&&yardOpen&&Math.hypot(P.pos.x-scroll.position.x,P.pos.z-scroll.position.z)<2.15&&Math.abs(P.pos.y+1-scroll.position.y)<2.2){hasScroll=true;scroll.visible=false;scrollLight.visible=false;exitRing.visible=true;snd.sfx('scroll');toast(mission.objective+' — done. '+mission.escape,4);}
  else if(!hasScroll&&!yardOpen&&Math.hypot(P.pos.x-scroll.position.x,P.pos.z-scroll.position.z)<2.4)toast('The yard is shut. Take the key, or crouch the side window.',1.4);
  if(hasScroll&&Math.hypot(P.pos.x,P.pos.z-9)<2.4&&P.pos.y<1){if(mission.boss&&guards.some(g=>g.kind==='boss'&&!g.ko))toast('The Rice Lord still holds the gate. Finish the duel.',1.6);else finish(true);}
  // HUD
  const ki=kiFrom(guards,P.pos);const aware=Math.max(maxS,ki.ki);const fill=$('meterfill');fill.style.width=Math.min(100,aware*100)+'%';fill.style.background=maxS>=1?'#e33':aware>0.3?'#eb3':'#4c8';
  const gem=lightGem(P.light);const shade=gem.label;
  $('mlabel').textContent=standoffT>0?'対峙 · Standoff':maxS>=1?'警戒 · Alert':aware>0.3?'気配 · Uneasy':(P.reed?'水隠れ · Reed':P.beam?'梁 · Beam':P.crawl?'伏 · Crawl':P.hug?'壁際 · Wall':(P.crouch&&(P.grass||P.bush))?'隠れ · Hidden':P.crouch?'忍び · Sneak':'平静 · Calm');
  if($('lightchip'))$('lightchip').textContent=(P.surface||'stone')+' · '+(P.noise>0.4?'Loud':P.noise>0.16?'Soft':'Quiet')+' · '+shade+(P.reed?' · 息 '+Math.ceil(P.breath||0):'')+(listenT>0?' · Listen':'');
  if($('listenfill'))$('listenfill').style.width=Math.round(Math.min(100,P.noise*100))+'%';
  if($('lightgem')){$('lightgem').style.setProperty('--lit',gem.t.toFixed(2));$('lightgem').title=gem.label;}
  const ps=pad.state.using;const atk=ps?glyph(PS.attack):'F',tool=ps?glyph(PS.use):'G',hook=ps?glyph(PS.tool):'E';
  const tid=selectedTool(), tinfo=TOOLS[tid];
  const arrow=ARROWS[arrowIx];
  const liveRank=rankForMission(stats,true);$('tl').innerHTML='❤'.repeat(Math.max(0,P.hp))+'♡'.repeat(Math.max(0,difficulty.hp-P.hp))+'<br>'+tinfo.jp+' · '+tinfo.en+' '+(ammo[tid]||0)+'<br>弓 · '+arrow.jp+' '+bowAmmo+(bowDraw>0.05?' · '+Math.round(bowDraw*100)+'%':'')+' · 銭 '+P.coins+'<br>'+liveRank.jp+' · '+liveRank.en+(P.carry?'<br>Dragging a body':'')+(P.crawl?'<br>Crawling':'')+(P.block?'<br>Blocking':'');
  $('obj').textContent='';$('obj').style.display='none';
  const td=tdTarget(),bd=bodyTarget(),gAim=!P.grap&&!P.hook?grappleTarget():null,gt=!!gAim;$('cross').classList.toggle('ok',gt);
  if(gAim)setGrappleMarker(hookRig,edgeFor(gAim,P.pos,colliders,mission.id));else if(!P.hook)setGrappleMarker(hookRig,null);
  const pr=$('prompt');const killName=td&&td._kill?killInfo(td._kill).en:'Takedown';const climb=climbableHug(P,colliders,mission.id);const lamp=nearLantern();const ptxt=duelT>0?'':P.ledge?(ps?glyph(PS.jump)+' — Mantle · stick — Shimmy · '+glyph(PS.crouch)+' — Drop':'<b>Space</b> — Mantle · <b>A/D</b> — Shimmy · <b>S</b> — Drop'):climb?(ps?glyph(PS.jump)+' — Climb roof':'<b>Space</b> — Climb roof'):td?(ps?atk+' — '+killName:'<b>Left-click</b> / F — '+killName):P.carry?(ps?atk+' — Drop body':'<b>X</b> / F — Drop body'):bd?(ps?atk+' — Drag body':'<b>F</b> / X — Drag body'):lamp?(ps?atk+' — Snuff lantern':'<b>F</b> — Snuff lantern'):inFight()?(ps?glyph(PS.lock)+' block · '+glyph(PS.dodge)+' dodge · '+glyph(PS.attack)+' slash':'<b>R</b> block · <b>V</b> dodge · slash'):gt?(ps?hook+' — Grapple':'<b>E</b> — Grapple'):'';if(pr.dataset.t!==ptxt){pr.dataset.t=ptxt;pr.innerHTML=ptxt;}pr.classList.toggle('hidden',!ptxt);pr.classList.toggle('td',!!td);
  if(mapOn)drawMap();
  tdRing.visible=!!td;if(td){tdRing.position.set(td.g.position.x,td.g.position.y+0.08,td.g.position.z);tdRing.rotation.z+=dt*3;}
  guards.forEach((g,i)=>{const el=inds[i];const heard=listenT>0&&!g.ko&&g.g.position.distanceTo(P.pos)<28;const on=!g.ko&&(g.susp>0.04||heard);el.style.display=on?'flex':'none';if(!on)return;const sp=toScreen(tmp.copy(g.g.position).setY(g.g.position.y+2.6));
    el.style.left=sp.x+'px';el.style.top=sp.y+'px';el.style.setProperty('--p',Math.min(100,g.susp*100).toFixed(0)+'%');const cls='ind'+(g.state==='alert'?' al':g.susp>0.3?' su':'')+(sp.off?' off':'');if(el.className!==cls)el.className=cls;const tx=g.state==='alert'?'!':'?';if(el.textContent!==tx)el.textContent=tx;});
  {const wp=$('wp');if(wp)wp.style.display='none';const wind=$('wind');if(wind)wind.textContent='';}
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').style.opacity=0;}}
let lt=0;function frame(){requestAnimationFrame(frame);const rawDt=clock.getDelta();let dt=Math.min(rawDt,0.05);if(hitStop>0){hitStop-=rawDt;dt*=0.12;}shake=Math.max(0,shake-rawDt*1.6);gradePass.uniforms.hit.value=Math.max(0,gradePass.uniforms.hit.value-rawDt*2.2);pollPad(dt);
  const tt=performance.now()*0.001;flick.forEach(([l,b],i)=>{l.intensity=b*(0.86+0.14*Math.sin(tt*9+i*3.1)*Math.sin(tt*4.3+i*1.7));});if(mode==='title')gradePass.uniforms.focus.value=12;else if(mode==='outro')gradePass.uniforms.focus.value=4.8;
  lanterns.forEach((l,i)=>l.rotation.z=Math.sin(performance.now()*0.0015+i)*0.1);
  {const want=cine?(cine.duel?32:36):(standoffT>0||duelT>0)?40:62;if(Math.abs(camera.fov-want)>0.05){camera.fov+=(want-camera.fov)*Math.min(1,rawDt*3.4);camera.updateProjectionMatrix();}}
  if(mode==='title'||mode==='loadout'||mode==='story')snd.mood='title';
  syncSoundHint();
  if(mode==='play'){update(dt);updatePebbles(dt);updateTools(dt);updateBow(dt);}else if(mode==='title'||mode==='loadout'||mode==='story')titleCam(rawDt);else if(mode==='outro')updateOutro(Math.min(rawDt,0.1));
  if(photoCam){camera.position.copy(photoCam.p);camera.lookAt(photoCam.l);}
  updateCrows(dt,performance.now()*0.001);
  updateKoi(performance.now()*0.001);updateDust(dt);adapt(rawDt);
  render();}
reset();frame();
window.__game={whistle,throwCoin,nearLantern,snuffNear,setPhoto(p,l){photoCam=p?{p:new THREE.Vector3(...p),l:new THREE.Vector3(...l)}:null;},camera,ninja,get camFrac(){return camFrac},get ninjaA(){return ninjaA},setAuto,get look(){return lookPBR},crows,renderer,scene,grass,bloom,inkPass,moon,set lt(v){lt=v;titleSnap=true},get fps(){return fpsShow},get pr(){return dynPR.toFixed(2)+' lvl'+autoLvl},MERGE_STATS,get quality(){return quality},start,pause,P,guards,get stats(){return stats},get mode(){return mode},sim(sec){const n=Math.ceil(sec/0.05);for(let i=0;i<n;i++){pollPad(0.05);if(mode==='play'){update(0.05);updatePebbles(0.05);updateTools(0.05);}else if(mode==='outro')updateOutro(0.05);updateDust(0.05);}},tdTarget,throwPebble,attack,slash,toggleCarry,interact,doDodge,startBlock,incoming,useTool,openLoadout,openStory,applyMission,get pebLeft(){return pebLeft},get ammo(){return ammo},get loadPick(){return loadPick},set loadPick(v){loadPick=clampLoadout(v);},get toolIx(){return toolIx},set toolIx(v){toolIx=v;},get mission(){return mission},setMission(i){missionIx=i;mission=MISSIONS[i]||MISSIONS[0];applyMission();},get camDist(){return camDist},setQ(q){quality=q;applyQuality();},gradePass,set yaw(v){yaw=v},set pitch(v){pitch=v},finish,pad,get light(){return P.light},get noise(){return P.noise},get lockOn(){return lockOn},get chainT(){return chainT},get cine(){return cine},progress,snd,get hasKey(){return hasKey},get yardOpen(){return yardOpen},get difficulty(){return difficulty.id},setDifficulty,get routeTime(){return routeTime},grapple,grappleTarget,edgeFor:(t)=>edgeFor(t,P.pos,colliders,mission.id),forceGrapple(x,y,z){const t=new THREE.Vector3(x,y,z);const edge=edgeFor(t,P.pos,colliders,mission.id);beginGrapple(P,edge.point,edge);return edge;},get hookPhase(){return P.hook&&P.hook.phase},get ledge(){return !!P.ledge},get hero(){return ninja.userData.hero},hand(){return playerRightHand(ninja)},hold(code,on){keys[code]=!!on;},colliders,hookRig};

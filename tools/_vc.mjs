import * as THREE from 'three';
const cam = new THREE.PerspectiveCamera(38, 1340/810, 1, 30000);
cam.up.set(0,0,1);
const c = new THREE.Vector3(0,0,40);
const dir = new THREE.Vector3(0.75,-0.65,0); dir.z = 0.75; dir.normalize();
cam.position.copy(c).add(dir.clone().multiplyScalar(3270));
cam.lookAt(c);
cam.updateMatrixWorld(true);
console.log('inverse?', cam.matrixWorldInverse.elements.slice(0,4).map(x=>x.toFixed(2)));
const R = cam.matrixWorldInverse;
const P = (v) => new THREE.Vector3(...v).transformDirection(R);
const FACES=[['top',[0,0,1],[1,0,0],[0,-1,0]],['bottom',[0,0,-1],[1,0,0],[0,1,0]],['front',[0,-1,0],[1,0,0],[0,0,-1]],['back',[0,1,0],[-1,0,0],[0,0,-1]],['left',[-1,0,0],[0,-1,0],[0,0,-1]],['right',[1,0,0],[0,1,0],[0,0,-1]]];
for (const [k,n,u,v] of FACES) {
  const nn=P(n), U=P(u), V=P(v);
  console.log(k, 'n', [nn.x,nn.y,nn.z].map(x=>x.toFixed(2)).join(','), 'U', [U.x,U.y].map(x=>x.toFixed(2)).join(','), 'V', [V.x,V.y].map(x=>x.toFixed(2)).join(','));
}

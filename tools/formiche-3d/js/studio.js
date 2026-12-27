/** Luce da studio comune ai due visualizzatori. */
import * as THREE from 'three';

// studio: pannelli luminosi morbidi riflessi sulla cuticola
export function studio(renderer, scene) {
  const s = new THREE.Scene(), box = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float t=smoothstep(-.5,.9,p.y);gl_FragColor=vec4(mix(vec3(.20,.20,.19),vec3(.62,.66,.68),t),1.);}' }));
  s.add(box);
  const panel = (x, y, z, w, h, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(0, 9, 3, 9, 5, 7); panel(-9, 4, 5, 3, 7, 4.5); panel(8, 5, -6, 3, 8, 6); panel(3, 3, 10, 8, 2.2, 2);
  const p = new THREE.PMREMGenerator(renderer); scene.environment = p.fromScene(s, 0.02).texture; scene.environmentIntensity = 0.8;
}

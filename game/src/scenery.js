import * as THREE from 'three';

// Kulisse von Praia do Norte: Landzunge mit Fort und Leuchtturm im Süden (+x),
// Ortsteil Sítio auf der Klippe, Strand im Osten (+z), offener Atlantik im Westen (-z).

function rand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createEnvironment() {
  const sunDir = new THREE.Vector3(0.4, 0.24, -1).normalize();
  return {
    sunDir,
    skyTop: new THREE.Color('#5a87b3'),
    skyHorizon: new THREE.Color('#d5dde1'),
    fogColor: new THREE.Color('#c8d2d7'),
    fogNear: 260,
    fogFar: 2600,
  };
}

export function createSky(env) {
  const geo = new THREE.SphereGeometry(4000, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: env.skyTop },
      uHorizon: { value: env.skyHorizon },
      uSun: { value: env.sunDir },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uSun;
      varying vec3 vDir;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 c = mix(uHorizon, uTop, pow(h, 0.55));
        float s = max(dot(d, uSun), 0.0);
        c += vec3(1.0, 0.86, 0.62) * (pow(s, 6.0) * 0.35 + pow(s, 900.0) * 8.0);
        // leichte Schleierwolken
        vec2 uv = d.xz / max(d.y, 0.05) * 1.2;
        float cl = n2(uv) * 0.6 + n2(uv * 2.7) * 0.3 + n2(uv * 6.1) * 0.1;
        cl = smoothstep(0.55, 0.85, cl) * smoothstep(0.02, 0.25, d.y);
        c = mix(c, vec3(1.0), cl * 0.55);
        if(d.y < 0.0) c = uHorizon * 0.95;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  return sky;
}

function noise2(x, y) {
  return (
    Math.sin(x * 0.021 + y * 0.013) * 0.5 +
    Math.sin(x * 0.057 - y * 0.041) * 0.3 +
    Math.sin(x * 0.13 + y * 0.11) * 0.2
  );
}

// Fels mit Gesteinsschichten, nassem dunklem Fuss und Flecken (prozedural im Shader)
function cliffMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWp;
        float ch(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float cn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(ch(i), ch(i+vec2(1,0)), f.x), mix(ch(i+vec2(0,1)), ch(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float along = vWp.x * 0.6 + vWp.z;
        float warp = cn(vec2(along * 0.012, vWp.y * 0.03)) * 9.0;
        float strata = cn(vec2(along * 0.004, (vWp.y + warp) * 0.42));
        float fine = cn(vec2(along * 0.05, vWp.y * 1.6));
        float cracks = smoothstep(0.62, 0.7, cn(vec2(along * 0.09, vWp.y * 0.08)));
        float isRock = 1.0 - smoothstep(0.55, 0.8, diffuseColor.g / max(diffuseColor.r, 0.001) - 0.35);
        vec3 ochre = vec3(0.62, 0.47, 0.27);
        vec3 grey = vec3(0.36, 0.33, 0.3);
        vec3 rockCol = mix(grey, ochre, smoothstep(0.3, 0.7, strata)) * (0.75 + 0.45 * fine) * (1.0 - 0.35 * cracks);
        rockCol *= mix(0.45, 1.0, smoothstep(2.0, 16.0, vWp.y)); // nasser Fuss
        diffuseColor.rgb = mix(diffuseColor.rgb, rockCol, isRock * 0.85);`);
  };
  return mat;
}

export function createScenery(env) {
  const group = new THREE.Group();
  const r = rand(42);

  // --- Landzunge (Klippe) ---
  // Umriss in (x, z); z negativ = Richtung Meer
  const outline = [
    [700, 900], [760, 300], [800, 60], [830, -120], [850, -230], [905, -300],
    [990, -320], [1080, -260], [1150, -120], [1220, 80], [1350, 400], [1500, 900],
  ];
  const shape = new THREE.Shape();
  outline.forEach(([x, z], i) => (i === 0 ? shape.moveTo(x, -z) : shape.lineTo(x, -z)));
  shape.lineTo(2400, -900);
  shape.lineTo(2400, -1400);
  shape.lineTo(700, -1400);
  const cliffH = 95;
  const cliffGeo = new THREE.ExtrudeGeometry(shape, {
    depth: cliffH,
    bevelEnabled: true,
    bevelThickness: 18,
    bevelSize: 14,
    bevelSegments: 3,
    curveSegments: 4,
    steps: 6,
  });
  // Shape-Ebene (x, y) -> Welt (x, z): rotieren, so dass Extrusion nach oben geht
  cliffGeo.rotateX(-Math.PI / 2);
  cliffGeo.translate(0, -20, 0);
  const p = cliffGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = noise2(x, z + y * 2.0);
    p.setX(i, x + n * 14);
    p.setZ(i, z + noise2(z, x - y) * 14);
    if (y > cliffH - 30) p.setY(i, y + noise2(x * 0.5, z * 0.5) * 16 + noise2(z * 1.7, x * 1.3) * 8);
  }
  cliffGeo.computeVertexNormals();
  const nonIndexed = cliffGeo.index ? cliffGeo.toNonIndexed() : cliffGeo;
  nonIndexed.computeVertexNormals();
  const cols = new Float32Array(nonIndexed.attributes.position.count * 3);
  const nrm = nonIndexed.attributes.normal;
  const pp = nonIndexed.attributes.position;
  const rock = new THREE.Color('#7a6552');
  const rockDark = new THREE.Color('#4e4136');
  const grass = new THREE.Color('#7d8a4a');
  const tmp = new THREE.Color();
  for (let i = 0; i < pp.count; i++) {
    const ny = nrm.getY(i);
    const y = pp.getY(i);
    if (ny > 0.75 && y > cliffH - 40) tmp.copy(grass).offsetHSL(0, 0, (r() - 0.5) * 0.05);
    else tmp.copy(rock).lerp(rockDark, Math.min(1, Math.max(0, 1 - y / 60)) * 0.7 + r() * 0.15);
    cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
  }
  nonIndexed.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const cliff = new THREE.Mesh(
    nonIndexed,
    cliffMaterial()
  );
  group.add(cliff);

  const topY = cliffH - 20 + 4;

  // --- Fort São Miguel Arcanjo mit Leuchtturm (stilisiert) ---
  const fort = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: '#e9e1cf', roughness: 0.9 });
  const ochre = new THREE.MeshStandardMaterial({ color: '#d8c49a', roughness: 0.9 });
  const red = new THREE.MeshStandardMaterial({ color: '#c0342b', roughness: 0.6 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(46, 12, 40), ochre);
  base.position.y = 6;
  fort.add(base);
  for (const [bx, bz] of [[-23, -20], [23, -20], [-23, 20], [23, 20]]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 14, 6), wallMat);
    b.position.set(bx, 7, bz);
    fort.add(b);
  }
  const house = new THREE.Mesh(new THREE.BoxGeometry(22, 8, 16), wallMat);
  house.position.set(0, 16, 4);
  fort.add(house);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(7, 22, 7), red);
  tower.position.set(6, 22, -10);
  fort.add(tower);
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 4, 8), new THREE.MeshStandardMaterial({ color: '#f4f1e6', emissive: '#665c33', roughness: 0.3 }));
  lantern.position.set(6, 35, -10);
  fort.add(lantern);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.2, 3, 8), red);
  cap.position.set(6, 38.5, -10);
  fort.add(cap);
  fort.position.set(905, topY - 4, -250);
  fort.rotation.y = 0.3;
  fort.scale.setScalar(1.5);
  group.add(fort);

  // --- Zuschauer an der Klippe ---
  const crowdCount = 420;
  const crowd = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.8, 1.8, 0.8),
    new THREE.MeshStandardMaterial({ roughness: 1 }),
    crowdCount
  );
  const m = new THREE.Matrix4();
  const palette = ['#d94f3d', '#2f6fb3', '#f2c14e', '#222831', '#ececec', '#3f9a5b', '#9b59b6'];
  for (let i = 0; i < crowdCount; i++) {
    const t = r();
    const x = 870 + t * 50 + (r() - 0.5) * 14;
    const z = -200 + t * 170 + (r() - 0.5) * 30;
    m.makeTranslation(x, topY + 0.9, z);
    crowd.setMatrixAt(i, m);
    crowd.setColorAt(i, tmp.set(palette[Math.floor(r() * palette.length)]));
  }
  group.add(crowd);

  // --- Sítio: weisse Häuser mit Ziegeldächern ---
  const houses = 140;
  const hGeo = new THREE.BoxGeometry(1, 1, 1);
  hGeo.translate(0, 0.5, 0);
  const roofGeo = new THREE.ConeGeometry(0.75, 0.5, 4);
  roofGeo.rotateY(Math.PI / 4);
  roofGeo.translate(0, 0.25, 0);
  const hMesh = new THREE.InstancedMesh(hGeo, new THREE.MeshStandardMaterial({ color: '#f3f0ea', roughness: 0.9 }), houses);
  const rMesh = new THREE.InstancedMesh(roofGeo, new THREE.MeshStandardMaterial({ color: '#c0623a', roughness: 0.8 }), houses);
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < houses; i++) {
    const x = 1010 + r() * 260;
    const z = -150 + r() * 650;
    const w = 7 + r() * 8, d = 7 + r() * 9, h = 5 + r() * 8;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (r() - 0.5) * 0.4);
    m.compose(v.set(x, topY, z), q, s.set(w, h, d));
    hMesh.setMatrixAt(i, m);
    m.compose(v.set(x, topY + h, z), q, s.set(w * 1.45, 6, d * 1.45));
    rMesh.setMatrixAt(i, m);
  }
  group.add(hMesh, rMesh);

  // --- Strand (Praia do Norte) entlang der Ostseite ---
  const sandGeo = new THREE.PlaneGeometry(3000, 900, 60, 20);
  sandGeo.rotateX(-Math.PI / 2);
  const sp = sandGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const z = sp.getZ(i);
    sp.setY(i, Math.max(0, (z + 450) * 0.04) - 1.5 + noise2(sp.getX(i), z) * 0.6);
  }
  sandGeo.computeVertexNormals();
  const sand = new THREE.Mesh(sandGeo, new THREE.MeshStandardMaterial({ color: '#e2cfa3', roughness: 1 }));
  sand.position.set(-300, 0, 760);
  group.add(sand);

  // Dünen / Hügel im Norden
  const hillGeo = new THREE.PlaneGeometry(4000, 1500, 80, 30);
  hillGeo.rotateX(-Math.PI / 2);
  const hp = hillGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), z = hp.getZ(i);
    const k = Math.max(0, (z + 750) / 1500);
    hp.setY(i, k * 120 + noise2(x * 2, z * 2) * 25 * k - 6);
  }
  hillGeo.computeVertexNormals();
  const hills = new THREE.Mesh(hillGeo, new THREE.MeshStandardMaterial({ color: '#8c9466', roughness: 1, flatShading: true }));
  hills.position.set(-600, 0, 1900);
  group.add(hills);

  // Felsen vor der Klippe
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rocks = new THREE.InstancedMesh(rockGeo, new THREE.MeshStandardMaterial({ color: '#5a4a3d', flatShading: true }), 40);
  for (let i = 0; i < 40; i++) {
    const t = r();
    const x = 760 + t * 120 + r() * 30;
    const z = 300 - t * 520 + (r() - 0.5) * 40;
    const sc = 6 + r() * 14;
    q.setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3));
    m.compose(v.set(x - 30, -2, z), q, s.set(sc, sc * 0.7, sc));
    rocks.setMatrixAt(i, m);
  }
  group.add(rocks);

  // --- Licht ---
  const hemi = new THREE.HemisphereLight('#dfefff', '#6b5a45', 1.4);
  const sun = new THREE.DirectionalLight('#fff1dc', 2.2);
  sun.position.copy(env.sunDir).multiplyScalar(1000);
  group.add(hemi, sun);

  return group;
}

import * as THREE from 'three';

// Surfer, Jetski, Seil und Gischt-Partikel (Low-Poly aus Primitiven)

function limb(r, len, mat) {
  const g = new THREE.CapsuleGeometry(r, len, 4, 8);
  g.translate(0, len / 2 + r, 0); // Ursprung am Gelenk
  return new THREE.Mesh(g, mat);
}

export function createSurfer() {
  const root = new THREE.Group(); // Position + Ausrichtung auf der Wasseroberfläche
  const board = new THREE.Group();
  root.add(board);

  const boardGeo = new THREE.CapsuleGeometry(0.27, 1.9, 4, 12);
  boardGeo.rotateZ(Math.PI / 2); // Länge entlang x (vorwärts)
  boardGeo.scale(1, 0.16, 1);
  const boardMesh = new THREE.Mesh(boardGeo, new THREE.MeshStandardMaterial({ color: '#f5f2e8', roughness: 0.4 }));
  boardMesh.position.y = 0.06;
  board.add(boardMesh);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.03, 0.08), new THREE.MeshStandardMaterial({ color: '#e0412f' }));
  stripe.position.y = 0.12;
  board.add(stripe);
  // Fussschlaufen (Tow-Board)
  for (const fx of [-0.45, 0.35]) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 4, 8, Math.PI), new THREE.MeshStandardMaterial({ color: '#111' }));
    strap.position.set(fx, 0.12, 0);
    strap.rotation.y = Math.PI / 2;
    board.add(strap);
  }

  const suit = new THREE.MeshStandardMaterial({ color: '#16181c', roughness: 0.7 });
  const vest = new THREE.MeshStandardMaterial({ color: '#ff6a1a', roughness: 0.6 });
  const skin = new THREE.MeshStandardMaterial({ color: '#c99a76', roughness: 0.8 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.3 });

  const rider = new THREE.Group(); // dreht sich für Neigung/Ducken
  rider.position.y = 0.14;
  board.add(rider);

  const hips = new THREE.Group();
  rider.add(hips);
  const legL = limb(0.11, 0.7, suit);
  const legR = limb(0.11, 0.7, suit);
  legL.position.set(-0.4, 0, 0);
  legR.position.set(0.38, 0, 0);
  rider.add(legL, legR);
  hips.position.set(0, 0.85, 0);

  const torso = limb(0.19, 0.42, vest);
  hips.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), skin);
  head.position.set(0, 0.92, 0);
  torso.add(head);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 8, 0, Math.PI * 2, 0, Math.PI / 1.8), helmetMat);
  helmet.position.copy(head.position).add(new THREE.Vector3(0, 0.02, 0));
  torso.add(helmet);
  const armL = limb(0.07, 0.55, suit);
  const armR = limb(0.07, 0.55, suit);
  armL.position.set(-0.05, 0.62, 0);
  armR.position.set(0.05, 0.62, 0);
  torso.add(armL, armR);

  const boardParts = board.children.filter((c) => c !== rider);
  root.setBoardVisible = (v) => boardParts.forEach((c) => (c.visible = v));
  root.userData = { board, rider, hips, torso, legL, legR, armL, armR, boardMesh };

  // Haltung: crouch 0..1, lean (rad), arms
  root.setPose = (crouch, lean, armsUp = 0, towing = false) => {
    const kneeTilt = 0.35 + crouch * 0.45;
    legL.rotation.z = -kneeTilt;
    legR.rotation.z = kneeTilt;
    hips.position.y = 0.85 - crouch * 0.32;
    torso.rotation.z = -0.25 - crouch * 0.35; // nach vorne gebeugt (Richtung +x)
    torso.rotation.x = 0;
    rider.rotation.x = lean; // in die Kurve legen
    if (towing) {
      armL.rotation.set(0, 0, 1.9);
      armR.rotation.set(0, 0, 1.75);
    } else {
      armL.rotation.set(0.9 + armsUp, 0, 1.2);
      armR.rotation.set(-0.9 - armsUp, 0, -0.6);
    }
  };
  root.setPose(0.3, 0);
  return root;
}

export function createJetski() {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: '#f2d31b', roughness: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1d1f24', roughness: 0.6 });
  const hullGeo = new THREE.CylinderGeometry(0.7, 0.55, 3.2, 6, 1);
  hullGeo.rotateZ(Math.PI / 2);
  hullGeo.scale(1, 0.55, 1);
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = 0.35;
  g.add(hull);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.9, 6), hullMat);
  nose.rotation.z = -Math.PI / 2;
  nose.scale.set(1, 1, 0.9);
  nose.position.set(2.0, 0.38, 0);
  g.add(nose);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 0.5), darkMat);
  seat.position.set(-0.3, 0.8, 0);
  g.add(seat);
  const sled = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 1.2), darkMat);
  sled.position.set(-2.2, 0.25, 0);
  g.add(sled);
  // Fahrer
  const suit = new THREE.MeshStandardMaterial({ color: '#202a3a' });
  const vest = new THREE.MeshStandardMaterial({ color: '#ff3b30' });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.5, 4, 8), vest);
  body.position.set(0, 1.35, 0);
  body.rotation.z = -0.35;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshStandardMaterial({ color: '#eeeeee' }));
  head.position.set(0.25, 1.9, 0);
  g.add(head);
  for (const z of [-0.25, 0.25]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.6, 4, 6), suit);
    leg.position.set(-0.1, 0.85, z);
    leg.rotation.z = 1.1;
    g.add(leg);
  }
  return g;
}

export function createRope() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(2 * 3 * 12), 3));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#f5f5f5' }));
  line.frustumCulled = false;
  line.setEnds = (a, b) => {
    const p = geo.attributes.position;
    const n = p.count;
    const dist = a.distanceTo(b);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const sag = Math.sin(Math.PI * t) * Math.min(1.2, dist * 0.03);
      p.setXYZ(i, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - sag, a.z + (b.z - a.z) * t);
    }
    p.needsUpdate = true;
  };
  return line;
}

function sprayTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createSpray(max = 1400) {
  const pos = new Float32Array(max * 3);
  const vel = new Float32Array(max * 3);
  const life = new Float32Array(max);
  const size = new Float32Array(max);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const alpha = new Float32Array(max);
  geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTex: { value: sprayTexture() }, uScale: { value: 400 } },
    vertexShader: /* glsl */ `
      attribute float size;
      attribute float alpha;
      uniform float uScale;
      varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * uScale / max(-mv.z, 1.0);
        vA = alpha;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      varying float vA;
      void main(){
        vec4 t = texture2D(uTex, gl_PointCoord);
        // oben hell (Sonne), unten bläulich-grau: Gischt bekommt Volumen
        vec3 c = mix(vec3(0.72, 0.8, 0.86), vec3(1.0, 0.99, 0.97), smoothstep(0.85, 0.15, gl_PointCoord.y));
        gl_FragColor = vec4(c, t.a * 0.7 * vA);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  let head = 0;

  points.emit = (x, y, z, vx, vy, vz, s, l) => {
    const i = head;
    head = (head + 1) % max;
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
    life[i] = l;
    size[i] = s;
  };
  points.step = (dt) => {
    for (let i = 0; i < max; i++) {
      if (life[i] <= 0) { size[i] = 0; continue; }
      life[i] -= dt;
      vel[i * 3 + 1] -= 9.8 * dt * 0.6;
      vel[i * 3] *= 1 - dt * 0.6;
      vel[i * 3 + 2] *= 1 - dt * 0.6;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      size[i] *= 1 + dt * 0.5;
      if (life[i] <= 0) size[i] = 0;
      alpha[i] = Math.min(1, life[i] / 0.6);
    }
    geo.attributes.alpha.needsUpdate = true;
    geo.attributes.position.needsUpdate = true;
    geo.attributes.size.needsUpdate = true;
  };
  points.reset = () => { life.fill(0); size.fill(0); };
  return points;
}

// Weisse Spur, die das Brett ins Face schneidet (Koordinaten im Wellensystem: x, d)
export function createTrail(max = 90) {
  const pos = new Float32Array(max * 2 * 3);
  const col = new Float32Array(max * 2 * 4);
  const idx = [];
  for (let i = 0; i < max - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const pts = []; // {x, d, age, nx, nd}
  let acc = 0;
  const LIFE = 3.2;

  mesh.reset = () => { pts.length = 0; geo.setDrawRange(0, 0); };
  mesh.update = (dt, ws, S, yAt) => {
    for (const p of pts) {
      p.age += dt;
      p.d -= 2.2 * dt; // Schaum wird das Face hochgezogen
    }
    while (pts.length && pts[0].age > LIFE) pts.shift();
    if (S) {
      acc += dt;
      if (acc > 0.035) {
        acc = 0;
        pts.push({ x: S.x - Math.cos(S.th) * 1.3, d: S.d - Math.sin(S.th) * 1.3, age: 0, nx: -Math.sin(S.th), nd: Math.cos(S.th), v: S.v });
        if (pts.length > max) pts.shift();
      }
    }
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const k = p.age / LIFE;
      const w = 0.35 + k * 2.4;
      const a = Math.min(1, p.v / 14) * (1 - k) * (1 - k) * 0.85 * Math.min(1, (n - 1 - i) / 3 + 0.3);
      for (let sgn = 0; sgn < 2; sgn++) {
        const o = sgn ? w : -w;
        const x = p.x + p.nx * o, d = p.d + p.nd * o;
        const j = i * 2 + sgn;
        pos[j * 3] = x;
        pos[j * 3 + 1] = yAt(x, Math.max(d, 0.05)) + 0.12;
        pos[j * 3 + 2] = ws.zc + d;
        col[j * 4] = col[j * 4 + 1] = col[j * 4 + 2] = 1;
        col[j * 4 + 3] = a;
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.setDrawRange(0, Math.max(0, (n - 1) * 6));
  };
  return mesh;
}

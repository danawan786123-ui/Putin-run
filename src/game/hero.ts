import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import type { HeroClipName } from './types';
import { capTextureResolution, loadHeroFaceTexture } from './textures';

export interface HeroController {
  root: THREE.Group;
  shieldMesh: THREE.Mesh;
  activeClip: HeroClipName;
  playClip: (name: HeroClipName, forceRestart?: boolean) => void;
  update: (delta: number, speedRatio: number) => void;
  setFacingFront: (front: boolean, instant?: boolean) => void;
  setInvulnerableFlash: (active: boolean, time: number) => void;
  loadCustomFBX: (
    skinFile: File,
    animFiles: File[],
  ) => Promise<{ name: string; loadedClips: HeroClipName[] }>;
  resetBuiltIn: () => void;
  dispose: () => void;
}

const CROSSFADE_SEC = 0.15;

function qTrack(
  nodeName: string,
  times: number[],
  eulers: Array<[number, number, number]>,
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (const [x, y, z] of eulers) {
    e.set(x, y, z, 'XYZ');
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
}

function pTrack(
  nodeName: string,
  times: number[],
  positions: Array<[number, number, number]>,
): THREE.VectorKeyframeTrack {
  const values: number[] = [];
  for (const [x, y, z] of positions) {
    values.push(x, y, z);
  }
  return new THREE.VectorKeyframeTrack(`${nodeName}.position`, times, values);
}

function buildProceduralClips(): Record<HeroClipName, THREE.AnimationClip> {
  // Running: crisp energetic bobblehead sprint (0.56s loop)
  const rT = [0, 0.14, 0.28, 0.42, 0.56];
  const Running = new THREE.AnimationClip('Running', 0.56, [
    pTrack('HeroHips', rT, [
      [0, 0.58, 0],
      [0, 0.68, 0],
      [0, 0.57, 0],
      [0, 0.68, 0],
      [0, 0.58, 0],
    ]),
    qTrack('HeroTorso', rT, [
      [0.24, -0.14, 0],
      [0.2, 0, 0.04],
      [0.24, 0.14, 0],
      [0.2, 0, -0.04],
      [0.24, -0.14, 0],
    ]),
    qTrack('HeroHead', rT, [
      [-0.14, 0.12, -0.04],
      [-0.08, 0, 0.05],
      [-0.14, -0.12, 0.04],
      [-0.08, 0, -0.05],
      [-0.14, 0.12, -0.04],
    ]),
    qTrack('HeroArmL', rT, [
      [-0.95, 0, 0.12],
      [0, 0, 0.16],
      [0.9, 0, 0.12],
      [0, 0, 0.16],
      [-0.95, 0, 0.12],
    ]),
    qTrack('HeroArmR', rT, [
      [0.9, 0, -0.12],
      [0, 0, -0.16],
      [-0.95, 0, -0.12],
      [0, 0, -0.16],
      [0.9, 0, -0.12],
    ]),
    qTrack('HeroLegL', rT, [
      [0.9, 0, 0],
      [0.05, 0, 0],
      [-0.92, 0, 0],
      [-0.1, 0, 0],
      [0.9, 0, 0],
    ]),
    qTrack('HeroLegR', rT, [
      [-0.92, 0, 0],
      [-0.1, 0, 0],
      [0.9, 0, 0],
      [0.05, 0, 0],
      [-0.92, 0, 0],
    ]),
  ]);

  // Jump: heroic knee tuck with arms up (0.65s)
  const jT = [0, 0.18, 0.45, 0.65];
  const Jump = new THREE.AnimationClip('Jump', 0.65, [
    pTrack('HeroHips', jT, [
      [0, 0.56, 0],
      [0, 0.66, 0],
      [0, 0.64, 0],
      [0, 0.58, 0],
    ]),
    qTrack('HeroTorso', jT, [
      [0.25, 0, 0],
      [-0.18, 0, 0],
      [-0.08, 0, 0],
      [0.14, 0, 0],
    ]),
    qTrack('HeroHead', jT, [
      [-0.08, 0, 0],
      [0.12, 0, -0.04],
      [0.06, 0, 0.04],
      [-0.06, 0, 0],
    ]),
    qTrack('HeroArmL', jT, [
      [0.4, 0, 0.3],
      [-2.1, 0, 0.38],
      [-1.7, 0, 0.32],
      [-0.2, 0, 0.16],
    ]),
    qTrack('HeroArmR', jT, [
      [0.4, 0, -0.3],
      [-2.1, 0, -0.38],
      [-1.7, 0, -0.32],
      [-0.2, 0, -0.16],
    ]),
    qTrack('HeroLegL', jT, [
      [0.45, 0, 0],
      [-0.95, 0, 0.08],
      [-0.65, 0, 0.05],
      [0.2, 0, 0],
    ]),
    qTrack('HeroLegR', jT, [
      [-0.2, 0, 0],
      [0.55, 0, -0.08],
      [0.35, 0, -0.05],
      [-0.15, 0, 0],
    ]),
  ]);

  // Slide: low baseball-style ice slide keeping suit sharp (0.65s)
  const sT = [0, 0.12, 0.52, 0.65];
  const Slide = new THREE.AnimationClip('Slide', 0.65, [
    pTrack('HeroHips', sT, [
      [0, 0.56, 0],
      [0, 0.24, 0.08],
      [0, 0.24, 0.08],
      [0, 0.56, 0],
    ]),
    qTrack('HeroTorso', sT, [
      [0.15, 0, 0],
      [-1.12, 0.1, 0],
      [-1.08, 0.1, 0],
      [0.15, 0, 0],
    ]),
    qTrack('HeroHead', sT, [
      [-0.1, 0, 0],
      [0.92, -0.1, 0],
      [0.88, -0.1, 0],
      [-0.1, 0, 0],
    ]),
    qTrack('HeroArmL', sT, [
      [0, 0, 0.18],
      [-0.75, 0, 0.72],
      [-0.75, 0, 0.72],
      [0, 0, 0.18],
    ]),
    qTrack('HeroArmR', sT, [
      [0, 0, -0.18],
      [0.55, 0, -0.68],
      [0.55, 0, -0.68],
      [0, 0, -0.18],
    ]),
    qTrack('HeroLegL', sT, [
      [0, 0, 0],
      [-1.42, 0, 0.08],
      [-1.4, 0, 0.08],
      [0, 0, 0],
    ]),
    qTrack('HeroLegR', sT, [
      [0, 0, 0],
      [-1.18, 0, -0.18],
      [-1.15, 0, -0.18],
      [0, 0, 0],
    ]),
  ]);

  // Hit: comic stumble recoil (0.45s)
  const hT = [0, 0.12, 0.28, 0.45];
  const Hit = new THREE.AnimationClip('Hit', 0.45, [
    pTrack('HeroHips', hT, [
      [0, 0.58, 0],
      [0, 0.5, 0.22],
      [0, 0.54, 0.1],
      [0, 0.58, 0],
    ]),
    qTrack('HeroTorso', hT, [
      [0, 0, 0],
      [-0.55, 0.25, 0.22],
      [0.2, -0.12, -0.12],
      [0.18, 0, 0],
    ]),
    qTrack('HeroHead', hT, [
      [0, 0, 0],
      [0.35, -0.35, -0.25],
      [-0.15, 0.12, 0.1],
      [-0.1, 0, 0],
    ]),
    qTrack('HeroArmL', hT, [
      [0, 0, 0.2],
      [-1.6, 0, 0.9],
      [-0.5, 0, 0.3],
      [0, 0, 0.2],
    ]),
    qTrack('HeroArmR', hT, [
      [0, 0, -0.2],
      [-1.4, 0, -0.9],
      [-0.4, 0, -0.3],
      [0, 0, -0.2],
    ]),
  ]);

  // Falling: slow-motion funny cartoon tumble ending flat on back (1.1s)
  const fT = [0, 0.25, 0.55, 0.85, 1.1];
  const Falling = new THREE.AnimationClip('Falling', 1.1, [
    pTrack('HeroHips', fT, [
      [0, 0.62, 0],
      [0, 0.98, 0.2],
      [0, 0.85, 0.45],
      [0, 0.24, 0.55],
      [0, 0.2, 0.55],
    ]),
    qTrack('HeroTorso', fT, [
      [0, 0, 0],
      [-0.9, 0.35, 0.22],
      [-1.38, 0.12, -0.18],
      [-1.56, 0, 0.08],
      [-1.56, 0, 0.05],
    ]),
    qTrack('HeroHead', fT, [
      [0, 0, 0],
      [0.4, -0.3, 0.28],
      [0.22, 0.25, -0.22],
      [0.36, 0.12, -0.15],
      [0.42, 0, 0.12],
    ]),
    qTrack('HeroArmL', fT, [
      [-0.5, 0, 0.3],
      [-2.2, 0, 1.1],
      [-1.4, 0, 1.3],
      [-0.2, 0, 1.25],
      [-0.1, 0, 1.2],
    ]),
    qTrack('HeroArmR', fT, [
      [-0.5, 0, -0.3],
      [-2.0, 0, -1.1],
      [-1.5, 0, -1.3],
      [-0.3, 0, -1.25],
      [-0.15, 0, -1.2],
    ]),
    qTrack('HeroLegL', fT, [
      [0.3, 0, 0],
      [-1.2, 0, 0.25],
      [-0.6, 0, 0.3],
      [-0.15, 0, 0.2],
      [-0.1, 0, 0.18],
    ]),
    qTrack('HeroLegR', fT, [
      [-0.4, 0, 0],
      [0.6, 0, -0.25],
      [-0.9, 0, -0.3],
      [-0.25, 0, -0.2],
      [-0.15, 0, -0.18],
    ]),
  ]);

  // Victory: cheerful arms-up bounce (0.9s loop)
  const vT = [0, 0.22, 0.45, 0.68, 0.9];
  const Victory = new THREE.AnimationClip('Victory', 0.9, [
    pTrack('HeroHips', vT, [
      [0, 0.58, 0],
      [0, 0.72, 0],
      [0, 0.58, 0],
      [0, 0.72, 0],
      [0, 0.58, 0],
    ]),
    qTrack('HeroTorso', vT, [
      [0, -0.12, -0.06],
      [-0.08, 0, 0],
      [0, 0.12, 0.06],
      [-0.08, 0, 0],
      [0, -0.12, -0.06],
    ]),
    qTrack('HeroHead', vT, [
      [0, 0.08, 0.08],
      [0, 0, 0],
      [0, -0.08, -0.08],
      [0, 0, 0],
      [0, 0.08, 0.08],
    ]),
    qTrack('HeroArmL', vT, [
      [-0.18, 0, -2.05],
      [-0.22, 0, -2.35],
      [-0.18, 0, -1.95],
      [-0.22, 0, -2.35],
      [-0.18, 0, -2.05],
    ]),
    qTrack('HeroArmR', vT, [
      [-0.18, 0, 2.05],
      [-0.22, 0, 2.35],
      [-0.18, 0, 1.95],
      [-0.22, 0, 2.35],
      [-0.18, 0, 2.05],
    ]),
    qTrack('HeroLegL', vT, [
      [0, 0, 0.08],
      [-0.25, 0, 0.1],
      [0, 0, 0.08],
      [-0.25, 0, 0.1],
      [0, 0, 0.08],
    ]),
    qTrack('HeroLegR', vT, [
      [0, 0, -0.08],
      [0.25, 0, -0.1],
      [0, 0, -0.08],
      [0.25, 0, -0.1],
      [0, 0, -0.08],
    ]),
  ]);

  return { Running, Jump, Slide, Hit, Falling, Victory };
}

function buildBuiltInHeroRig(): {
  group: THREE.Group;
  facePlaneMat: THREE.MeshBasicMaterial;
  faceBackMat: THREE.MeshStandardMaterial;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackM = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Suit palette faithfully matching the attached reference image
  const suitMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x162238,
      roughness: 0.72,
      metalness: 0.05,
    }),
  );
  const suitDarkMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x0f1829,
      roughness: 0.65,
      metalness: 0.08,
    }),
  );
  const shirtMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xf4f7fb,
      roughness: 0.55,
      metalness: 0.0,
    }),
  );
  const shoeMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x0d1016,
      roughness: 0.28,
      metalness: 0.25,
    }),
  );
  const skinMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xdba88a,
      roughness: 0.72,
      metalness: 0.0,
    }),
  );
  const hairMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0x7d6c57,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );
  const faceBackMat = trackM(
    new THREE.MeshStandardMaterial({
      color: 0xc99679,
      roughness: 0.78,
      metalness: 0.0,
    }),
  );
  const facePlaneMat = trackM(
    new THREE.MeshBasicMaterial({
      color: 0xf7f2ee,
      transparent: true,
      alphaTest: 0.18,
      side: THREE.FrontSide,
      toneMapped: false,
    }),
  );

  // Hips root (pivot above legs)
  const hips = new THREE.Group();
  hips.name = 'HeroHips';
  hips.position.set(0, 0.58, 0);
  group.add(hips);

  // Pelvis / belt area
  const pelvis = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.16, 0.26)), suitMat);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // Torso group
  const torso = new THREE.Group();
  torso.name = 'HeroTorso';
  torso.position.set(0, 0.08, 0);
  hips.add(torso);

  // Tailored suit jacket chest
  const jacket = new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.5, 0.29)), suitMat);
  jacket.position.set(0, 0.25, 0);
  jacket.castShadow = true;
  jacket.receiveShadow = true;
  torso.add(jacket);

  // Jacket lower flared hem
  const jacketHem = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.18, 0.31)), suitMat);
  jacketHem.position.set(0, 0.02, 0);
  jacketHem.castShadow = true;
  torso.add(jacketHem);

  // Front shirt V-panel (local +Z is hero's FRONT; outer root rotates Y=Math.PI when running away)
  const shirt = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.28, 0.05)), shirtMat);
  shirt.position.set(0, 0.34, 0.14);
  torso.add(shirt);

  // Tie
  const tie = new THREE.Mesh(track(new THREE.BoxGeometry(0.065, 0.27, 0.04)), suitDarkMat);
  tie.position.set(0, 0.3, 0.158);
  torso.add(tie);

  // Lapels
  const lapelGeo = track(new THREE.BoxGeometry(0.09, 0.29, 0.05));
  const lapelL = new THREE.Mesh(lapelGeo, suitDarkMat);
  lapelL.position.set(-0.1, 0.34, 0.145);
  lapelL.rotation.z = 0.24;
  torso.add(lapelL);
  const lapelR = new THREE.Mesh(lapelGeo, suitDarkMat);
  lapelR.position.set(0.1, 0.34, 0.145);
  lapelR.rotation.z = -0.24;
  torso.add(lapelR);

  // Subtle jacket buttons
  const btnGeo = track(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 10));
  const btn1 = new THREE.Mesh(btnGeo, suitDarkMat);
  btn1.rotation.x = Math.PI / 2;
  btn1.position.set(0, 0.14, 0.158);
  torso.add(btn1);

  // Tiny tricolor lapel pin (white/blue/red matching reference!)
  const pinGroup = new THREE.Group();
  pinGroup.position.set(0.155, 0.38, 0.168);
  pinGroup.rotation.z = -0.15;
  const pinColors = [0xffffff, 0x2563eb, 0xdc2626];
  pinColors.forEach((col, i) => {
    const pm = trackM(new THREE.MeshBasicMaterial({ color: col }));
    const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 0.015, 0.012)), pm);
    stripe.position.y = (1 - i) * 0.015;
    pinGroup.add(stripe);
  });
  torso.add(pinGroup);

  // Neck reaching solidly up into the bobblehead base (zero gap beneath chin)
  const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.125, 0.26, 12)), skinMat);
  neck.position.set(0, 0.59, 0);
  torso.add(neck);

  // Oversized Bobblehead Group!
  const head = new THREE.Group();
  head.name = 'HeroHead';
  head.position.set(0, 0.62, 0);
  torso.add(head);

  // Rounded backing skull + hair cap so hero looks solid from behind & sides
  const skull = new THREE.Mesh(track(new THREE.SphereGeometry(0.38, 22, 18)), faceBackMat);
  skull.scale.set(0.92, 0.96, 0.76);
  skull.position.set(0, 0.42, -0.04);
  skull.castShadow = true;
  head.add(skull);

  // Full rear & crown hair cap cleanly covering the back of the bobblehead
  const hairBack = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.395, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    hairMat,
  );
  hairBack.scale.set(0.94, 0.96, 0.8);
  hairBack.position.set(0, 0.43, -0.06);
  hairBack.rotation.x = -Math.PI * 0.46;
  hairBack.castShadow = true;
  head.add(hairBack);

  // Top hairline crown cap tucked neatly behind portrait hairline
  const hairTop = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.37, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.34)),
    hairMat,
  );
  hairTop.scale.set(0.88, 0.78, 0.78);
  hairTop.position.set(0, 0.51, -0.055);
  hairTop.rotation.x = -0.22;
  head.add(hairTop);

  // Subtle side-depth backing ears tucked behind photo ears so only real ears show from front
  const earGeo = track(new THREE.SphereGeometry(0.065, 10, 8));
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.scale.set(0.45, 0.95, 0.55);
  earL.position.set(-0.31, 0.42, -0.08);
  head.add(earL);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.scale.set(0.45, 0.95, 0.55);
  earR.position.set(0.31, 0.42, -0.08);
  head.add(earR);

  // UNTOUCHED Reference Portrait Face Plate wrapped snugly onto front of the skull
  const faceGeo = track(new THREE.PlaneGeometry(0.86, 0.94, 12, 12));
  const posAttr = faceGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    // Wrap tightly around the front curvature of the skull ellipsoid
    const rSq = (x / 0.43) ** 2 + (y / 0.48) ** 2;
    const zCurve = 0.095 * Math.max(0, 1 - rSq * 0.88) - 0.14 * rSq;
    posAttr.setZ(i, zCurve);
  }
  faceGeo.computeVertexNormals();
  const facePlate = new THREE.Mesh(faceGeo, facePlaneMat);
  facePlate.position.set(0, 0.41, 0.255);
  head.add(facePlate);

  // Arms
  const makeArm = (side: -1 | 1, name: string) => {
    const arm = new THREE.Group();
    arm.name = name;
    arm.position.set(side * 0.32, 0.43, 0);
    const sleeve = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.42, 0.15)), suitMat);
    sleeve.position.set(0, -0.19, 0);
    sleeve.castShadow = true;
    arm.add(sleeve);

    const cuff = new THREE.Mesh(track(new THREE.BoxGeometry(0.135, 0.05, 0.145)), shirtMat);
    cuff.position.set(0, -0.41, 0);
    arm.add(cuff);

    const hand = new THREE.Mesh(track(new THREE.SphereGeometry(0.068, 10, 8)), skinMat);
    hand.position.set(0, -0.46, 0);
    arm.add(hand);
    torso.add(arm);
    return arm;
  };
  makeArm(-1, 'HeroArmL');
  makeArm(1, 'HeroArmR');

  // Legs
  const makeLeg = (side: -1 | 1, name: string) => {
    const leg = new THREE.Group();
    leg.name = name;
    leg.position.set(side * 0.13, -0.04, 0);
    const pants = new THREE.Mesh(track(new THREE.BoxGeometry(0.17, 0.45, 0.19)), suitMat);
    pants.position.set(0, -0.22, 0);
    pants.castShadow = true;
    leg.add(pants);

    const shoe = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.11, 0.28)), shoeMat);
    shoe.position.set(0, -0.48, 0.055);
    shoe.castShadow = true;
    leg.add(shoe);
    hips.add(leg);
    return leg;
  };
  makeLeg(-1, 'HeroLegL');
  makeLeg(1, 'HeroLegR');

  return {
    group,
    facePlaneMat,
    faceBackMat,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

function matchClipName(raw: string): HeroClipName | null {
  const s = raw.toLowerCase();
  if (s.includes('fall') || s.includes('death') || s.includes('die') || s.includes('ko')) return 'Falling';
  if (s.includes('hit') || s.includes('stumble') || s.includes('impact') || s.includes('hurt')) return 'Hit';
  if (s.includes('slide') || s.includes('roll') || s.includes('crouch') || s.includes('duck')) return 'Slide';
  if (s.includes('jump') || s.includes('leap') || s.includes('hop')) return 'Jump';
  if (s.includes('victory') || s.includes('win') || s.includes('dance') || s.includes('cheer')) return 'Victory';
  if (s.includes('run') || s.includes('sprint') || s.includes('jog') || s.includes('walk')) return 'Running';
  return null;
}

export function createHeroController(): HeroController {
  const root = new THREE.Group();
  root.name = 'HeroRoot';

  const modelPivot = new THREE.Group();
  root.add(modelPivot);

  // Built-in hero facing +Z locally; rotated to Math.PI while running down -Z
  let facingFront = true;
  let targetYaw = 0;

  // Power Tea golden shield bubble
  const shieldGeo = new THREE.SphereGeometry(1.15, 20, 16);
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.24,
    wireframe: false,
    depthWrite: false,
  });
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.position.set(0, 0.95, 0);
  shieldMesh.visible = false;
  root.add(shieldMesh);

  // Subtle golden rim ring inside shield
  const ringGeo = new THREE.TorusGeometry(0.95, 0.045, 8, 28);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.85,
  });
  const shieldRing = new THREE.Mesh(ringGeo, ringMat);
  shieldRing.rotation.x = Math.PI / 2;
  shieldMesh.add(shieldRing);

  const builtIn = buildBuiltInHeroRig();
  const builtInClips = buildProceduralClips();
  let currentModel: THREE.Object3D = builtIn.group;
  modelPivot.add(currentModel);

  let faceTex: THREE.Texture | null = null;
  void loadHeroFaceTexture()
    .then(({ texture }) => {
      faceTex = texture;
      builtIn.facePlaneMat.map = texture;
      builtIn.facePlaneMat.needsUpdate = true;
    })
    .catch(() => {
      // Fallback keeps clean tinted face plate without crashing
    });

  let mixer = new THREE.AnimationMixer(currentModel);
  let actions: Partial<Record<HeroClipName, THREE.AnimationAction>> = {};
  let activeClip: HeroClipName = 'Running';

  const bindActions = (
    targetMixer: THREE.AnimationMixer,
    clipMap: Partial<Record<HeroClipName, THREE.AnimationClip>>,
  ) => {
    actions = {};
    (Object.keys(clipMap) as HeroClipName[]).forEach((name) => {
      const clip = clipMap[name];
      if (!clip) return;
      const action = targetMixer.clipAction(clip);
      if (name === 'Jump' || name === 'Slide' || name === 'Hit' || name === 'Falling') {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
      }
      actions[name] = action;
    });
    const startAction = actions.Running ?? Object.values(actions)[0];
    if (startAction) {
      startAction.reset().play();
      activeClip = 'Running';
    }
  };

  bindActions(mixer, builtInClips);

  const playClip = (name: HeroClipName, forceRestart = false) => {
    const next = actions[name] ?? actions.Running;
    if (!next) return;
    if (activeClip === name && !forceRestart) return;

    const prev = actions[activeClip];
    next.reset();
    next.setEffectiveWeight(1);
    next.play();

    if (prev && prev !== next) {
      prev.crossFadeTo(next, CROSSFADE_SEC, false);
    }
    activeClip = name;
  };

  let customGroup: THREE.Object3D | null = null;
  const disposeCustom = () => {
    if (!customGroup) return;
    modelPivot.remove(customGroup);
    customGroup.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        list.forEach((m) => m.dispose());
      }
    });
    customGroup = null;
  };

  const resetBuiltIn = () => {
    disposeCustom();
    mixer.stopAllAction();
    currentModel = builtIn.group;
    builtIn.group.visible = true;
    modelPivot.add(builtIn.group);
    mixer = new THREE.AnimationMixer(builtIn.group);
    bindActions(mixer, builtInClips);
  };

  const loadCustomFBX = async (
    skinFile: File,
    animFiles: File[],
  ): Promise<{ name: string; loadedClips: HeroClipName[] }> => {
    const loader = new FBXLoader();
    const skinUrl = URL.createObjectURL(skinFile);
    let fbx: THREE.Group;
    try {
      fbx = await loader.loadAsync(skinUrl);
    } finally {
      URL.revokeObjectURL(skinUrl);
    }

    // Cap textures at 1024px without altering the face or color tones
    fbx.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          const std = m as THREE.MeshStandardMaterial;
          if (std.map) capTextureResolution(std.map, 1024);
          if (std.normalMap) capTextureResolution(std.normalMap, 1024);
          if (std.roughnessMap) capTextureResolution(std.roughnessMap, 1024);
        });
      }
    });

    // Normalize character scale to ~2.0 units tall, grounded bottom-center at y=0
    const box = new THREE.Box3().setFromObject(fbx);
    const size = box.getSize(new THREE.Vector3());
    const scale = size.y > 0.001 ? 2.0 / size.y : 0.01;
    fbx.scale.setScalar(scale);
    fbx.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(fbx);
    const center = box2.getCenter(new THREE.Vector3());
    fbx.position.x -= center.x;
    fbx.position.z -= center.z;
    fbx.position.y -= box2.min.y;

    const clipMap: Partial<Record<HeroClipName, THREE.AnimationClip>> = {};
    const registerClips = (clips: THREE.AnimationClip[], hintName?: string) => {
      clips.forEach((clip) => {
        const matched =
          matchClipName(clip.name) ?? (hintName ? matchClipName(hintName) : null);
        if (matched && !clipMap[matched]) {
          clipMap[matched] = clip;
        }
      });
    };

    registerClips(fbx.animations, skinFile.name);

    for (const af of animFiles) {
      const aUrl = URL.createObjectURL(af);
      try {
        const animObj = await loader.loadAsync(aUrl);
        registerClips(animObj.animations, af.name);
      } finally {
        URL.revokeObjectURL(aUrl);
      }
    }

    // Swap in cleanly
    disposeCustom();
    mixer.stopAllAction();
    modelPivot.remove(builtIn.group);
    customGroup = fbx;
    currentModel = fbx;
    modelPivot.add(fbx);
    mixer = new THREE.AnimationMixer(fbx);
    bindActions(mixer, clipMap);

    return {
      name: skinFile.name.replace(/\.fbx$/i, ''),
      loadedClips: Object.keys(clipMap) as HeroClipName[],
    };
  };

  const setFacingFront = (front: boolean, instant = false) => {
    facingFront = front;
    targetYaw = front ? 0 : Math.PI;
    if (instant) {
      modelPivot.rotation.y = targetYaw;
    }
  };

  const setInvulnerableFlash = (active: boolean, time: number) => {
    if (!active) {
      currentModel.visible = true;
      return;
    }
    currentModel.visible = Math.floor(time * 16) % 2 === 0;
  };

  const update = (delta: number, speedRatio: number) => {
    // Slightly accelerate running cadence with game speed
    const timeMult = activeClip === 'Running' ? 0.92 + speedRatio * 0.45 : 1;
    mixer.update(delta * timeMult);
    modelPivot.rotation.y = THREE.MathUtils.damp(
      modelPivot.rotation.y,
      targetYaw,
      10,
      delta,
    );
    if (shieldMesh.visible) {
      shieldRing.rotation.z += delta * 2.8;
      const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.04;
      shieldMesh.scale.setScalar(pulse);
    }
    // Keep facingFront read used cleanly
    if (facingFront) {
      shieldRing.rotation.y = 0;
    }
  };

  const dispose = () => {
    mixer.stopAllAction();
    disposeCustom();
    builtIn.dispose();
    if (faceTex) faceTex.dispose();
    shieldGeo.dispose();
    shieldMat.dispose();
    ringGeo.dispose();
    ringMat.dispose();
  };

  return {
    root,
    shieldMesh,
    get activeClip() {
      return activeClip;
    },
    playClip,
    update,
    setFacingFront,
    setInvulnerableFlash,
    loadCustomFBX,
    resetBuiltIn,
    dispose,
  };
}

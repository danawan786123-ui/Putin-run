import * as THREE from 'three';
import type { CollectibleKind, ObstacleKind } from './types';
import {
  createContactShadowTexture,
  createFacadeTexture,
  createJudoMatTexture,
  createPuckLabelTexture,
  createRoadTexture,
  createSnowflakeTexture,
  createSnowGroundTexture,
  createTeaLabelTexture,
} from './textures';

export const LANE_WIDTH = 2.4;
export const LANE_X = [-LANE_WIDTH, 0, LANE_WIDTH];
export const ROAD_WIDTH = 7.8;
export const CHUNK_LENGTH = 26;
export const CHUNK_COUNT = 6;

export interface ObstacleInstance {
  id: number;
  kind: ObstacleKind;
  lane: number;
  group: THREE.Group;
  hitHalfX: number;
  minY: number;
  maxY: number;
  halfZ: number;
  fallingStarted: boolean;
  warningRing?: THREE.Mesh;
  icicleMesh?: THREE.Mesh;
  active: boolean;
  speedBonus: number;
  animSeed: number;
}

export interface CollectibleInstance {
  id: number;
  kind: CollectibleKind;
  lane: number;
  group: THREE.Group;
  active: boolean;
  baseY: number;
  phase: number;
}

export interface SharedWorldAssets {
  shadowTex: THREE.CanvasTexture;
  snowTex: THREE.CanvasTexture;
  dispose: () => void;
  buildChunk: (index: number) => THREE.Group;
  buildObstacle: (kind: ObstacleKind, id: number) => ObstacleInstance;
  buildCollectible: (kind: CollectibleKind, id: number) => CollectibleInstance;
  buildBossBear: () => {
    group: THREE.Group;
    leftArm: THREE.Group;
    rightArm: THREE.Group;
    leftLeg: THREE.Group;
    rightLeg: THREE.Group;
    jaw: THREE.Mesh;
  };
  buildSnowParticles: (count: number) => {
    points: THREE.Points;
    positions: Float32Array;
    speeds: Float32Array;
    setCount: (count: number) => void;
  };
}

export function createSharedWorldAssets(maxAnisotropy: number): SharedWorldAssets {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const g = <T extends THREE.BufferGeometry>(geo: T): T => {
    geos.push(geo);
    return geo;
  };
  const m = <T extends THREE.Material>(mat: T): T => {
    mats.push(mat);
    return mat;
  };
  const t = <T extends THREE.Texture>(tex: T): T => {
    texs.push(tex);
    return tex;
  };

  // Shared textures (all <= 512px)
  const roadTex = t(createRoadTexture(maxAnisotropy));
  const snowGroundTex = t(createSnowGroundTexture(maxAnisotropy));
  const judoTex = t(createJudoMatTexture(maxAnisotropy));
  const puckLabelTex = t(createPuckLabelTexture());
  const teaLabelTex = t(createTeaLabelTexture());
  const shadowTex = t(createContactShadowTexture());
  const snowTex = t(createSnowflakeTexture());

  const facadeColors: Array<[string, string, string]> = [
    ['#c4624d', '#8c3529', '#fde68a'],
    ['#4f84a8', '#2f5670', '#fff3c4'],
    ['#c9a052', '#946d2c', '#fff7d6'],
    ['#5d9679', '#3a6951', '#fde68a'],
    ['#9869a6', '#654070', '#fef08a'],
  ];
  const facadeMats = facadeColors.map(([base, trim, win]) =>
    m(
      new THREE.MeshStandardMaterial({
        map: t(createFacadeTexture(base, trim, win, maxAnisotropy)),
        roughness: 0.85,
        metalness: 0.0,
      }),
    ),
  );

  // Shared PBR Materials
  const roadMat = m(
    new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.78,
      metalness: 0.06,
    }),
  );
  const snowMat = m(
    new THREE.MeshStandardMaterial({
      map: snowGroundTex,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );
  const curbMat = m(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.85,
      metalness: 0.0,
    }),
  );
  const lampPoleMat = m(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.65,
    }),
  );
  const lampGlowMat = m(
    new THREE.MeshStandardMaterial({
      color: 0xfff3b0,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );
  const pineMat = m(
    new THREE.MeshStandardMaterial({
      color: 0x1f6e52,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );
  const trunkMat = m(
    new THREE.MeshStandardMaterial({
      color: 0x6b4423,
      roughness: 0.92,
    }),
  );
  const roofMat = m(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.88,
    }),
  );
  const roofTrimColors = [0xd94848, 0x2563eb, 0xd97706, 0x059669];
  const roofTrimMats = roofTrimColors.map((col) =>
    m(new THREE.MeshStandardMaterial({ color: col, roughness: 0.55, metalness: 0.15 })),
  );

  // Obstacle materials
  const bearFurMat = m(new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.88 }));
  const bearSnoutMat = m(new THREE.MeshStandardMaterial({ color: 0xc69667, roughness: 0.78 }));
  const bearScarfMat = m(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.75 }));
  const eyeMat = m(new THREE.MeshBasicMaterial({ color: 0x0f172a }));
  const whiteMat = m(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 }));
  const carrotMat = m(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 }));
  const hatMat = m(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }));
  const puckSideMat = m(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.2 }));
  const puckFaceMat = m(new THREE.MeshStandardMaterial({ map: puckLabelTex, roughness: 0.4, metalness: 0.1 }));
  const judoMat = m(new THREE.MeshStandardMaterial({ map: judoTex, roughness: 0.65, metalness: 0.05 }));
  const judoFrameMat = m(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5 }));
  const iceMat = m(
    new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.22,
      roughness: 0.12,
      metalness: 0.05,
      transparent: true,
      opacity: 0.88,
      clearcoat: 1,
    }),
  );
  const warningRingMat = m(
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  // Collectible materials
  const goldMat = m(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xb45309,
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.88,
    }),
  );
  const stickTapeMat = m(new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.6 }));
  const teaCupMat = m(new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.22, metalness: 0.1 }));
  const teaLiquidMat = m(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      roughness: 0.15,
    }),
  );
  const teaLabelMat = m(new THREE.MeshBasicMaterial({ map: teaLabelTex, side: THREE.DoubleSide }));
  const contactShadowMat = m(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    }),
  );

  // Shared Geometries
  const roadGeo = g(new THREE.PlaneGeometry(ROAD_WIDTH, CHUNK_LENGTH));
  const sidewalkGeo = g(new THREE.BoxGeometry(5.5, 0.34, CHUNK_LENGTH));
  const snowBankGeo = g(new THREE.BoxGeometry(10, 0.5, CHUNK_LENGTH));
  const curbGeo = g(new THREE.BoxGeometry(0.4, 0.38, CHUNK_LENGTH));
  const shadowPlaneGeo = g(new THREE.PlaneGeometry(1.7, 1.7));
  const lampPoleGeo = g(new THREE.CylinderGeometry(0.08, 0.11, 4.2, 8));
  const lampArmGeo = g(new THREE.BoxGeometry(1.1, 0.1, 0.1));
  const lampBulbGeo = g(new THREE.SphereGeometry(0.22, 10, 8));
  const trunkGeo = g(new THREE.CylinderGeometry(0.18, 0.24, 1.1, 8));
  const pineCone1Geo = g(new THREE.ConeGeometry(1.15, 2.0, 7));
  const pineCone2Geo = g(new THREE.ConeGeometry(0.85, 1.7, 7));
  const pineSnowGeo = g(new THREE.ConeGeometry(0.6, 0.9, 7));
  const buildingGeo = g(new THREE.BoxGeometry(6.2, 9.5, 7.6));
  const buildingRoofCapGeo = g(new THREE.BoxGeometry(6.6, 0.65, 8.0));
  const onionBaseGeo = g(new THREE.CylinderGeometry(1.1, 1.4, 1.8, 10));
  const onionDomeGeo = g(new THREE.SphereGeometry(1.45, 12, 10));
  const spireGeo = g(new THREE.ConeGeometry(0.38, 2.2, 8));

  const addShadowDisc = (parent: THREE.Object3D, scale = 1, y = 0.03) => {
    const disc = new THREE.Mesh(shadowPlaneGeo, contactShadowMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = y;
    disc.scale.setScalar(scale);
    parent.add(disc);
  };

  const buildChunk = (index: number): THREE.Group => {
    const chunk = new THREE.Group();

    // Road plane
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    chunk.add(road);

    // Sidewalks, curbs & snow fields extending outward so there's zero void edge
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(side * (ROAD_WIDTH / 2 + 0.18), 0.15, 0);
      curb.receiveShadow = true;
      chunk.add(curb);

      const walk = new THREE.Mesh(sidewalkGeo, snowMat);
      walk.position.set(side * (ROAD_WIDTH / 2 + 3.0), 0.13, 0);
      walk.receiveShadow = true;
      chunk.add(walk);

      const outerSnow = new THREE.Mesh(snowBankGeo, snowMat);
      outerSnow.position.set(side * (ROAD_WIDTH / 2 + 10.6), 0.06, 0);
      chunk.add(outerSnow);

      // Streetlamp
      const lamp = new THREE.Group();
      lamp.position.set(side * (ROAD_WIDTH / 2 + 0.85), 0.25, -4 + (index % 2) * 8);
      const pole = new THREE.Mesh(lampPoleGeo, lampPoleMat);
      pole.position.y = 2.1;
      pole.castShadow = true;
      lamp.add(pole);
      const arm = new THREE.Mesh(lampArmGeo, lampPoleMat);
      arm.position.set(-side * 0.45, 4.15, 0);
      lamp.add(arm);
      const bulb = new THREE.Mesh(lampBulbGeo, lampGlowMat);
      bulb.position.set(-side * 0.92, 3.96, 0);
      lamp.add(bulb);
      chunk.add(lamp);

      // Snow-dusted pine tree
      const tree = new THREE.Group();
      tree.position.set(side * (ROAD_WIDTH / 2 + 2.3), 0.25, 6 - (index % 2) * 12);
      const tr = new THREE.Mesh(trunkGeo, trunkMat);
      tr.position.y = 0.55;
      tree.add(tr);
      const c1 = new THREE.Mesh(pineCone1Geo, pineMat);
      c1.position.y = 1.85;
      c1.castShadow = true;
      tree.add(c1);
      const c2 = new THREE.Mesh(pineCone2Geo, pineMat);
      c2.position.y = 2.9;
      c2.castShadow = true;
      tree.add(c2);
      const sn = new THREE.Mesh(pineSnowGeo, roofMat);
      sn.position.y = 3.55;
      tree.add(sn);
      chunk.add(tree);

      // Colorful cartoon buildings flanking the avenue (3 per side spaced along chunk)
      for (let b = 0; b < 2; b++) {
        const bMatIdx = (index * 3 + b + (side > 0 ? 2 : 0)) % facadeMats.length;
        const hScale = 0.85 + ((index + b + (side > 0 ? 1 : 0)) % 3) * 0.26;
        const building = new THREE.Group();
        building.position.set(
          side * (ROAD_WIDTH / 2 + 6.9),
          0.1,
          b === 0 ? -6.5 : 6.5,
        );
        const body = new THREE.Mesh(buildingGeo, facadeMats[bMatIdx]);
        body.scale.set(1, hScale, 1);
        body.position.y = (9.5 * hScale) / 2;
        body.receiveShadow = true;
        building.add(body);

        const cap = new THREE.Mesh(buildingRoofCapGeo, roofMat);
        cap.position.y = 9.5 * hScale + 0.3;
        building.add(cap);

        // Occasional whimsical onion-dome tower for snowy storybook flair
        if ((index + b) % 2 === 0) {
          const trimMat = roofTrimMats[(index + b + (side > 0 ? 1 : 0)) % roofTrimMats.length];
          const base = new THREE.Mesh(onionBaseGeo, whiteMat);
          base.position.y = 9.5 * hScale + 1.3;
          building.add(base);
          const dome = new THREE.Mesh(onionDomeGeo, trimMat);
          dome.position.y = 9.5 * hScale + 2.9;
          dome.scale.set(1, 1.15, 1);
          building.add(dome);
          const spire = new THREE.Mesh(spireGeo, goldMat);
          spire.position.y = 9.5 * hScale + 4.9;
          building.add(spire);
        }
        chunk.add(building);
      }
    }

    return chunk;
  };

  const buildBearModel = (scale = 1) => {
    const group = new THREE.Group();
    const body = new THREE.Mesh(g(new THREE.BoxGeometry(1.15, 1.15, 0.9)), bearFurMat);
    body.position.set(0, 1.15, 0);
    body.castShadow = true;
    group.add(body);

    const belly = new THREE.Mesh(g(new THREE.BoxGeometry(0.75, 0.72, 0.14)), bearSnoutMat);
    belly.position.set(0, 1.05, 0.44);
    group.add(belly);

    const head = new THREE.Mesh(g(new THREE.BoxGeometry(0.86, 0.74, 0.78)), bearFurMat);
    head.position.set(0, 1.98, 0.08);
    head.castShadow = true;
    group.add(head);

    const snout = new THREE.Mesh(g(new THREE.BoxGeometry(0.42, 0.3, 0.28)), bearSnoutMat);
    snout.position.set(0, 1.88, 0.52);
    group.add(snout);

    const nose = new THREE.Mesh(g(new THREE.SphereGeometry(0.11, 10, 8)), eyeMat);
    nose.position.set(0, 1.98, 0.67);
    group.add(nose);

    const eyeGeo = g(new THREE.SphereGeometry(0.075, 8, 8));
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(g(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 10)), bearFurMat);
      ear.rotation.x = Math.PI / 2;
      ear.position.set(s * 0.34, 2.38, 0.08);
      group.add(ear);

      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(s * 0.2, 2.08, 0.46);
      group.add(eye);
    }

    // Scarf!
    const scarf = new THREE.Mesh(g(new THREE.BoxGeometry(0.95, 0.18, 0.88)), bearScarfMat);
    scarf.position.set(0, 1.62, 0.04);
    group.add(scarf);

    // Scarf ribbon draping down the back so the bear looks awesome from behind during boss chases
    const scarfBack = new THREE.Mesh(g(new THREE.BoxGeometry(0.26, 0.65, 0.12)), bearScarfMat);
    scarfBack.position.set(0.22, 1.28, -0.49);
    scarfBack.rotation.z = -0.18;
    scarfBack.rotation.x = 0.14;
    group.add(scarfBack);

    // Cute fluffy bear tail
    const tail = new THREE.Mesh(g(new THREE.SphereGeometry(0.2, 10, 8)), bearSnoutMat);
    tail.position.set(0, 0.72, -0.52);
    group.add(tail);

    const makePaw = (sx: number, sy: number, sz: number, w: number, h: number) => {
      const piv = new THREE.Group();
      piv.position.set(sx, sy, sz);
      const mesh = new THREE.Mesh(g(new THREE.BoxGeometry(w, h, w)), bearFurMat);
      mesh.position.y = -h / 2;
      mesh.castShadow = true;
      piv.add(mesh);
      group.add(piv);
      return piv;
    };

    const leftArm = makePaw(-0.72, 1.5, 0, 0.32, 0.78);
    const rightArm = makePaw(0.72, 1.5, 0, 0.32, 0.78);
    const leftLeg = makePaw(-0.34, 0.62, 0, 0.36, 0.62);
    const rightLeg = makePaw(0.34, 0.62, 0, 0.36, 0.62);

    const jaw = new THREE.Mesh(g(new THREE.BoxGeometry(0.34, 0.1, 0.18)), bearScarfMat);
    jaw.position.set(0, 1.76, 0.56);
    group.add(jaw);

    group.scale.setScalar(scale);
    return { group, leftArm, rightArm, leftLeg, rightLeg, jaw };
  };

  const buildObstacle = (kind: ObstacleKind, id: number): ObstacleInstance => {
    const group = new THREE.Group();
    const base: ObstacleInstance = {
      id,
      kind,
      lane: 1,
      group,
      hitHalfX: 0.62,
      minY: 0,
      maxY: 1.6,
      halfZ: 0.55,
      fallingStarted: false,
      active: false,
      speedBonus: 0,
      animSeed: Math.random() * Math.PI * 2,
    };

    if (kind === 'bear') {
      const bear = buildBearModel(0.86);
      group.add(bear.group);
      addShadowDisc(group, 1.05);
      base.hitHalfX = 0.64;
      base.maxY = 2.05;
      base.halfZ = 0.55;
      base.speedBonus = 5.5;
    } else if (kind === 'puck') {
      // Raised flying hockey puck — clearly SLIDE under!
      const puck = new THREE.Mesh(
        g(new THREE.CylinderGeometry(0.95, 0.95, 0.34, 24)),
        [puckSideMat, puckFaceMat, puckFaceMat],
      );
      puck.rotation.x = Math.PI / 2;
      puck.position.set(0, 1.62, 0);
      puck.castShadow = true;
      group.add(puck);
      addShadowDisc(group, 0.9);
      base.hitHalfX = 0.85;
      base.minY = 0.98;
      base.maxY = 2.35;
      base.halfZ = 0.42;
      base.speedBonus = 3.2;
    } else if (kind === 'judo') {
      // Low vaultable dojo judo mat hurdle — clearly JUMP over!
      const matRoll = new THREE.Mesh(
        g(new THREE.BoxGeometry(1.92, 0.88, 0.58)),
        judoMat,
      );
      matRoll.position.set(0, 0.48, 0);
      matRoll.castShadow = true;
      matRoll.receiveShadow = true;
      group.add(matRoll);
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(
          g(new THREE.BoxGeometry(0.14, 1.02, 0.64)),
          judoFrameMat,
        );
        post.position.set(s * 0.95, 0.51, 0);
        group.add(post);
      }
      addShadowDisc(group, 1.15);
      base.hitHalfX = 0.88;
      base.minY = 0;
      base.maxY = 0.92;
      base.halfZ = 0.42;
    } else if (kind === 'snowman') {
      const b1 = new THREE.Mesh(g(new THREE.SphereGeometry(0.62, 14, 12)), whiteMat);
      b1.position.y = 0.56;
      b1.castShadow = true;
      group.add(b1);
      const b2 = new THREE.Mesh(g(new THREE.SphereGeometry(0.45, 14, 12)), whiteMat);
      b2.position.y = 1.38;
      b2.castShadow = true;
      group.add(b2);
      const b3 = new THREE.Mesh(g(new THREE.SphereGeometry(0.32, 14, 12)), whiteMat);
      b3.position.y = 1.98;
      b3.castShadow = true;
      group.add(b3);
      const scarf = new THREE.Mesh(g(new THREE.TorusGeometry(0.36, 0.08, 8, 16)), bearScarfMat);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 1.7;
      group.add(scarf);
      const nose = new THREE.Mesh(g(new THREE.ConeGeometry(0.07, 0.34, 8)), carrotMat);
      nose.rotation.x = Math.PI / 2;
      nose.position.set(0, 1.98, 0.36);
      group.add(nose);
      const hatBrim = new THREE.Mesh(g(new THREE.CylinderGeometry(0.38, 0.38, 0.07, 14)), hatMat);
      hatBrim.position.y = 2.26;
      group.add(hatBrim);
      const hatTop = new THREE.Mesh(g(new THREE.CylinderGeometry(0.24, 0.26, 0.36, 14)), hatMat);
      hatTop.position.y = 2.46;
      group.add(hatTop);
      addShadowDisc(group, 0.85);
      base.hitHalfX = 0.58;
      base.maxY = 2.3;
      base.halfZ = 0.52;
    } else if (kind === 'icicle') {
      // Falling icicle with bright red ground warning ring
      const ring = new THREE.Mesh(g(new THREE.RingGeometry(0.55, 0.82, 24)), warningRingMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      group.add(ring);

      const icicle = new THREE.Mesh(g(new THREE.ConeGeometry(0.46, 2.3, 7)), iceMat);
      icicle.rotation.x = Math.PI; // Sharp point down
      icicle.position.y = 7.5;
      icicle.castShadow = true;
      group.add(icicle);

      base.warningRing = ring;
      base.icicleMesh = icicle;
      base.hitHalfX = 0.58;
      base.minY = 0;
      base.maxY = 2.2;
      base.halfZ = 0.55;
    }

    return base;
  };

  const buildCollectible = (kind: CollectibleKind, id: number): CollectibleInstance => {
    const group = new THREE.Group();
    if (kind === 'stick') {
      // Gleaming Golden Hockey Stick
      const pivot = new THREE.Group();
      const shaft = new THREE.Mesh(g(new THREE.BoxGeometry(0.11, 1.35, 0.09)), goldMat);
      shaft.position.set(0.1, 0.15, 0);
      shaft.rotation.z = -0.32;
      pivot.add(shaft);
      const blade = new THREE.Mesh(g(new THREE.BoxGeometry(0.56, 0.18, 0.1)), goldMat);
      blade.position.set(-0.34, -0.45, 0);
      blade.rotation.z = 0.12;
      pivot.add(blade);
      const grip = new THREE.Mesh(g(new THREE.BoxGeometry(0.13, 0.25, 0.11)), stickTapeMat);
      grip.position.set(0.28, 0.68, 0);
      grip.rotation.z = -0.32;
      pivot.add(grip);
      group.add(pivot);
    } else {
      // Vodka-free "Power Tea" cup on saucer + halo ring
      const saucer = new THREE.Mesh(g(new THREE.CylinderGeometry(0.42, 0.34, 0.07, 16)), teaCupMat);
      saucer.position.y = -0.25;
      group.add(saucer);
      const cup = new THREE.Mesh(g(new THREE.CylinderGeometry(0.28, 0.22, 0.42, 16)), teaCupMat);
      cup.position.y = -0.02;
      group.add(cup);
      const tea = new THREE.Mesh(g(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 14)), teaLiquidMat);
      tea.position.y = 0.17;
      group.add(tea);
      const handle = new THREE.Mesh(g(new THREE.TorusGeometry(0.13, 0.038, 8, 12)), goldMat);
      handle.position.set(0.27, -0.01, 0);
      group.add(handle);
      const sign = new THREE.Mesh(g(new THREE.PlaneGeometry(0.95, 0.36)), teaLabelMat);
      sign.position.set(0, 0.56, 0);
      group.add(sign);
    }
    return {
      id,
      kind,
      lane: 1,
      group,
      active: false,
      baseY: 1.05,
      phase: Math.random() * Math.PI * 2,
    };
  };

  const buildSnowParticles = (maxCount: number) => {
    const geo = g(new THREE.BufferGeometry());
    const positions = new Float32Array(maxCount * 3);
    const speeds = new Float32Array(maxCount);
    for (let i = 0; i < maxCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 28;
      positions[i * 3 + 1] = Math.random() * 14 + 0.5;
      positions[i * 3 + 2] = Math.random() * 58 - 44;
      speeds[i] = 2.6 + Math.random() * 3.8;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pMat = m(
      new THREE.PointsMaterial({
        map: snowTex,
        color: 0xffffff,
        size: 0.34,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    const points = new THREE.Points(geo, pMat);
    points.frustumCulled = false;
    return {
      points,
      positions,
      speeds,
      setCount: (count: number) => {
        geo.setDrawRange(0, Math.min(maxCount, count));
      },
    };
  };

  return {
    shadowTex,
    snowTex,
    buildChunk,
    buildObstacle,
    buildCollectible,
    buildBossBear: () => buildBearModel(1.26),
    buildSnowParticles,
    dispose: () => {
      geos.forEach((x) => x.dispose());
      mats.forEach((x) => x.dispose());
      texs.forEach((x) => x.dispose());
    },
  };
}

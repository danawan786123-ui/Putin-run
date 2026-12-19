import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sound } from './audio';
import { createHeroController, type HeroController } from './hero';
import {
  dateKeyToSeed,
  getTodayKey,
  loadProgress,
  mulberry32,
  recordRunCompletion,
  updateSetting,
} from './storage';
import {
  FUNNY_CRASH_CAPTIONS,
  type CollectibleKind,
  type GamePhase,
  type GraphicsQuality,
  type HeroClipName,
  type HudSnapshot,
  type ObstacleKind,
  type StoredProgress,
} from './types';
import {
  BASE_SPEED,
  BOSS_DURATION,
  BOSS_INTERVAL,
  checkObstacleOverlap,
  clampLane,
  computeSpeedLevel,
  computeTargetSpeed,
  getHeroMaxY,
  MAX_LIVES,
  MAX_SPEED,
  shouldTriggerBoss,
} from './rules';
import {
  CHUNK_COUNT,
  CHUNK_LENGTH,
  createSharedWorldAssets,
  LANE_X,
  type CollectibleInstance,
  type ObstacleInstance,
  type SharedWorldAssets,
} from './worldBuilder';

const GRAVITY = -34;
const JUMP_VELOCITY = 13.8;
const SLIDE_DURATION = 0.68;
const FALL_DURATION = 1.25;
const INVULN_DURATION = 1.8;
const SHIELD_DURATION = 8.0;

const _camTarget = new THREE.Vector3();
const _camPos = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private frontFillLight: THREE.DirectionalLight;
  private world: SharedWorldAssets;
  private hero: HeroController;
  private chunks: THREE.Group[] = [];
  private obstacles: ObstacleInstance[] = [];
  private collectibles: CollectibleInstance[] = [];
  private bossBear: ReturnType<SharedWorldAssets['buildBossBear']>;
  private snow: ReturnType<SharedWorldAssets['buildSnowParticles']>;
  private heroShadow: THREE.Mesh;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private lastTime = 0;
  private disposed = false;
  private lastHudPush = 0;

  // Progress & settings
  private progress: StoredProgress;

  // Run state
  private phase: GamePhase = 'menu';
  private isDaily = false;
  private dailyDate = getTodayKey();
  private rng: () => number = Math.random;
  private score = 0;
  private rawScore = 0;
  private sticks = 0;
  private lives = MAX_LIVES;
  private speed = BASE_SPEED;
  private speedLevel = 1;
  private nextBossScore = BOSS_INTERVAL;
  private bossActive = false;
  private bossRemaining = 0;
  private bossWarningTimer = 0;
  private runElapsed = 0;
  private newBest = false;
  private customHeroName: string | null = null;

  // Hero physics
  private targetLane = 1;
  private heroX = 0;
  private heroY = 0;
  private heroVelY = 0;
  private isGrounded = true;
  private slideTimer = 0;
  private shieldTimer = 0;
  private invulnTimer = 0;
  private fallTimer = 0;
  private recoveryTimer = 0;
  private victoryTimer = 0;
  private crashShake = 0;
  private pendingGameOver = false;

  // Spawner
  private spawnTimer = 0.8;
  private nextEntityId = 1;

  // Events for React HUD
  private oofSeq = 0;
  private oofEvent: HudSnapshot['oofEvent'] = null;
  private oofTimer = 0;
  private popupSeq = 0;
  private popupEvent: HudSnapshot['popupEvent'] = null;
  private popupTimer = 0;

  // Input tracking
  private swipeStartX = 0;
  private swipeStartY = 0;
  private swipeStartTime = 0;
  private swipeHandled = false;

  // Cleanup refs
  private cleanupListeners: Array<() => void> = [];

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.progress = loadProgress();
    sound.setSoundEnabled(this.progress.soundOn);
    sound.setMusicEnabled(this.progress.musicOn);

    this.isSoftwareGl = detectSoftwareGl();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // Scene & crisp snowy winter daylight sky
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x4c96d8);
    this.scene.fog = new THREE.Fog(0x84c4ed, 30, 122);

    // Studio environment reflections for golden hockey sticks & ice
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera (portrait-friendly FOV)
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(w < h ? 62 : 52, w / h, 0.2, 160);
    this.camera.position.set(0, 3.2, 5.4);
    this.camera.lookAt(0, 1.4, -2);

    // Balanced 3-Point Winter Daylight Rig (warm sun key + cool sky hemi + gentle fill)
    const hemi = new THREE.HemisphereLight(0xd4ebff, 0x5c7596, 0.65);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xffe9c2, 1.12);
    this.sunLight.position.set(14, 24, 16);
    this.sunLight.castShadow = !this.isSoftwareGl && this.progress.quality !== 'low';
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 70;
    this.sunLight.shadow.camera.left = -16;
    this.sunLight.shadow.camera.right = 16;
    this.sunLight.shadow.camera.top = 18;
    this.sunLight.shadow.camera.bottom = -18;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    // Gentle front fill light for crisp suit/hair detail without blowing out snow
    this.frontFillLight = new THREE.DirectionalLight(0xf0f6ff, 0.36);
    this.frontFillLight.position.set(0, 4.5, 10);
    this.scene.add(this.frontFillLight);

    // Shared world assets
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.world = createSharedWorldAssets(maxAniso);

    // Build scrolling street chunks
    for (let i = 0; i < CHUNK_COUNT; i++) {
      const chunk = this.world.buildChunk(i);
      chunk.position.z = -i * CHUNK_LENGTH + 14;
      this.scene.add(chunk);
      this.chunks.push(chunk);
    }

    // Build hero
    this.hero = createHeroController();
    this.hero.setFacingFront(true, true);
    this.hero.playClip('Victory', true);
    this.scene.add(this.hero.root);

    // Build hero contact shadow
    const heroShadowGeo = new THREE.PlaneGeometry(1.45, 1.45);
    const heroShadowMat = new THREE.MeshBasicMaterial({
      map: this.world.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    });
    this.heroShadow = new THREE.Mesh(heroShadowGeo, heroShadowMat);
    this.heroShadow.rotation.x = -Math.PI / 2;
    this.heroShadow.position.y = 0.03;
    this.heroShadow.name = 'HeroContactShadow';
    this.scene.add(this.heroShadow);

    // Pre-build reusable obstacle pool
    const poolSpec: Array<[ObstacleKind, number]> = [
      ['bear', 5],
      ['puck', 5],
      ['judo', 5],
      ['snowman', 5],
      ['icicle', 4],
    ];
    for (const [kind, count] of poolSpec) {
      for (let i = 0; i < count; i++) {
        const obs = this.world.buildObstacle(kind, this.nextEntityId++);
        obs.group.visible = false;
        this.scene.add(obs.group);
        this.obstacles.push(obs);
      }
    }

    // Pre-build reusable collectible pool
    for (let i = 0; i < 18; i++) {
      const col = this.world.buildCollectible('stick', this.nextEntityId++);
      col.group.visible = false;
      this.scene.add(col.group);
      this.collectibles.push(col);
    }
    for (let i = 0; i < 4; i++) {
      const tea = this.world.buildCollectible('tea', this.nextEntityId++);
      tea.group.visible = false;
      this.scene.add(tea.group);
      this.collectibles.push(tea);
    }

    // Giant Boss Bear
    this.bossBear = this.world.buildBossBear();
    this.bossBear.group.visible = false;
    this.scene.add(this.bossBear.group);

    // Snow particles (max 420, draw range controlled by quality setting)
    this.snow = this.world.buildSnowParticles(420);
    this.scene.add(this.snow.points);

    this.applyQuality(this.progress.quality);
    this.resize();
    this.bindEvents();
    this.exposeTestHook();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Support ?autostart=1 to skip menu directly into active gameplay
    const autostart =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1';
    if (autostart) {
      this.startRun(false);
    } else {
      this.pushHud(true);
    }
    this.lastTime = performance.now();
    this.tick();
  }

  private exposeTestHook(): void {
    (window as unknown as Record<string, unknown>).__PUTIN_RUN__ = {
      start: (daily = false) => this.startRun(daily),
      lane: (delta: number) => this.changeLane(delta),
      jump: () => this.jump(),
      slide: () => this.slide(),
      triggerCrash: () => this.handleHit(true),
      triggerBoss: () => {
        this.rawScore = Math.max(this.rawScore, this.nextBossScore - 5);
        this.score = Math.floor(this.rawScore);
        this.startBossMoment();
      },
      getState: () => ({
        phase: this.phase,
        score: this.score,
        lives: this.lives,
        lane: this.targetLane,
        heroY: Number(this.heroY.toFixed(2)),
        activeClip: this.hero.activeClip,
        bossActive: this.bossActive,
        hasShield: this.shieldTimer > 0,
      }),
    };
  }

  public getProgress(): StoredProgress {
    return this.progress;
  }

  public setSoundEnabled(enabled: boolean): void {
    this.progress = updateSetting(this.progress, 'soundOn', enabled);
    sound.setSoundEnabled(enabled);
  }

  public setMusicEnabled(enabled: boolean): void {
    this.progress = updateSetting(this.progress, 'musicOn', enabled);
    sound.setMusicEnabled(enabled);
  }

  public setQuality(quality: GraphicsQuality): void {
    this.progress = updateSetting(this.progress, 'quality', quality);
    this.applyQuality(quality);
  }

  private applyQuality(quality: GraphicsQuality): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
    } else if (quality === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
    }
    const snowCount = quality === 'low' ? 140 : quality === 'medium' ? 270 : 420;
    this.snow.setCount(snowCount);
    const fogFar = quality === 'low' ? 88 : quality === 'medium' ? 118 : 148;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.far = fogFar;
    }
  }

  public async loadCustomHeroFBX(
    skinFile: File,
    animFiles: File[],
  ): Promise<{ name: string; loadedClips: HeroClipName[] }> {
    const res = await this.hero.loadCustomFBX(skinFile, animFiles);
    this.customHeroName = res.name;
    this.pushHud(true);
    return res;
  }

  public resetDefaultHero(): void {
    this.hero.resetBuiltIn();
    this.customHeroName = null;
    this.hero.setFacingFront(this.phase === 'menu', true);
    this.hero.playClip(this.phase === 'menu' ? 'Victory' : 'Running', true);
    this.pushHud(true);
  }

  public startRun(daily = false): void {
    sound.unlock();
    sound.startMusic();
    sound.setBossMusic(false);

    this.isDaily = daily;
    this.dailyDate = getTodayKey();
    this.rng = daily ? mulberry32(dateKeyToSeed(this.dailyDate)) : Math.random;

    this.phase = 'playing';
    this.score = 0;
    this.rawScore = 0;
    this.sticks = 0;
    this.lives = MAX_LIVES;
    this.speed = BASE_SPEED;
    this.speedLevel = 1;
    this.nextBossScore = BOSS_INTERVAL;
    this.bossActive = false;
    this.bossRemaining = 0;
    this.bossWarningTimer = 0;
    this.runElapsed = 0;
    this.newBest = false;

    this.targetLane = 1;
    this.heroX = 0;
    this.heroY = 0;
    this.heroVelY = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.shieldTimer = 0;
    this.invulnTimer = 0;
    this.fallTimer = 0;
    this.recoveryTimer = 0;
    this.victoryTimer = 0;
    this.crashShake = 0;
    this.pendingGameOver = false;
    this.oofEvent = null;
    this.popupEvent = null;

    this.hero.root.position.set(0, 0, 0);
    this.hero.root.rotation.set(0, 0, 0);
    this.hero.shieldMesh.visible = false;
    this.hero.setFacingFront(false, true);
    this.hero.setInvulnerableFlash(false, 0);
    this.hero.playClip('Running', true);

    // Clear active entities instantly for <1s restart
    for (const o of this.obstacles) {
      o.active = false;
      o.group.visible = false;
    }
    for (const c of this.collectibles) {
      c.active = false;
      c.group.visible = false;
    }
    this.bossBear.group.visible = false;

    // Seed initial runway rhythm so player sees fun action immediately
    this.spawnTimer = 0.65;
    this.spawnCollectibleLine(1, -20, 3);
    this.spawnObstacle('judo', 1, -34);

    this.pushHud(true);
  }

  public goMenu(): void {
    this.phase = 'menu';
    sound.setBossMusic(false);
    sound.stopMusic();
    this.bossActive = false;
    this.bossBear.group.visible = false;
    this.hero.root.position.set(0, 0, 0);
    this.hero.root.rotation.set(0, 0, 0);
    this.hero.setInvulnerableFlash(false, 0);
    this.hero.setFacingFront(true, false);
    this.hero.playClip('Victory', true);
    this.pushHud(true);
  }

  public changeLane(delta: number): void {
    if (this.phase !== 'playing' && this.phase !== 'boss') return;
    const next = clampLane(this.targetLane, delta);
    if (next !== this.targetLane) {
      this.targetLane = next;
      sound.playLane();
    }
  }

  public jump(): void {
    if (this.phase !== 'playing' && this.phase !== 'boss') return;
    if (!this.isGrounded) return;
    this.isGrounded = false;
    this.heroVelY = JUMP_VELOCITY;
    this.slideTimer = 0;
    this.hero.playClip('Jump', true);
    sound.playJump();
  }

  public slide(): void {
    if (this.phase !== 'playing' && this.phase !== 'boss') return;
    if (!this.isGrounded) {
      // Fast-drop slam into slide!
      this.heroVelY = Math.min(this.heroVelY, -22);
    }
    this.slideTimer = SLIDE_DURATION;
    this.hero.playClip('Slide', true);
    sound.playSlide();
  }

  private showPopup(text: string, color = '#facc15'): void {
    this.popupSeq += 1;
    this.popupEvent = { id: this.popupSeq, text, color };
    this.popupTimer = 0.85;
  }

  private startBossMoment(): void {
    this.bossActive = true;
    this.phase = 'boss';
    this.bossRemaining = BOSS_DURATION;
    this.bossWarningTimer = 1.6;
    this.nextBossScore += BOSS_INTERVAL;
    this.bossBear.group.visible = true;
    // Frame the roaring bear dramatically flanking right behind the hero's shoulder — never blocking hero or camera!
    const offsetSide = this.heroX > 1.0 ? -2.0 : 2.0;
    this.bossBear.group.position.set(this.heroX + offsetSide, 0, 1.35);
    this.bossBear.group.rotation.y = Math.PI + (offsetSide > 0 ? 0.24 : -0.24);
    this.crashShake = 0.45;
    sound.playBearRoar();
    sound.setBossMusic(true);
    this.showPopup('GIANT BEAR CHASE!', '#f87171');
    this.pushHud(true);
  }

  private endBossMoment(): void {
    this.bossActive = false;
    this.phase = 'playing';
    this.bossBear.group.visible = false;
    sound.setBossMusic(false);
    sound.playCheer();
    this.rawScore += 300;
    this.score = Math.floor(this.rawScore);
    this.victoryTimer = 0.85;
    this.hero.playClip('Victory', true);
    this.showPopup('BEAR ESCAPED! +300', '#4ade80');
    this.pushHud(true);
  }

  private spawnObstacle(kind: ObstacleKind, lane: number, z: number): ObstacleInstance | null {
    const slot = this.obstacles.find((o) => !o.active && o.kind === kind);
    if (!slot) return null;
    slot.active = true;
    slot.lane = lane;
    slot.fallingStarted = false;
    slot.group.visible = true;
    slot.group.position.set(LANE_X[lane], 0, z);
    if (slot.kind === 'icicle' && slot.icicleMesh) {
      slot.icicleMesh.position.y = 8.4;
      slot.icicleMesh.rotation.z = 0;
    }
    return slot;
  }

  private spawnCollectibleLine(lane: number, startZ: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const slot = this.collectibles.find((c) => !c.active && c.kind === 'stick');
      if (!slot) break;
      slot.active = true;
      slot.lane = lane;
      slot.baseY = 1.05;
      slot.group.visible = true;
      slot.group.position.set(LANE_X[lane], slot.baseY, startZ - i * 3.1);
    }
  }

  private spawnPowerTea(lane: number, z: number): void {
    const slot = this.collectibles.find((c) => !c.active && c.kind === 'tea');
    if (!slot) return;
    slot.active = true;
    slot.lane = lane;
    slot.baseY = 1.15;
    slot.group.visible = true;
    slot.group.position.set(LANE_X[lane], slot.baseY, z);
  }

  private spawnPattern(): void {
    const z = -76;
    const lane = Math.floor(this.rng() * 3);
    const pool: ObstacleKind[] = ['bear', 'puck', 'judo', 'snowman', 'icicle'];
    const kind = pool[Math.floor(this.rng() * pool.length)];

    this.spawnObstacle(kind, lane, z);

    // Optional second obstacle in a different lane (never block all 3 lanes!)
    if (this.rng() < (this.bossActive ? 0.72 : 0.45)) {
      const otherLanes = [0, 1, 2].filter((l) => l !== lane);
      const lane2 = otherLanes[Math.floor(this.rng() * otherLanes.length)];
      const kind2 = pool[Math.floor(this.rng() * pool.length)];
      this.spawnObstacle(kind2, lane2, z - (this.rng() < 0.5 ? 0 : 4));

      // Place golden hockey sticks in the guaranteed safe lane
      const safeLane = [0, 1, 2].find((l) => l !== lane && l !== lane2) ?? 0;
      if (this.rng() < 0.65) {
        this.spawnCollectibleLine(safeLane, z + 3, 3);
      }
    } else if (this.rng() < 0.78) {
      const stickLane = (lane + 1 + Math.floor(this.rng() * 2)) % 3;
      this.spawnCollectibleLine(stickLane, z + 2, 3);
    }

    // Occasional Power Tea shield pickup
    if (this.shieldTimer <= 0 && this.rng() < 0.14) {
      const teaLane = (lane + 2) % 3;
      this.spawnPowerTea(teaLane, z - 8);
    }
  }

  private handleHit(bypassShield = false): void {
    if (this.phase === 'falling' || this.phase === 'gameover') return;
    if (this.invulnTimer > 0 && !bypassShield) return;

    // Power Tea shield absorbs the crash!
    if (this.shieldTimer > 0 && !bypassShield) {
      this.shieldTimer = 0;
      this.hero.shieldMesh.visible = false;
      this.invulnTimer = 1.1;
      this.crashShake = 0.25;
      sound.playShieldPop();
      this.oofSeq += 1;
      this.oofEvent = {
        id: this.oofSeq,
        caption: 'Power tea blocked it!',
        shieldSave: true,
      };
      this.oofTimer = 0.95;
      this.pushHud(true);
      return;
    }

    this.lives = Math.max(0, this.lives - 1);
    this.crashShake = 0.58;
    this.slideTimer = 0;
    this.fallTimer = FALL_DURATION;
    this.phase = 'falling';
    this.pendingGameOver = this.lives <= 0;

    // Pull boss bear briefly aside during slow-mo fall so hero tumble & OOF starburst are 100% clear
    if (this.bossActive) {
      this.bossBear.group.visible = false;
    }

    // Turn hero briefly so player sees the untouched face during slow-mo funny fall!
    this.hero.setFacingFront(true, false);
    this.hero.playClip('Hit', true);
    this.recoveryTimer = 0.14; // quick transition into Falling clip with 0.15s crossfade

    sound.playCrash();
    const caption =
      FUNNY_CRASH_CAPTIONS[Math.floor(Math.random() * FUNNY_CRASH_CAPTIONS.length)];
    this.oofSeq += 1;
    this.oofEvent = { id: this.oofSeq, caption, shieldSave: false };
    this.oofTimer = 1.25;

    // Clear nearby obstacles right around the hero so recovery feels fair
    for (const o of this.obstacles) {
      if (o.active && o.group.position.z > -12 && o.group.position.z < 6) {
        o.active = false;
        o.group.visible = false;
      }
    }

    this.pushHud(true);
  }

  private finishGameOver(): void {
    this.phase = 'gameover';
    sound.setBossMusic(false);
    const result = recordRunCompletion(this.progress, this.score, this.isDaily);
    this.progress = result.updated;
    this.newBest = result.newBest;
    if (this.newBest) {
      sound.playCheer();
    }
    this.pushHud(true);
  }

  private updateSimulation(rawDelta: number): void {
    const dt = Math.min(rawDelta, 0.05);
    const now = performance.now();

    if (this.oofEvent) {
      this.oofTimer -= dt;
      if (this.oofTimer <= 0) {
        this.oofEvent = null;
        this.pushHud(true);
      }
    }
    if (this.popupEvent) {
      this.popupTimer -= dt;
      if (this.popupTimer <= 0) {
        this.popupEvent = null;
        this.pushHud(true);
      }
    }

    // Slow-motion during crash fall!
    const timeScale = this.phase === 'falling' ? 0.34 : 1.0;
    const simDt = dt * timeScale;

    // Snowstorm always blows gently even on menu
    const snowSpeed =
      this.phase === 'menu' ? 6.5 : this.speed * (this.bossActive ? 1.35 : 0.95);
    const pos = this.snow.positions;
    const spds = this.snow.speeds;
    for (let i = 0; i < spds.length; i++) {
      const idx = i * 3;
      pos[idx + 1] -= spds[i] * dt;
      pos[idx + 2] += snowSpeed * dt * 0.65;
      pos[idx] += Math.sin(now * 0.001 + i) * 0.6 * dt;
      if (pos[idx + 1] < 0 || pos[idx + 2] > 14) {
        pos[idx] = (Math.random() - 0.5) * 28;
        pos[idx + 1] = 10 + Math.random() * 5;
        pos[idx + 2] = -42 + Math.random() * 14;
      }
    }
    (this.snow.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    // Shake decay
    this.crashShake = Math.max(0, this.crashShake - dt * 1.45);

    if (this.phase === 'menu') {
      // Gentle scenic boulevard scroll behind cheering hero
      for (const chunk of this.chunks) {
        chunk.position.z += 4.2 * dt;
        if (chunk.position.z > CHUNK_LENGTH * 1.2) {
          chunk.position.z -= CHUNK_COUNT * CHUNK_LENGTH;
        }
      }
      this.hero.update(dt, 0);
      this.updateCamera(dt);
      return;
    }

    if (this.phase === 'gameover') {
      this.hero.update(dt * 0.5, 0);
      this.updateCamera(dt);
      return;
    }

    if (this.phase === 'falling') {
      this.fallTimer -= dt;
      if (this.recoveryTimer > 0) {
        this.recoveryTimer -= dt;
        if (this.recoveryTimer <= 0) {
          this.hero.playClip('Falling', true);
        }
      }
      // Update hero mixer at slow-mo rate for hilarious tumble!
      this.hero.update(dt * 0.85, 0);
      this.heroY = Math.max(0, this.heroY - dt * 2.2);
      this.hero.root.position.set(this.heroX, this.heroY, 0);

      if (this.fallTimer <= 0) {
        if (this.pendingGameOver) {
          this.finishGameOver();
        } else {
          // Recover smoothly and keep running!
          this.phase = this.bossActive ? 'boss' : 'playing';
          if (this.bossActive) {
            this.bossBear.group.visible = true;
          }
          this.invulnTimer = INVULN_DURATION;
          this.hero.setFacingFront(false, false);
          this.hero.playClip('Running', true);
          this.pushHud(true);
        }
      }
      this.updateCamera(dt);
      return;
    }

    // Active playing or boss chase!
    this.runElapsed += simDt;
    const speedLevel = computeSpeedLevel(this.score);
    if (speedLevel > this.speedLevel) {
      this.speedLevel = speedLevel;
      this.showPopup(`SPEED UP! Lv.${speedLevel}`, '#38bdf8');
    }
    const targetSpeed = computeTargetSpeed(speedLevel, this.bossActive);
    this.speed = THREE.MathUtils.damp(this.speed, targetSpeed, 2.2, simDt);

    // Distance score
    this.rawScore += simDt * (this.speed * 1.15);
    this.score = Math.floor(this.rawScore);

    // Boss trigger every 1500 points!
    if (shouldTriggerBoss(this.score, this.nextBossScore, this.bossActive)) {
      this.startBossMoment();
    }

    if (this.bossActive) {
      this.bossRemaining -= simDt;
      if (this.bossWarningTimer > 0) this.bossWarningTimer -= simDt;
      // Animate giant bear flanking right behind the hero's shoulder so both hero & road stay clear
      const targetBearZ = 1.45 + Math.sin(this.runElapsed * 2.4) * 0.4;
      const offsetSide = this.heroX > 1.0 ? -2.0 : 2.0;
      this.bossBear.group.position.z = THREE.MathUtils.damp(
        this.bossBear.group.position.z,
        targetBearZ,
        4.0,
        simDt,
      );
      this.bossBear.group.position.x = THREE.MathUtils.damp(
        this.bossBear.group.position.x,
        this.heroX + offsetSide,
        3.5,
        simDt,
      );
      this.bossBear.group.rotation.y = THREE.MathUtils.damp(
        this.bossBear.group.rotation.y,
        Math.PI + (offsetSide > 0 ? 0.24 : -0.24),
        4.0,
        simDt,
      );
      const bSwing = Math.sin(this.runElapsed * 11) * 0.72;
      this.bossBear.leftArm.rotation.x = bSwing;
      this.bossBear.rightArm.rotation.x = -bSwing;
      this.bossBear.leftLeg.rotation.x = -bSwing * 0.8;
      this.bossBear.rightLeg.rotation.x = bSwing * 0.8;
      this.bossBear.group.position.y = Math.abs(Math.sin(this.runElapsed * 11)) * 0.36;
      this.bossBear.jaw.scale.y = 1 + Math.abs(Math.sin(this.runElapsed * 8)) * 0.8;

      if (this.bossRemaining <= 0) {
        this.endBossMoment();
      }
    }

    // Timers
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - simDt);
      this.hero.setInvulnerableFlash(this.invulnTimer > 0, this.runElapsed);
    }
    if (this.shieldTimer > 0) {
      this.shieldTimer = Math.max(0, this.shieldTimer - simDt);
      this.hero.shieldMesh.visible = true;
      if (this.shieldTimer <= 0) {
        this.hero.shieldMesh.visible = false;
      }
    }
    if (this.victoryTimer > 0) {
      this.victoryTimer -= simDt;
      if (this.victoryTimer <= 0 && this.isGrounded && this.slideTimer <= 0) {
        this.hero.playClip('Running');
      }
    }

    // Smooth lane switching + subtle lean
    const desiredX = LANE_X[this.targetLane];
    const prevX = this.heroX;
    this.heroX = THREE.MathUtils.damp(this.heroX, desiredX, 15, simDt);
    const vx = (this.heroX - prevX) / Math.max(simDt, 0.001);
    this.hero.root.rotation.z = THREE.MathUtils.damp(
      this.hero.root.rotation.z,
      THREE.MathUtils.clamp(-vx * 0.032, -0.22, 0.22),
      12,
      simDt,
    );

    // Jump & gravity
    if (!this.isGrounded) {
      this.heroVelY += GRAVITY * simDt;
      this.heroY += this.heroVelY * simDt;
      if (this.heroY <= 0) {
        this.heroY = 0;
        this.heroVelY = 0;
        this.isGrounded = true;
        if (this.slideTimer <= 0 && this.victoryTimer <= 0) {
          this.hero.playClip('Running');
        }
      }
    }

    // Slide timer
    if (this.slideTimer > 0) {
      this.slideTimer -= simDt;
      if (this.slideTimer <= 0 && this.isGrounded && this.victoryTimer <= 0) {
        this.hero.playClip('Running');
      }
    }

    this.hero.root.position.set(this.heroX, this.heroY, 0);
    this.hero.update(simDt, (this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED));

    // Grounded contact shadow tracks hero X & shrinks when jumping
    this.heroShadow.position.x = this.heroX;
    this.heroShadow.scale.setScalar(THREE.MathUtils.clamp(1 - this.heroY * 0.16, 0.45, 1));

    // Scroll city street chunks
    for (const chunk of this.chunks) {
      chunk.position.z += this.speed * simDt;
      if (chunk.position.z > CHUNK_LENGTH * 1.15) {
        chunk.position.z -= CHUNK_COUNT * CHUNK_LENGTH;
      }
    }

    // Spawn rhythm
    this.spawnTimer -= simDt;
    if (this.spawnTimer <= 0) {
      this.spawnPattern();
      const baseInterval = THREE.MathUtils.clamp(1.25 - (this.speed - BASE_SPEED) * 0.032, 0.56, 1.25);
      this.spawnTimer = baseInterval * (this.bossActive ? 0.85 : 1);
    }

    // Update obstacles & check collisions
    const heroMinY = this.heroY;
    const heroMaxY = getHeroMaxY(this.heroY, this.slideTimer > 0);
    const heroHalfX = 0.42;

    for (const o of this.obstacles) {
      if (!o.active) continue;
      o.group.position.z += (this.speed + o.speedBonus) * simDt;

      // Per-type lively animation
      if (o.kind === 'puck') {
        o.group.children[0].rotation.z += simDt * 7.5;
      } else if (o.kind === 'bear') {
        o.group.children[0].position.y =
          Math.abs(Math.sin(this.runElapsed * 9 + o.animSeed)) * 0.16;
      } else if (o.kind === 'icicle' && o.icicleMesh && o.warningRing) {
        const z = o.group.position.z;
        const pulse = 0.85 + Math.sin(this.runElapsed * 16) * 0.2;
        o.warningRing.scale.setScalar(pulse);
        if (z > -28 && o.icicleMesh.position.y > 1.15) {
          o.icicleMesh.position.y = Math.max(1.15, o.icicleMesh.position.y - 21 * simDt);
        }
      }

      // Collision check
      const icicleReady =
        o.kind !== 'icicle' ||
        !o.icicleMesh ||
        o.icicleMesh.position.y < heroMaxY + 0.5;
      if (
        icicleReady &&
        checkObstacleOverlap(
          this.heroX,
          heroMinY,
          heroMaxY,
          heroHalfX,
          o.group.position.x,
          o.group.position.z,
          { minY: o.minY, maxY: o.maxY, halfX: o.hitHalfX, halfZ: o.halfZ },
        )
      ) {
        o.active = false;
        o.group.visible = false;
        this.handleHit(false);
        break;
      }

      if (o.group.position.z > 14) {
        o.active = false;
        o.group.visible = false;
      }
    }

    // Update collectibles
    for (const c of this.collectibles) {
      if (!c.active) continue;
      c.group.position.z += this.speed * simDt;
      c.group.position.y = c.baseY + Math.sin(this.runElapsed * 4.5 + c.phase) * 0.18;
      c.group.rotation.y += simDt * (c.kind === 'stick' ? 3.2 : 1.4);

      const dz = Math.abs(c.group.position.z);
      const dx = Math.abs(c.group.position.x - this.heroX);
      if (dz < 1.0 && dx < 1.05 && this.heroY < 2.2) {
        c.active = false;
        c.group.visible = false;
        if (c.kind === 'stick') {
          this.sticks += 1;
          this.rawScore += 25;
          this.score = Math.floor(this.rawScore);
          sound.playCoin();
          this.showPopup('+25', '#facc15');
        } else {
          this.shieldTimer = SHIELD_DURATION;
          this.hero.shieldMesh.visible = true;
          sound.playPowerTea();
          this.showPopup('POWER TEA SHIELD!', '#38bdf8');
        }
        this.pushHud(true);
        continue;
      }

      if (c.group.position.z > 14) {
        c.active = false;
        c.group.visible = false;
      }
    }

    this.updateCamera(dt);
    this.pushHud(false);
  }

  private updateCamera(dt: number): void {
    const shakeX =
      this.crashShake > 0 ? (Math.random() - 0.5) * this.crashShake * 0.85 : 0;
    const shakeY =
      this.crashShake > 0 ? (Math.random() - 0.5) * this.crashShake * 0.65 : 0;

    if (this.phase === 'menu') {
      // Hero front showcase angle so the untouched face beams brightly!
      _camPos.set(0.35, 2.25, 4.15);
      _camTarget.set(0, 1.32, 0);
    } else if (this.phase === 'falling') {
      // Pull smoothly around side-front to catch the slow-mo funny fall & untouched face
      _camPos.set(this.heroX + 1.4 + shakeX, 2.35 + shakeY, 4.5);
      _camTarget.set(this.heroX, 0.85, 0.2);
    } else if (this.phase === 'gameover') {
      _camPos.set(this.heroX + 1.8, 2.6, 4.8);
      _camTarget.set(this.heroX, 0.75, 0.3);
    } else if (this.bossActive) {
      // Elevated heroic chase camera looking clearly past the flanking giant bear down the avenue
      const slideDrop = this.slideTimer > 0 ? -0.35 : 0;
      _camPos.set(
        this.heroX * 0.62 + shakeX,
        4.85 + slideDrop + this.heroY * 0.22 + shakeY,
        8.6,
      );
      _camTarget.set(this.heroX * 0.56, 1.45 + this.heroY * 0.2, -5.8);
    } else {
      // Dynamic third-person chase camera behind & slightly above runner
      const slideDrop = this.slideTimer > 0 ? -0.45 : 0;
      _camPos.set(
        this.heroX * 0.68 + shakeX,
        3.95 + slideDrop + this.heroY * 0.28 + shakeY,
        6.75,
      );
      _camTarget.set(this.heroX * 0.52, 1.35 + this.heroY * 0.22, -6.5);
    }

    this.camera.position.lerp(_camPos, 1 - Math.exp(-8 * dt));
    this.camera.lookAt(_camTarget);

    // Subtle FOV punch when speeding up or during boss chase
    const targetFov =
      (this.container.clientWidth < this.container.clientHeight ? 62 : 52) +
      ((this.speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)) * 10 +
      (this.bossActive ? 4 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      this.camera.updateProjectionMatrix();
    }

    // Keep front fill light aimed at hero so face stays bright
    this.frontFillLight.position.set(this.heroX + 1.2, 4.2, 9.5);
  }

  private pushHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 75) return;
    this.lastHudPush = now;
    if (typeof document !== 'undefined') {
      document.body.dataset.state =
        this.phase === 'menu'
          ? 'title'
          : this.phase === 'gameover'
            ? 'gameover'
            : 'playing';
    }
    const bestShown = Math.max(this.progress.bestScore, this.score);
    this.onHudUpdate({
      phase: this.phase,
      score: this.score,
      bestScore: bestShown,
      sticks: this.sticks,
      lives: this.lives,
      maxLives: MAX_LIVES,
      speedLevel: this.speedLevel,
      hasShield: this.shieldTimer > 0,
      shieldTimer: Math.max(0, this.shieldTimer),
      isDaily: this.isDaily,
      dailyDate: this.dailyDate,
      streak: this.progress.streak,
      bossActive: this.bossActive,
      bossRemaining: Math.max(0, this.bossRemaining),
      bossWarning: this.bossWarningTimer > 0,
      tutorialVisible:
        (this.phase === 'playing' || this.phase === 'boss') && this.runElapsed < 2.8,
      newBest: this.newBest,
      oofEvent: this.oofEvent,
      popupEvent: this.popupEvent,
      customHeroName: this.customHeroName,
      activeClip: this.hero.activeClip,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const delta = Math.max(0.001, (now - this.lastTime) / 1000);
    this.lastTime = now;

    this.updateSimulation(delta);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private resize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.resize);

    const onKeyDown = (e: KeyboardEvent) => {
      if (this.phase === 'menu' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        this.startRun(false);
        return;
      }
      if (this.phase === 'gameover' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR')) {
        e.preventDefault();
        this.startRun(this.isDaily);
        return;
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.changeLane(-1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.changeLane(1);
      else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
        e.preventDefault();
        this.jump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this.slide();
      } else if (e.code === 'KeyR' && (this.phase === 'playing' || this.phase === 'boss')) {
        this.startRun(this.isDaily);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const el = this.renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      if (this.phase !== 'playing' && this.phase !== 'boss') return;
      this.swipeStartX = e.clientX;
      this.swipeStartY = e.clientY;
      this.swipeStartTime = performance.now();
      this.swipeHandled = false;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (this.swipeHandled || (this.phase !== 'playing' && this.phase !== 'boss')) return;
      if (this.swipeStartTime === 0) return;
      const dx = e.clientX - this.swipeStartX;
      const dy = e.clientY - this.swipeStartY;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      const threshold = 28;
      if (absX > threshold || absY > threshold) {
        this.swipeHandled = true;
        if (absX > absY) {
          this.changeLane(dx > 0 ? 1 : -1);
        } else {
          if (dy < 0) this.jump();
          else this.slide();
        }
      }
    };
    const onPointerUp = () => {
      if (!this.swipeHandled && this.swipeStartTime > 0) {
        const dt = performance.now() - this.swipeStartTime;
        if (dt < 260 && (this.phase === 'playing' || this.phase === 'boss')) {
          this.jump(); // Tap to jump!
        }
      }
      this.swipeStartTime = 0;
      this.swipeHandled = false;
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointercancel', onPointerUp);
    el.addEventListener('webglcontextlost', onContextLost);

    this.cleanupListeners.push(() => {
      window.removeEventListener('resize', this.resize);
      window.removeEventListener('keydown', onKeyDown);
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('pointercancel', onPointerUp);
      el.removeEventListener('webglcontextlost', onContextLost);
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.cleanupListeners.forEach((fn) => fn());
    this.hero.dispose();
    this.world.dispose();
    sound.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

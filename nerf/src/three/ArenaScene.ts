import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import {
  ARENAS,
  BLASTERS,
  GAME_MODES,
  OUTFITS,
  POWER_CARDS,
  getBlasterStatsAtLevel,
  getCardValueAtLevel,
} from '../data/catalog';
import {
  ArenaId,
  BlasterDefinition,
  GameModeId,
  PlayerSaveState,
  PowerCardDefinition,
} from '../types/game';
import { getPassiveBonuses } from '../utils/storage';
import {
  buildBlasterModel,
  buildCactusModel,
  buildCharacterModel,
  buildTokenModel,
  buildTurretPodModel,
  buildZombieModel,
} from './models';
import { createArenaFloorTexture } from './proceduralTextures';

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  shield: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  timeLeft: number;
  blueScore: number;
  redScore: number;
  blueTokens: number;
  redTokens: number;
  tokenHoldTimer: number;
  blueVaultHp: number;
  redVaultHp: number;
  aliveCount: number;
  zombieWave: number;
  zombiesRemaining: number;
  playerKos: number;
  playerDeaths: number;
  playerDamage: number;
  playerTokensCarried: number;
  playerObjectiveScore: number;
  cactiSmashed: number;
  cardsActivated: number;
  cardCooldowns: [number, number, number];
  cardMaxCooldowns: [number, number, number];
  cardActiveTime: [number, number, number];
  activeBlasterName: string;
  partyTimer: number;
  killFeed: { id: number; text: string; isPlayer: boolean }[];
  hitMarker: 'none' | 'hit' | 'ko';
  damageFlash: number;
  pointerLocked: boolean;
  radarBlips: {
    x: number;
    z: number;
    kind: 'ally' | 'enemy' | 'token' | 'cactus' | 'vault_blue' | 'vault_red' | 'crate';
  }[];
  playerX: number;
  playerZ: number;
  playerYaw: number;
  zoneRadius: number;
  paused: boolean;
  matchEnded: boolean;
  matchWon: boolean;
  placement: number;
  respawnTimer: number;
  isZoomed: boolean;
}

interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

interface BumperNode {
  x: number;
  z: number;
  radius: number;
  mesh: THREE.Group;
  pulse: number;
}

interface Actor {
  id: string;
  name: string;
  isPlayer: boolean;
  team: 'blue' | 'red' | 'ffa' | 'zombie';
  isBrute?: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  shield: number;
  alive: boolean;
  respawnTimer: number;
  eliminatedPermanent?: boolean;
  blaster: BlasterDefinition;
  blasterLevel: number;
  ammo: number;
  reloading: boolean;
  reloadTimer: number;
  fireCooldown: number;
  tokensCarried: number;
  speedBoostTimer: number;
  overchargeTimer: number;
  healPerSec: number;
  healTimer: number;
  radarTimer: number;
  aiTargetPos: THREE.Vector3;
  aiThinkTimer: number;
  kos: number;
  deaths: number;
  meshGroup?: THREE.Group;
  shieldMesh?: THREE.Mesh;
  radarRing?: THREE.Mesh;
}

interface Projectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  ownerId: string;
  team: Actor['team'];
  damage: number;
  life: number;
  isNade?: boolean;
  nadeRadius?: number;
}

interface Collectible {
  id: string;
  kind: 'token' | 'cactus' | 'golden_cactus' | 'power_crate';
  subKind?: 'health' | 'damage' | 'shield';
  pos: THREE.Vector3;
  mesh: THREE.Group;
  hp: number;
  active: boolean;
  respawnTimer: number;
}

interface Turret {
  ownerId: string;
  team: Actor['team'];
  pos: THREE.Vector3;
  mesh: THREE.Group;
  life: number;
  fireTimer: number;
  damage: number;
}

interface EffectBurst {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  growSpeed: number;
}

const ARENA_HALF = 34;

export class ArenaEngine {
  private container: HTMLElement;
  private saveState: PlayerSaveState;
  private modeId: GameModeId;
  private arenaId: ArenaId;
  private onHudUpdate: (hud: HudSnapshot) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private disposed = false;
  private frameId = 0;
  private clock = new THREE.Clock();

  private obstacles: ObstacleBox[] = [];
  private bumpers: BumperNode[] = [];
  private hammerGroup: THREE.Group | null = null;
  private hammerPivotPos = new THREE.Vector3(0, 5.5, 0);

  private actors: Actor[] = [];
  private player!: Actor;
  private projectiles: Projectile[] = [];
  private collectibles: Collectible[] = [];
  private turrets: Turret[] = [];
  private effects: EffectBurst[] = [];

  private viewModelGroup = new THREE.Group();
  private viewBlasterMesh: THREE.Group | null = null;
  private recoilOffset = 0;
  private walkBob = 0;

  // Input state
  private keys: Record<string, boolean> = {};
  private firingHeld = false;
  private isZoomed = false;
  private isDraggingAim = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private pitch = 0;
  private pointerLocked = false;
  private paused = false;

  // Mode state
  private timeLeft = 180;
  private blueScore = 0;
  private redScore = 0;
  private blueTokens = 0;
  private redTokens = 0;
  private tokenHoldTimer = 0;
  private tokenHoldTeam: 'blue' | 'red' | null = null;
  private blueVaultHp = 1000;
  private redVaultHp = 1000;
  private blueVaultMesh: THREE.Group | null = null;
  private redVaultMesh: THREE.Group | null = null;
  private zoneRadius = 38;
  private zoneRingMesh: THREE.Mesh | null = null;
  private zombieWave = 1;
  private zombieSpawnTimer = 1.5;
  private partyTimer = 20;

  private playerDamageDealt = 0;
  private playerObjectiveScore = 0;
  private cactiSmashed = 0;
  private cardsActivated = 0;
  private cardCooldowns: [number, number, number] = [0, 0, 0];
  private cardActiveTime: [number, number, number] = [0, 0, 0];
  private radarRevealAllTimer = 0;

  private killFeed: { id: number; text: string; isPlayer: boolean }[] = [];
  private killFeedSeq = 1;
  private hitMarker: 'none' | 'hit' | 'ko' = 'none';
  private hitMarkerTimer = 0;
  private damageFlash = 0;
  private matchEnded = false;
  private matchWon = false;
  private placement = 1;
  private hudEmitAccum = 0;

  // Reusable math scratch objects (zero GC)
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _v3 = new THREE.Vector3();

  private cleanupListeners: (() => void)[] = [];

  constructor(
    container: HTMLElement,
    saveState: PlayerSaveState,
    modeId: GameModeId,
    arenaId: ArenaId,
    onHudUpdate: (hud: HudSnapshot) => void
  ) {
    this.container = container;
    this.saveState = saveState;
    this.modeId = modeId;
    this.arenaId = arenaId;
    this.onHudUpdate = onHudUpdate;

    this.initRendererAndScene();
    this.buildArenaEnvironment();
    this.initActorsAndMode();
    this.bindInputs();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.emitHud();
    this.tick();
  }

  private initRendererAndScene() {
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.saveState.settings.graphicsQuality === 'high',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(this.container.clientWidth, Math.max(1, this.container.clientHeight));
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    const arenaDef = ARENAS[this.arenaId] || ARENAS.pinball;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(arenaDef.skyTop);
    this.scene.fog = new THREE.FogExp2(arenaDef.skyBottom, 0.012);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      this.saveState.settings.fov,
      this.container.clientWidth / Math.max(1, this.container.clientHeight),
      0.1,
      160
    );
    this.scene.add(this.camera);

    // Attach first-person blaster viewmodel to camera
    this.viewModelGroup.position.set(0.32, -0.26, -0.45);
    this.camera.add(this.viewModelGroup);

    // 3-point warm/cool arena lighting
    const hemi = new THREE.HemisphereLight('#BAE6FD', arenaDef.floorColor, 0.85);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFFBEB', 1.85);
    sun.position.set(22, 36, 18);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 90;
    const d = 40;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(arenaDef.themeColor, 0.75);
    rim.position.set(-20, 14, -24);
    this.scene.add(rim);
  }

  private addObstacleBox(x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    this.obstacles.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      maxY: y + h,
    });
    return mesh;
  }

  private buildArenaEnvironment() {
    const arenaDef = ARENAS[this.arenaId] || ARENAS.pinball;
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const floorTex = createArenaFloorTexture(this.arenaId, maxAniso);

    // Extended outer terrain plane so world fades smoothly into horizon fog
    const outerFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshStandardMaterial({
        color: arenaDef.floorColor,
        roughness: 0.9,
      })
    );
    outerFloor.rotation.x = -Math.PI / 2;
    outerFloor.position.y = -0.04;
    this.scene.add(outerFloor);

    // Playable Arena Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_HALF * 2, ARENA_HALF * 2),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.75,
        metalness: 0.1,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Arena boundary perimeter walls / natural barriers
    const wallMat = new THREE.MeshStandardMaterial({
      color: arenaDef.themeColor,
      roughness: 0.55,
      metalness: 0.25,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: arenaDef.accentColor,
      emissive: arenaDef.accentColor,
      emissiveIntensity: 0.2,
      roughness: 0.35,
    });

    const wallH = 3.6;
    const thickness = 1.5;
    // North/South/East/West bounds
    this.addObstacleBox(0, 0, -ARENA_HALF - thickness / 2, ARENA_HALF * 2 + 2, wallH, thickness, wallMat);
    this.addObstacleBox(0, 0, ARENA_HALF + thickness / 2, ARENA_HALF * 2 + 2, wallH, thickness, wallMat);
    this.addObstacleBox(-ARENA_HALF - thickness / 2, 0, 0, thickness, wallH, ARENA_HALF * 2, wallMat);
    this.addObstacleBox(ARENA_HALF + thickness / 2, 0, 0, thickness, wallH, ARENA_HALF * 2, wallMat);

    // Distant scenic silhouettes outside perimeter
    const scenicMat = new THREE.MeshStandardMaterial({ color: arenaDef.skyBottom, roughness: 0.9 });
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const dist = 52 + (i % 3) * 10;
      const h = 10 + (i % 4) * 6;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(8, h, 8), scenicMat);
      pillar.position.set(Math.cos(angle) * dist, h / 2 - 0.5, Math.sin(angle) * dist);
      pillar.rotation.y = angle;
      this.scene.add(pillar);
    }

    const coverMat = new THREE.MeshStandardMaterial({
      color: this.arenaId === 'oldtown' ? '#92400E' : this.arenaId === 'castle' ? '#475569' : this.arenaId === 'temple' ? '#065F46' : '#1E3A8A',
      roughness: 0.65,
      metalness: 0.15,
    });

    // Symmetrical tactical cover layout
    const coverCoords: [number, number, number, number, number][] = [
      [-12, -10, 4.5, 2.4, 2.2],
      [12, 10, 4.5, 2.4, 2.2],
      [-12, 10, 4.5, 2.4, 2.2],
      [12, -10, 4.5, 2.4, 2.2],
      [0, -18, 7.5, 2.8, 2.2],
      [0, 18, 7.5, 2.8, 2.2],
      [-20, 0, 2.4, 2.6, 6.5],
      [20, 0, 2.4, 2.6, 6.5],
    ];
    for (const [cx, cz, cw, ch, cd] of coverCoords) {
      this.addObstacleBox(cx, 0, cz, cw, ch, cd, coverMat);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.12, 0.2, cd + 0.12), trimMat);
      cap.position.set(cx, ch + 0.1, cz);
      this.scene.add(cap);
    }

    // Arena-specific signature features
    if (this.arenaId === 'pinball') {
      // 4 Bouncy Pinball Bumpers
      const bumperPositions: [number, number][] = [
        [-8, 0],
        [8, 0],
        [0, -8],
        [0, 8],
      ];
      for (const [bx, bz] of bumperPositions) {
        const bGroup = new THREE.Group();
        bGroup.position.set(bx, 0, bz);
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(1.1, 1.3, 1.2, 20),
          new THREE.MeshStandardMaterial({ color: '#1D6BFF', roughness: 0.3, metalness: 0.5 })
        );
        stem.position.y = 0.6;
        bGroup.add(stem);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.45, 0.25, 12, 24),
          new THREE.MeshStandardMaterial({
            color: '#FF5A1F',
            emissive: '#FF5A1F',
            emissiveIntensity: 0.7,
            roughness: 0.2,
          })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 1.2;
        bGroup.add(ring);

        this.scene.add(bGroup);
        this.bumpers.push({ x: bx, z: bz, radius: 1.85, mesh: bGroup, pulse: 0 });
      }
    }

    if (this.arenaId === 'pinball' || this.arenaId === 'castle') {
      // Giant Swinging Hammer Hazard in center!
      const hGroup = new THREE.Group();
      hGroup.position.copy(this.hammerPivotPos);
      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 4.4, 10),
        new THREE.MeshStandardMaterial({ color: '#94A3B8', metalness: 0.7, roughness: 0.3 })
      );
      arm.position.y = -2.2;
      hGroup.add(arm);

      const mallet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 0.9, 2.4, 16),
        new THREE.MeshStandardMaterial({
          color: '#FF5A1F',
          emissive: '#EA580C',
          emissiveIntensity: 0.35,
          roughness: 0.4,
        })
      );
      mallet.rotation.z = Math.PI / 2;
      mallet.position.y = -4.3;
      hGroup.add(mallet);

      this.scene.add(hGroup);
      this.hammerGroup = hGroup;
    }

    if (this.arenaId === 'temple') {
      // Central stepped pyramid platform
      this.addObstacleBox(0, 0, 0, 6.5, 0.8, 6.5, coverMat);
      this.addObstacleBox(0, 0.8, 0, 3.8, 0.9, 3.8, trimMat);
    }

    // Siege Mode Base Vaults
    if (this.modeId === 'siege') {
      this.blueVaultMesh = this.createVaultMesh('#1D6BFF', 0, 26);
      this.redVaultMesh = this.createVaultMesh('#EF4444', 0, -26);
    }

    // Solo Mode Shrinking Blast Ring
    if (this.modeId === 'solo') {
      this.zoneRingMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(1, 1, 8, 48, 1, true),
        new THREE.MeshBasicMaterial({
          color: '#FF5A1F',
          transparent: true,
          opacity: 0.25,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      this.zoneRingMesh.position.y = 4;
      this.scene.add(this.zoneRingMesh);
    }
  }

  private createVaultMesh(color: string, x: number, z: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 2.6, 3.6),
      new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.4, metalness: 0.5 })
    );
    base.position.y = 1.3;
    base.castShadow = true;
    g.add(base);

    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.1),
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.75,
        roughness: 0.2,
      })
    );
    core.position.y = 3.4;
    g.add(core);
    this.scene.add(g);
    this.obstacles.push({ minX: x - 1.8, maxX: x + 1.8, minZ: z - 1.8, maxZ: z + 1.8, maxY: 2.8 });
    return g;
  }

  private initActorsAndMode() {
    const modeDef = GAME_MODES.find((m) => m.id === this.modeId) || GAME_MODES[0];
    this.timeLeft = modeDef.durationSec;

    const bonuses = getPassiveBonuses(this.saveState);
    const equippedBlaster =
      BLASTERS.find((b) => b.id === this.saveState.equippedBlasterId) || BLASTERS[0];
    const blasterLv = this.saveState.blasters[equippedBlaster.id]?.level || 1;
    const stats = getBlasterStatsAtLevel(equippedBlaster, blasterLv);
    const maxHp = Math.round(140 * (1 + bonuses.healthPct / 100));

    this.player = {
      id: 'player',
      name: this.saveState.username,
      isPlayer: true,
      team: this.modeId === 'solo' ? 'ffa' : 'blue',
      pos: new THREE.Vector3(0, 0, this.modeId === 'solo' ? 24 : 27),
      vel: new THREE.Vector3(),
      yaw: 0,
      hp: maxHp,
      maxHp,
      shield: 0,
      alive: true,
      respawnTimer: 0,
      blaster: equippedBlaster,
      blasterLevel: blasterLv,
      ammo: stats.magSize,
      reloading: false,
      reloadTimer: 0,
      fireCooldown: 0,
      tokensCarried: 0,
      speedBoostTimer: 0,
      overchargeTimer: 0,
      healPerSec: 0,
      healTimer: 0,
      radarTimer: 0,
      aiTargetPos: new THREE.Vector3(),
      aiThinkTimer: 0,
      kos: 0,
      deaths: 0,
    };
    this.actors.push(this.player);
    this.attachPlayerViewBlaster(equippedBlaster);

    const botNames = [
      'VoltDart',
      'MegaRex',
      'FoamFury',
      'ApexNova',
      'PinballWiz',
      'BlazeShot',
      'UltraEdge',
      'ViperDart',
      'ShadowBolt',
    ];

    if (this.modeId === 'solo') {
      // 9 FFA rival bots
      for (let i = 0; i < 9; i++) {
        const angle = ((i + 1) / 10) * Math.PI * 2;
        const r = 24;
        this.spawnBot(
          `bot_${i}`,
          botNames[i],
          'ffa',
          new THREE.Vector3(Math.cos(angle) * r, 0, Math.sin(angle) * r),
          i
        );
      }
      // Spawn power-up cubes around Nerf Temple
      const kinds: ('health' | 'damage' | 'shield')[] = ['health', 'damage', 'shield'];
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        this.spawnCollectible(
          `cube_${i}`,
          'power_crate',
          new THREE.Vector3(Math.cos(ang) * 14, 0.8, Math.sin(ang) * 14),
          kinds[i % 3]
        );
      }
    } else if (this.modeId === 'zombiestrike') {
      // 2 AI Blue teammates
      this.spawnBot('ally_1', 'SquadAlpha', 'blue', new THREE.Vector3(-5, 0, 25), 1);
      this.spawnBot('ally_2', 'SquadBravo', 'blue', new THREE.Vector3(5, 0, 25), 2);
      this.spawnZombieWave(5);
    } else {
      // 3v3 modes: 2 Blue allies + 3 Red enemies
      this.spawnBot('ally_1', 'BlueBolt', 'blue', new THREE.Vector3(-6, 0, 27), 1);
      this.spawnBot('ally_2', 'CobaltAce', 'blue', new THREE.Vector3(6, 0, 27), 2);
      this.spawnBot('enemy_1', 'RedViper', 'red', new THREE.Vector3(-6, 0, -27), 3);
      this.spawnBot('enemy_2', 'CrimsonRex', 'red', new THREE.Vector3(0, 0, -27), 4);
      this.spawnBot('enemy_3', 'BlazeFury', 'red', new THREE.Vector3(6, 0, -27), 5);

      if (this.modeId === 'token_rush') {
        for (let i = 0; i < 5; i++) {
          this.spawnCollectible(
            `token_${i}`,
            'token',
            new THREE.Vector3((i - 2) * 3.5, 0.7, 0)
          );
        }
      } else if (this.modeId === 'cactus_craze') {
        for (let i = 0; i < 10; i++) {
          const cx = (Math.random() - 0.5) * 44;
          const cz = (Math.random() - 0.5) * 36;
          this.spawnCollectible(
            `cactus_${i}`,
            i % 4 === 0 ? 'golden_cactus' : 'cactus',
            new THREE.Vector3(cx, 0, cz)
          );
        }
      }
    }
  }

  private spawnBot(
    id: string,
    name: string,
    team: 'blue' | 'red' | 'ffa',
    pos: THREE.Vector3,
    seed: number
  ) {
    const blaster = BLASTERS[(seed + 1) % BLASTERS.length];
    const outfit = OUTFITS[seed % OUTFITS.length];
    const teamColor = team === 'blue' ? '#1D6BFF' : team === 'red' ? '#EF4444' : '#FACC15';
    const { group, shieldMesh, radarRing } = buildCharacterModel(outfit, blaster, teamColor);
    group.position.copy(pos);
    this.scene.add(group);

    const stats = getBlasterStatsAtLevel(blaster, 2);
    this.actors.push({
      id,
      name,
      isPlayer: false,
      team,
      pos: pos.clone(),
      vel: new THREE.Vector3(),
      yaw: team === 'red' ? Math.PI : 0,
      hp: 130,
      maxHp: 130,
      shield: 0,
      alive: true,
      respawnTimer: 0,
      blaster,
      blasterLevel: 2,
      ammo: stats.magSize,
      reloading: false,
      reloadTimer: 0,
      fireCooldown: 0.5 + Math.random(),
      tokensCarried: 0,
      speedBoostTimer: 0,
      overchargeTimer: 0,
      healPerSec: 0,
      healTimer: 0,
      radarTimer: 0,
      aiTargetPos: new THREE.Vector3((Math.random() - 0.5) * 30, 0, (Math.random() - 0.5) * 30),
      aiThinkTimer: Math.random() * 1.5,
      kos: 0,
      deaths: 0,
      meshGroup: group,
      shieldMesh,
      radarRing,
    });
  }

  private spawnZombieWave(count: number) {
    for (let i = 0; i < count; i++) {
      const isBrute = this.zombieWave >= 2 && i % 4 === 3;
      const angle = Math.random() * Math.PI * 2;
      const r = 22 + Math.random() * 8;
      const pos = new THREE.Vector3(Math.cos(angle) * r, 0, Math.sin(angle) * r);
      const meshGroup = buildZombieModel(isBrute);
      meshGroup.position.copy(pos);
      this.scene.add(meshGroup);

      const hp = isBrute ? 180 + this.zombieWave * 25 : 75 + this.zombieWave * 12;
      this.actors.push({
        id: `zombie_${this.zombieWave}_${Date.now()}_${i}`,
        name: isBrute ? 'Foam Brute' : 'Foam Zombie',
        isPlayer: false,
        team: 'zombie',
        isBrute,
        pos,
        vel: new THREE.Vector3(),
        yaw: 0,
        hp,
        maxHp: hp,
        shield: 0,
        alive: true,
        respawnTimer: 0,
        eliminatedPermanent: true,
        blaster: BLASTERS[0],
        blasterLevel: 1,
        ammo: 99,
        reloading: false,
        reloadTimer: 0,
        fireCooldown: 1,
        tokensCarried: 0,
        speedBoostTimer: 0,
        overchargeTimer: 0,
        healPerSec: 0,
        healTimer: 0,
        radarTimer: 0,
        aiTargetPos: new THREE.Vector3(),
        aiThinkTimer: 0,
        kos: 0,
        deaths: 0,
        meshGroup,
      });
    }
  }

  private spawnCollectible(
    id: string,
    kind: Collectible['kind'],
    pos: THREE.Vector3,
    subKind?: 'health' | 'damage' | 'shield'
  ) {
    let mesh: THREE.Group;
    let hp = 1;
    if (kind === 'token') {
      mesh = buildTokenModel();
    } else if (kind === 'cactus' || kind === 'golden_cactus') {
      mesh = buildCactusModel(kind === 'golden_cactus');
      hp = kind === 'golden_cactus' ? 60 : 35;
    } else {
      mesh = new THREE.Group();
      const color = subKind === 'health' ? '#22C55E' : subKind === 'shield' ? '#38BDF8' : '#FF5A1F';
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.9, 0.9),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.4,
          roughness: 0.3,
        })
      );
      mesh.add(box);
    }
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.collectibles.push({
      id,
      kind,
      subKind,
      pos: pos.clone(),
      mesh,
      hp,
      active: true,
      respawnTimer: 0,
    });
  }

  private attachPlayerViewBlaster(blaster: BlasterDefinition) {
    if (this.viewBlasterMesh) {
      this.viewModelGroup.remove(this.viewBlasterMesh);
    }
    const model = buildBlasterModel(blaster);
    model.scale.setScalar(0.65);
    this.viewBlasterMesh = model;
    this.viewModelGroup.add(model);
  }

  private bindInputs() {
    const dom = this.renderer.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      this.keys[e.code] = true;
      if (e.code === 'KeyR') this.startReload(this.player);
      if (e.code === 'KeyQ' || e.code === 'Digit1') this.triggerPowerCard(0);
      if (e.code === 'KeyE' || e.code === 'Digit2') this.triggerPowerCard(1);
      if (e.code === 'KeyG' || e.code === 'Digit3') this.triggerPowerCard(2);
      if (e.code === 'KeyV') this.isZoomed = !this.isZoomed;
      if (e.code === 'KeyP') this.togglePause();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      this.keys[e.code] = false;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (this.paused || this.matchEnded) return;
      if (!this.pointerLocked) {
        try {
          dom.requestPointerLock?.();
        } catch {
          // Fallback to drag/aim mode if pointer lock blocked
        }
      }
      if (e.button === 0) {
        this.firingHeld = true;
        this.isDraggingAim = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
      } else if (e.button === 2) {
        this.isZoomed = true;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        this.firingHeld = false;
        this.isDraggingAim = false;
      } else if (e.button === 2) {
        this.isZoomed = false;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (this.paused || this.matchEnded) return;
      const sens = 0.0022 * this.saveState.settings.mouseSensitivity;
      const ySign = this.saveState.settings.invertY ? 1 : -1;

      if (document.pointerLockElement === dom) {
        this.player.yaw -= e.movementX * sens;
        this.pitch = THREE.MathUtils.clamp(this.pitch + e.movementY * sens * ySign, -1.1, 1.1);
      } else if (this.isDraggingAim) {
        const dx = e.clientX - this.lastDragX;
        const dy = e.clientY - this.lastDragY;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        this.player.yaw -= dx * sens * 1.4;
        this.pitch = THREE.MathUtils.clamp(this.pitch + dy * sens * 1.4 * ySign, -1.1, 1.1);
      }
    };

    const onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === dom;
      this.emitHud();
    };

    const onContextMenu = (e: Event) => e.preventDefault();

    const onResize = () => {
      if (!this.container) return;
      const w = this.container.clientWidth;
      const h = Math.max(1, this.container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    dom.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('resize', onResize);

    this.cleanupListeners.push(() => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      dom.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('resize', onResize);
    });
  }

  public togglePause() {
    if (this.matchEnded) return;
    this.paused = !this.paused;
    if (this.paused && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  public requestLock() {
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Ignore if blocked
    }
  }

  public triggerPowerCard(slotIdx: number) {
    if (this.paused || this.matchEnded || !this.player.alive) return;
    if (this.cardCooldowns[slotIdx] > 0) return;

    const cardId = this.saveState.equippedCardIds[slotIdx];
    const cardDef: PowerCardDefinition | undefined = POWER_CARDS.find((c) => c.id === cardId);
    if (!cardDef) return;

    const cardLevel = this.saveState.cards[cardId]?.level || 1;
    const powerVal = getCardValueAtLevel(cardDef, cardLevel);

    this.cardCooldowns[slotIdx] = cardDef.cooldown;
    this.cardActiveTime[slotIdx] = cardDef.duration;
    this.cardsActivated++;
    soundEngine.playPowerCard();

    if (cardId === 'super_shield') {
      this.player.shield = powerVal;
    } else if (cardId === 'healing_bar') {
      this.player.healPerSec = powerVal / cardDef.duration;
      this.player.healTimer = cardDef.duration;
    } else if (cardId === 'turbo_boots') {
      this.player.speedBoostTimer = cardDef.duration;
    } else if (cardId === 'overcharge') {
      this.player.overchargeTimer = cardDef.duration;
      const stats = getBlasterStatsAtLevel(this.player.blaster, this.player.blasterLevel);
      this.player.ammo = stats.magSize;
      this.player.reloading = false;
    } else if (cardId === 'radar_pulse') {
      this.radarRevealAllTimer = cardDef.duration;
    } else if (cardId === 'nerf_nade') {
      this.throwNerfNade(powerVal);
    } else if (cardId === 'turret_pod') {
      this.deployTurret(powerVal);
    } else if (cardId === 'shockwave_slam') {
      this.triggerShockwave(powerVal);
    }
  }

  private throwNerfNade(damage: number) {
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.player.yaw, 0, 'YXZ'));
    const spawnPos = this.player.pos.clone().add(new THREE.Vector3(0, 1.45, 0)).addScaledVector(dir, 0.8);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 10),
      new THREE.MeshStandardMaterial({ color: '#FF5A1F', emissive: '#FF5A1F', emissiveIntensity: 0.7 })
    );
    mesh.position.copy(spawnPos);
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      pos: spawnPos,
      vel: dir.multiplyScalar(22).add(new THREE.Vector3(0, 6.5, 0)),
      ownerId: this.player.id,
      team: this.player.team,
      damage,
      life: 1.6,
      isNade: true,
      nadeRadius: 6.2,
    });
  }

  private deployTurret(damagePerShot: number) {
    const forward = new THREE.Vector3(-Math.sin(this.player.yaw), 0, -Math.cos(this.player.yaw));
    const pos = this.player.pos.clone().addScaledVector(forward, 1.5);
    pos.y = 0;
    const mesh = buildTurretPodModel();
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.turrets.push({
      ownerId: this.player.id,
      team: this.player.team,
      pos,
      mesh,
      life: 10,
      fireTimer: 0.25,
      damage: damagePerShot,
    });
  }

  private triggerShockwave(damage: number) {
    soundEngine.playExplosion();
    this.spawnEffectRing(this.player.pos.clone().setY(0.4), '#8B5CF6', 0.6, 16);
    for (const target of this.actors) {
      if (!target.alive || target.id === this.player.id) continue;
      if (target.team === this.player.team && this.modeId !== 'solo') continue;
      const dist = target.pos.distanceTo(this.player.pos);
      if (dist < 7.5) {
        const push = target.pos.clone().sub(this.player.pos).setY(0).normalize().multiplyScalar(14);
        target.vel.add(push);
        target.vel.y = 5;
        this.applyDamage(target, damage, this.player);
      }
    }
  }

  private spawnEffectRing(pos: THREE.Vector3, color: string, maxLife: number, growSpeed: number) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 16, 12),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.65,
        wireframe: false,
      })
    );
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.effects.push({ mesh, life: maxLife, maxLife, growSpeed });
  }

  private startReload(actor: Actor) {
    const stats = getBlasterStatsAtLevel(actor.blaster, actor.blasterLevel);
    if (actor.reloading || actor.ammo >= stats.magSize) return;
    actor.reloading = true;
    const bonuses = actor.isPlayer ? getPassiveBonuses(this.saveState) : { reloadPct: 0 };
    actor.reloadTimer = stats.reloadTime * Math.max(0.65, 1 - bonuses.reloadPct / 100);
    if (actor.isPlayer) soundEngine.playReload();
  }

  private fireActorBlaster(actor: Actor, pitchAngle: number) {
    if (!actor.alive || actor.reloading || actor.fireCooldown > 0) return;
    const stats = getBlasterStatsAtLevel(actor.blaster, actor.blasterLevel);
    if (actor.ammo <= 0) {
      this.startReload(actor);
      return;
    }

    const rateMult = actor.overchargeTimer > 0 ? 1.45 : 1;
    actor.fireCooldown = 1 / (stats.fireRate * rateMult);
    if (actor.overchargeTimer <= 0) {
      actor.ammo--;
      if (actor.ammo <= 0) {
        this.startReload(actor);
      }
    }

    if (actor.isPlayer) {
      this.recoilOffset = 0.08;
      soundEngine.playBlasterShot(actor.blaster.line);
    }

    const bonuses = actor.isPlayer ? getPassiveBonuses(this.saveState) : { damagePct: 0 };
    const dmg = Math.round(stats.damage * (1 + bonuses.damagePct / 100));

    const forward = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(pitchAngle, actor.yaw, 0, 'YXZ'));
    const spawnBase = actor.pos
      .clone()
      .add(new THREE.Vector3(0, actor.isPlayer ? 1.42 : 1.18, 0))
      .addScaledVector(forward, 0.7);

    const dartColor = actor.team === 'red' ? '#EF4444' : actor.blaster.accentColor;
    const isMega = actor.blaster.line === 'Mega';

    for (let p = 0; p < actor.blaster.pellets; p++) {
      const spreadX = (Math.random() - 0.5) * actor.blaster.spread;
      const spreadY = (Math.random() - 0.5) * actor.blaster.spread;
      const dir = forward.clone().applyEuler(new THREE.Euler(spreadY, spreadX, 0)).normalize();

      const dartMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(isMega ? 0.065 : 0.042, isMega ? 0.065 : 0.042, isMega ? 0.48 : 0.34, 8),
        new THREE.MeshStandardMaterial({
          color: dartColor,
          emissive: dartColor,
          emissiveIntensity: 0.45,
          roughness: 0.3,
        })
      );
      dartMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      dartMesh.position.copy(spawnBase);
      this.scene.add(dartMesh);

      this.projectiles.push({
        mesh: dartMesh,
        pos: spawnBase.clone(),
        vel: dir.multiplyScalar(actor.blaster.projectileSpeed),
        ownerId: actor.id,
        team: actor.team,
        damage: dmg,
        life: stats.range / actor.blaster.projectileSpeed,
      });
    }
  }

  private applyDamage(target: Actor, rawAmount: number, attacker?: Actor) {
    if (!target.alive) return;

    let amount = rawAmount;
    if (target.isPlayer) {
      const bonuses = getPassiveBonuses(this.saveState);
      amount = Math.round(amount * (1 - bonuses.armorPct / 100));
      this.damageFlash = 0.65;
    }

    if (attacker?.isPlayer) {
      this.playerDamageDealt += amount;
      this.hitMarker = 'hit';
      this.hitMarkerTimer = 0.16;
    }

    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, amount);
      target.shield -= absorbed;
      amount -= absorbed;
    }

    if (amount > 0) {
      target.hp -= amount;
    }

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      target.deaths++;
      if (target.meshGroup) target.meshGroup.visible = false;

      if (attacker) {
        attacker.kos++;
        if (attacker.isPlayer) {
          this.hitMarker = 'ko';
          this.hitMarkerTimer = 0.35;
          soundEngine.playHitMarker(true);
          if (this.modeId === 'blaster_party') {
            this.swapToRandomBlaster(this.player);
          }
        }
        this.pushKillFeed(`${attacker.name} blasted ${target.name}`, attacker.isPlayer || target.isPlayer);
      } else {
        this.pushKillFeed(`${target.name} was blasted by arena hazard`, target.isPlayer);
      }

      // Drop carried tokens in Token Rush
      if (this.modeId === 'token_rush' && target.tokensCarried > 0) {
        const dropCount = target.tokensCarried;
        target.tokensCarried = 0;
        for (let i = 0; i < dropCount; i++) {
          this.spawnCollectible(
            `drop_${Date.now()}_${i}`,
            'token',
            target.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.5, 0.7, (Math.random() - 0.5) * 2.5))
          );
        }
      }

      // Score progression
      if (this.modeId === 'nerf_battle' || this.modeId === 'blaster_party' || this.modeId === 'cactus_craze') {
        const pts = 10;
        if (attacker?.team === 'blue' || target.team === 'red') {
          this.blueScore += pts;
        } else if (attacker?.team === 'red' || target.team === 'blue') {
          this.redScore += pts;
        }
      }

      if (this.modeId === 'zombiestrike' && target.team === 'zombie') {
        this.blueScore += target.isBrute ? 35 : 15;
        this.playerObjectiveScore += 15;
      }

      if (this.modeId === 'solo') {
        target.eliminatedPermanent = true;
        const aliveList = this.actors.filter((a) => a.alive);
        if (target.isPlayer) {
          this.finishMatch(false, aliveList.length + 1);
          return;
        } else if (aliveList.length <= 1 && this.player.alive) {
          this.finishMatch(true, 1);
          return;
        }
      } else if (!target.eliminatedPermanent) {
        target.respawnTimer = 3.0;
      }
    } else if (attacker?.isPlayer) {
      soundEngine.playHitMarker(false);
    }
  }

  private swapToRandomBlaster(actor: Actor) {
    const nextB = BLASTERS[Math.floor(Math.random() * BLASTERS.length)];
    actor.blaster = nextB;
    const stats = getBlasterStatsAtLevel(nextB, actor.blasterLevel);
    actor.ammo = stats.magSize;
    actor.reloading = false;
    if (actor.isPlayer) {
      this.attachPlayerViewBlaster(nextB);
    }
  }

  private pushKillFeed(text: string, isPlayer: boolean) {
    this.killFeed.unshift({ id: this.killFeedSeq++, text, isPlayer });
    if (this.killFeed.length > 4) this.killFeed.pop();
  }

  private resolveCollisions(pos: THREE.Vector3, radius = 0.55) {
    pos.x = THREE.MathUtils.clamp(pos.x, -ARENA_HALF + radius, ARENA_HALF - radius);
    pos.z = THREE.MathUtils.clamp(pos.z, -ARENA_HALF + radius, ARENA_HALF - radius);

    for (const box of this.obstacles) {
      if (pos.y >= box.maxY - 0.15) continue;
      const closestX = THREE.MathUtils.clamp(pos.x, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, box.minZ, box.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius && distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      }
    }
  }

  private updatePlayer(dt: number) {
    if (!this.player.alive) {
      this.player.respawnTimer -= dt;
      if (this.player.respawnTimer <= 0 && !this.player.eliminatedPermanent) {
        this.respawnActor(this.player);
      }
      return;
    }

    // Arrow key camera rotation support for trackpad users
    if (this.keys['ArrowLeft']) this.player.yaw += dt * 2.2;
    if (this.keys['ArrowRight']) this.player.yaw -= dt * 2.2;

    const bonuses = getPassiveBonuses(this.saveState);
    const sprinting = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    const boostMult = this.player.speedBoostTimer > 0 ? 1.45 : 1;
    const moveSpeed = (sprinting ? 11.4 : 8.4) * (1 + bonuses.speedPct / 100) * boostMult;

    let forwardInput = 0;
    let strafeInput = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) forwardInput += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) forwardInput -= 1;
    if (this.keys['KeyD']) strafeInput += 1;
    if (this.keys['KeyA']) strafeInput -= 1;

    this._v1.set(-Math.sin(this.player.yaw), 0, -Math.cos(this.player.yaw));
    this._v2.set(Math.cos(this.player.yaw), 0, -Math.sin(this.player.yaw));

    this._v3.set(0, 0, 0).addScaledVector(this._v1, forwardInput).addScaledVector(this._v2, strafeInput);
    if (this._v3.lengthSq() > 0.01) {
      this._v3.normalize().multiplyScalar(moveSpeed);
      this.walkBob += dt * (sprinting ? 14 : 10);
    }

    this.player.pos.x += (this._v3.x + this.player.vel.x) * dt;
    this.player.pos.z += (this._v3.z + this.player.vel.z) * dt;
    this.player.vel.x *= Math.exp(-6 * dt);
    this.player.vel.z *= Math.exp(-6 * dt);

    // Jump & gravity
    if (this.keys['Space'] && this.player.pos.y <= 0.05) {
      this.player.vel.y = this.player.speedBoostTimer > 0 ? 11.5 : 8.8;
    }
    this.player.vel.y -= 24 * dt;
    this.player.pos.y += this.player.vel.y * dt;
    if (this.player.pos.y < 0) {
      this.player.pos.y = 0;
      this.player.vel.y = 0;
    }

    this.resolveCollisions(this.player.pos, 0.55);

    // Fire blaster (Left Click or F)
    if (this.firingHeld || this.keys['KeyF']) {
      this.fireActorBlaster(this.player, this.pitch);
    }

    // Update FPS camera & viewmodel
    this.camera.position.set(this.player.pos.x, this.player.pos.y + 1.62, this.player.pos.z);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.player.yaw;
    this.camera.rotation.x = this.pitch;

    const targetFov = this.isZoomed ? this.player.blaster.zoomFov : this.saveState.settings.fov;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 14, dt);
      this.camera.updateProjectionMatrix();
    }

    this.recoilOffset = THREE.MathUtils.damp(this.recoilOffset, 0, 14, dt);
    const reloadDip = this.player.reloading ? -0.18 : 0;
    const adsX = this.isZoomed ? 0.14 : 0.32;
    this.viewModelGroup.position.set(
      THREE.MathUtils.damp(this.viewModelGroup.position.x, adsX, 12, dt) + Math.sin(this.walkBob) * 0.008,
      -0.25 + Math.abs(Math.cos(this.walkBob)) * 0.012 + reloadDip,
      -0.45 + this.recoilOffset
    );
  }

  private respawnActor(actor: Actor) {
    actor.alive = true;
    actor.hp = actor.maxHp;
    actor.shield = 0;
    const stats = getBlasterStatsAtLevel(actor.blaster, actor.blasterLevel);
    actor.ammo = stats.magSize;
    actor.reloading = false;
    const zBase = actor.team === 'blue' ? 27 : actor.team === 'red' ? -27 : (Math.random() - 0.5) * 32;
    actor.pos.set((Math.random() - 0.5) * 18, 0, zBase);
    actor.vel.set(0, 0, 0);
    if (actor.meshGroup) {
      actor.meshGroup.visible = true;
      actor.meshGroup.position.copy(actor.pos);
    }
  }

  private updateBots(dt: number) {
    for (const bot of this.actors) {
      if (bot.isPlayer) continue;
      if (!bot.alive) {
        if (!bot.eliminatedPermanent) {
          bot.respawnTimer -= dt;
          if (bot.respawnTimer <= 0) this.respawnActor(bot);
        }
        continue;
      }

      if (bot.team === 'zombie') {
        // Zombies chase nearest living non-zombie actor
        let nearest: Actor | null = null;
        let minD = Infinity;
        for (const a of this.actors) {
          if (a.alive && a.team !== 'zombie') {
            const d = a.pos.distanceTo(bot.pos);
            if (d < minD) {
              minD = d;
              nearest = a;
            }
          }
        }
        if (nearest) {
          const dir = this._v1.copy(nearest.pos).sub(bot.pos).setY(0).normalize();
          const zSpeed = bot.isBrute ? 4.2 : 5.6;
          bot.pos.addScaledVector(dir, zSpeed * dt);
          bot.yaw = Math.atan2(-dir.x, -dir.z);
          if (minD < 1.8 && bot.fireCooldown <= 0) {
            bot.fireCooldown = 1.0;
            this.applyDamage(nearest, bot.isBrute ? 26 : 14, bot);
          }
        }
        this.resolveCollisions(bot.pos, 0.55);
        if (bot.meshGroup) {
          bot.meshGroup.position.copy(bot.pos);
          bot.meshGroup.rotation.y = bot.yaw;
        }
        continue;
      }

      // Smart Shooter Bot AI
      let targetActor: Actor | null = null;
      let bestDist = 34;
      for (const other of this.actors) {
        if (!other.alive || other.id === bot.id) continue;
        if (this.modeId !== 'solo' && other.team === bot.team) continue;
        const d = other.pos.distanceTo(bot.pos);
        if (d < bestDist) {
          bestDist = d;
          targetActor = other;
        }
      }

      bot.aiThinkTimer -= dt;
      if (bot.aiThinkTimer <= 0) {
        bot.aiThinkTimer = 1.2 + Math.random() * 1.4;
        if (this.modeId === 'token_rush') {
          const activeToken = this.collectibles.find((c) => c.active && c.kind === 'token');
          if (activeToken) {
            bot.aiTargetPos.copy(activeToken.pos);
          } else {
            bot.aiTargetPos.set((Math.random() - 0.5) * 24, 0, (Math.random() - 0.5) * 24);
          }
        } else if (this.modeId === 'siege') {
          bot.aiTargetPos.set((Math.random() - 0.5) * 14, 0, bot.team === 'blue' ? -20 : 20);
        } else if (this.modeId === 'solo') {
          const safeR = Math.max(4, this.zoneRadius - 6);
          const ang = Math.random() * Math.PI * 2;
          bot.aiTargetPos.set(Math.cos(ang) * safeR * 0.6, 0, Math.sin(ang) * safeR * 0.6);
        } else if (targetActor) {
          bot.aiTargetPos.set(
            targetActor.pos.x + (Math.random() - 0.5) * 10,
            0,
            targetActor.pos.z + (Math.random() - 0.5) * 10
          );
        } else {
          bot.aiTargetPos.set((Math.random() - 0.5) * 32, 0, (Math.random() - 0.5) * 32);
        }
      }

      const moveDir = this._v1.copy(bot.aiTargetPos).sub(bot.pos).setY(0);
      if (moveDir.lengthSq() > 1.2) {
        moveDir.normalize();
        bot.pos.addScaledVector(moveDir, 6.2 * dt);
      }
      this.resolveCollisions(bot.pos, 0.55);

      if (targetActor) {
        const aimDir = this._v2.copy(targetActor.pos).sub(bot.pos);
        bot.yaw = Math.atan2(-aimDir.x, -aimDir.z);
        if (bestDist < 26 && bot.fireCooldown <= 0) {
          this.fireActorBlaster(bot, (Math.random() - 0.5) * 0.08);
        }
      } else if (this.modeId === 'siege' && bot.pos.distanceTo(new THREE.Vector3(0, 0, bot.team === 'blue' ? -26 : 26)) < 20) {
        const vaultZ = bot.team === 'blue' ? -26 : 26;
        bot.yaw = Math.atan2(0 - bot.pos.x, vaultZ - bot.pos.z) + Math.PI;
        if (bot.fireCooldown <= 0) {
          this.fireActorBlaster(bot, 0);
        }
      } else {
        bot.yaw = Math.atan2(-moveDir.x, -moveDir.z);
      }

      if (bot.meshGroup) {
        bot.meshGroup.position.copy(bot.pos);
        bot.meshGroup.rotation.y = bot.yaw;
      }
    }
  }

  private updateCommonActorTimers(dt: number) {
    for (const a of this.actors) {
      if (a.fireCooldown > 0) a.fireCooldown -= dt;
      if (a.speedBoostTimer > 0) a.speedBoostTimer -= dt;
      if (a.overchargeTimer > 0) a.overchargeTimer -= dt;
      if (a.healTimer > 0) {
        a.healTimer -= dt;
        a.hp = Math.min(a.maxHp, a.hp + a.healPerSec * dt);
      }
      if (a.reloading) {
        a.reloadTimer -= dt;
        if (a.reloadTimer <= 0) {
          a.reloading = false;
          const stats = getBlasterStatsAtLevel(a.blaster, a.blasterLevel);
          a.ammo = stats.magSize;
        }
      }
      if (a.shieldMesh) {
        a.shieldMesh.visible = a.alive && a.shield > 0;
      }
      if (a.radarRing) {
        a.radarRing.visible =
          a.alive &&
          this.radarRevealAllTimer > 0 &&
          (this.modeId === 'solo' || a.team !== this.player.team);
      }

      // Pinball Bumpers collision
      if (a.alive) {
        for (const b of this.bumpers) {
          const dx = a.pos.x - b.x;
          const dz = a.pos.z - b.z;
          const dist = Math.hypot(dx, dz);
          if (dist < b.radius && dist > 0.01) {
            a.vel.x = (dx / dist) * 18;
            a.vel.z = (dz / dist) * 18;
            a.vel.y = 7;
            b.pulse = 1;
            if (a.isPlayer) soundEngine.playBump();
          }
        }
      }
    }
  }

  private updateProjectilesAndTurrets(dt: number) {
    // Turrets
    for (let i = this.turrets.length - 1; i >= 0; i--) {
      const t = this.turrets[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        this.turrets.splice(i, 1);
        continue;
      }
      t.fireTimer -= dt;
      if (t.fireTimer <= 0) {
        let nearest: Actor | null = null;
        let minD = 22;
        for (const a of this.actors) {
          if (!a.alive) continue;
          if (this.modeId !== 'solo' && a.team === t.team) continue;
          if (a.id === t.ownerId) continue;
          const d = a.pos.distanceTo(t.pos);
          if (d < minD) {
            minD = d;
            nearest = a;
          }
        }
        if (nearest) {
          t.fireTimer = 0.45;
          const dir = nearest.pos.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(t.pos.clone().add(new THREE.Vector3(0, 0.7, 0))).normalize();
          t.mesh.rotation.y = Math.atan2(-dir.x, -dir.z);
          const dart = new THREE.Mesh(
            new THREE.CylinderGeometry(0.04, 0.04, 0.35, 6),
            new THREE.MeshBasicMaterial({ color: '#FACC15' })
          );
          dart.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
          const startPos = t.pos.clone().add(new THREE.Vector3(0, 0.75, 0));
          dart.position.copy(startPos);
          this.scene.add(dart);
          this.projectiles.push({
            mesh: dart,
            pos: startPos,
            vel: dir.multiplyScalar(62),
            ownerId: t.ownerId,
            team: t.team,
            damage: t.damage,
            life: 0.65,
          });
        }
      }
    }

    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.isNade) {
        p.vel.y -= 18 * dt;
      }
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);

      let remove = p.life <= 0 || p.pos.y < 0;

      // Obstacle hit check
      if (!remove) {
        for (const box of this.obstacles) {
          if (
            p.pos.x >= box.minX &&
            p.pos.x <= box.maxX &&
            p.pos.z >= box.minZ &&
            p.pos.z <= box.maxZ &&
            p.pos.y <= box.maxY
          ) {
            remove = true;
            break;
          }
        }
      }

      // Siege Vault hit check
      if (!remove && this.modeId === 'siege') {
        if (p.team === 'blue' && p.pos.distanceTo(new THREE.Vector3(0, 1.5, -26)) < 2.5) {
          this.redVaultHp = Math.max(0, this.redVaultHp - p.damage);
          if (p.ownerId === this.player.id) {
            this.playerDamageDealt += p.damage;
            this.playerObjectiveScore += p.damage;
            this.hitMarker = 'hit';
            this.hitMarkerTimer = 0.14;
            soundEngine.playHitMarker(false);
          }
          remove = true;
          if (this.redVaultHp <= 0) this.finishMatch(true, 1);
        } else if (p.team === 'red' && p.pos.distanceTo(new THREE.Vector3(0, 1.5, 26)) < 2.5) {
          this.blueVaultHp = Math.max(0, this.blueVaultHp - p.damage);
          remove = true;
          if (this.blueVaultHp <= 0) this.finishMatch(false, 2);
        }
      }

      // Cactus Craze hit check
      if (!remove && this.modeId === 'cactus_craze') {
        for (const c of this.collectibles) {
          if (!c.active || (c.kind !== 'cactus' && c.kind !== 'golden_cactus')) continue;
          if (Math.hypot(p.pos.x - c.pos.x, p.pos.z - c.pos.z) < 0.85 && p.pos.y < 2.2) {
            c.hp -= p.damage;
            remove = true;
            if (p.ownerId === this.player.id) {
              this.hitMarker = 'hit';
              this.hitMarkerTimer = 0.15;
              soundEngine.playHitMarker(c.hp <= 0);
            }
            if (c.hp <= 0) {
              c.active = false;
              c.mesh.visible = false;
              c.respawnTimer = 6;
              const pts = c.kind === 'golden_cactus' ? 25 : 15;
              if (p.team === 'blue') this.blueScore += pts;
              else this.redScore += pts;
              if (p.ownerId === this.player.id) {
                this.cactiSmashed++;
                this.playerObjectiveScore += pts;
              }
              this.spawnEffectRing(c.pos.clone().setY(1), c.kind === 'golden_cactus' ? '#FACC15' : '#22C55E', 0.4, 8);
            }
            break;
          }
        }
      }

      // Actor hit check (if not nade; nades explode on impact/timeout)
      if (!remove && !p.isNade) {
        for (const a of this.actors) {
          if (!a.alive || a.id === p.ownerId) continue;
          if (this.modeId !== 'solo' && a.team === p.team) continue;
          if (Math.hypot(p.pos.x - a.pos.x, p.pos.z - a.pos.z) < 0.65 && p.pos.y >= a.pos.y && p.pos.y <= a.pos.y + 2.0) {
            const owner = this.actors.find((o) => o.id === p.ownerId);
            this.applyDamage(a, p.damage, owner);
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        if (p.isNade) {
          soundEngine.playExplosion();
          this.spawnEffectRing(p.pos.clone().setY(Math.max(0.4, p.pos.y)), '#FF5A1F', 0.45, 16);
          const owner = this.actors.find((o) => o.id === p.ownerId);
          for (const a of this.actors) {
            if (!a.alive) continue;
            if (this.modeId !== 'solo' && a.team === p.team) continue;
            if (a.pos.distanceTo(p.pos) < (p.nadeRadius || 6)) {
              this.applyDamage(a, p.damage, owner);
            }
          }
        }
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateModeObjectivesAndHazards(dt: number, elapsed: number) {
    // Swinging hammer hazard
    if (this.hammerGroup) {
      const swingAngle = Math.sin(elapsed * 2.1) * 0.95;
      this.hammerGroup.rotation.z = swingAngle;
      const headX = Math.sin(swingAngle) * 4.3;
      const headY = this.hammerPivotPos.y - Math.cos(swingAngle) * 4.3;
      if (headY < 2.2) {
        for (const a of this.actors) {
          if (!a.alive) continue;
          if (Math.hypot(a.pos.x - headX, a.pos.z) < 1.35) {
            a.vel.x = (a.pos.x >= headX ? 1 : -1) * 16;
            a.vel.y = 6;
            this.applyDamage(a, 45);
          }
        }
      }
    }

    // Bumper animation pulse
    for (const b of this.bumpers) {
      if (b.pulse > 0) {
        b.pulse = Math.max(0, b.pulse - dt * 4);
        const s = 1 + b.pulse * 0.25;
        b.mesh.scale.set(s, 1, s);
      }
    }

    // Effects rings
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const ef = this.effects[i];
      ef.life -= dt;
      if (ef.life <= 0) {
        this.scene.remove(ef.mesh);
        this.effects.splice(i, 1);
      } else {
        ef.mesh.scale.addScalar(ef.growSpeed * dt);
        (ef.mesh.material as THREE.MeshBasicMaterial).opacity = (ef.life / ef.maxLife) * 0.65;
      }
    }

    // Collectibles
    for (const c of this.collectibles) {
      if (!c.active) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          c.active = true;
          c.hp = c.kind === 'golden_cactus' ? 60 : 35;
          c.mesh.visible = true;
        }
        continue;
      }

      if (c.kind === 'token' || c.kind === 'power_crate') {
        c.mesh.rotation.y += dt * 2.2;
        for (const a of this.actors) {
          if (!a.alive || a.team === 'zombie') continue;
          if (Math.hypot(a.pos.x - c.pos.x, a.pos.z - c.pos.z) < 1.35) {
            c.active = false;
            c.mesh.visible = false;
            c.respawnTimer = c.kind === 'token' ? 5 : 14;
            if (c.kind === 'token') {
              a.tokensCarried++;
              if (a.isPlayer) {
                this.playerObjectiveScore += 10;
                soundEngine.playPowerCard();
              }
            } else {
              if (c.subKind === 'health') a.hp = Math.min(a.maxHp, a.hp + 60);
              if (c.subKind === 'shield') a.shield += 50;
              if (c.subKind === 'damage') a.overchargeTimer = 5;
              if (a.isPlayer) soundEngine.playPowerCard();
            }
            break;
          }
        }
      }
    }

    // Mode-specific win conditions
    if (this.modeId === 'nerf_battle' || this.modeId === 'blaster_party') {
      if (this.blueScore >= 100) this.finishMatch(true, 1);
      else if (this.redScore >= 100) this.finishMatch(false, 2);
    }

    if (this.modeId === 'blaster_party') {
      this.partyTimer -= dt;
      if (this.partyTimer <= 0) {
        this.partyTimer = 20;
        this.swapToRandomBlaster(this.player);
        this.pushKillFeed('Blaster Party: Loadout Randomized!', true);
      }
    }

    if (this.modeId === 'token_rush') {
      let bTokens = 0;
      let rTokens = 0;
      for (const a of this.actors) {
        if (!a.alive) continue;
        if (a.team === 'blue') bTokens += a.tokensCarried;
        if (a.team === 'red') rTokens += a.tokensCarried;
      }
      this.blueTokens = bTokens;
      this.redTokens = rTokens;

      if (bTokens >= 10 && bTokens > rTokens) {
        if (this.tokenHoldTeam !== 'blue') {
          this.tokenHoldTeam = 'blue';
          this.tokenHoldTimer = 10;
        } else {
          this.tokenHoldTimer -= dt;
          if (this.tokenHoldTimer <= 0) this.finishMatch(true, 1);
        }
      } else if (rTokens >= 10 && rTokens > bTokens) {
        if (this.tokenHoldTeam !== 'red') {
          this.tokenHoldTeam = 'red';
          this.tokenHoldTimer = 10;
        } else {
          this.tokenHoldTimer -= dt;
          if (this.tokenHoldTimer <= 0) this.finishMatch(false, 2);
        }
      } else {
        this.tokenHoldTeam = null;
        this.tokenHoldTimer = 0;
      }
    }

    if (this.modeId === 'solo') {
      this.zoneRadius = Math.max(7, this.zoneRadius - dt * 0.22);
      if (this.zoneRingMesh) {
        this.zoneRingMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);
      }
      for (const a of this.actors) {
        if (a.alive && Math.hypot(a.pos.x, a.pos.z) > this.zoneRadius) {
          this.applyDamage(a, 12 * dt);
        }
      }
    }

    if (this.modeId === 'zombiestrike') {
      const zombiesLeft = this.actors.filter((a) => a.alive && a.team === 'zombie').length;
      if (zombiesLeft === 0) {
        this.zombieSpawnTimer -= dt;
        if (this.zombieSpawnTimer <= 0) {
          this.zombieWave++;
          this.zombieSpawnTimer = 2.5;
          this.spawnZombieWave(4 + this.zombieWave * 2);
          this.pushKillFeed(`Wave ${this.zombieWave} Incoming!`, true);
        }
      }
    }
  }

  private finishMatch(won: boolean, placement: number) {
    if (this.matchEnded) return;
    this.matchEnded = true;
    this.matchWon = won;
    this.placement = placement;
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    soundEngine.playRewardFanfare();
    this.emitHud();
  }

  private tick = () => {
    if (this.disposed) return;

    const dt = Math.min(this.clock.getDelta(), 0.08);
    const elapsed = this.clock.getElapsedTime();

    if (!this.paused && !this.matchEnded) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        if (this.modeId === 'zombiestrike') {
          this.finishMatch(this.player.alive, 1);
        } else if (this.modeId === 'token_rush') {
          this.finishMatch(this.blueTokens >= this.redTokens, this.blueTokens >= this.redTokens ? 1 : 2);
        } else if (this.modeId === 'siege') {
          this.finishMatch(this.blueVaultHp >= this.redVaultHp, this.blueVaultHp >= this.redVaultHp ? 1 : 2);
        } else if (this.modeId === 'solo') {
          const aliveCount = this.actors.filter((a) => a.alive).length;
          this.finishMatch(this.player.alive && aliveCount <= 2, aliveCount);
        } else {
          this.finishMatch(this.blueScore >= this.redScore, this.blueScore >= this.redScore ? 1 : 2);
        }
      }

      for (let i = 0; i < 3; i++) {
        if (this.cardCooldowns[i] > 0) this.cardCooldowns[i] = Math.max(0, this.cardCooldowns[i] - dt);
        if (this.cardActiveTime[i] > 0) this.cardActiveTime[i] = Math.max(0, this.cardActiveTime[i] - dt);
      }
      if (this.radarRevealAllTimer > 0) this.radarRevealAllTimer -= dt;
      if (this.hitMarkerTimer > 0) {
        this.hitMarkerTimer -= dt;
        if (this.hitMarkerTimer <= 0) this.hitMarker = 'none';
      }
      if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);

      this.updatePlayer(dt);
      this.updateBots(dt);
      this.updateCommonActorTimers(dt);
      this.updateProjectilesAndTurrets(dt);
      this.updateModeObjectivesAndHazards(dt, elapsed);

      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.05) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private emitHud() {
    const stats = getBlasterStatsAtLevel(this.player.blaster, this.player.blasterLevel);
    const maxCd: [number, number, number] = [
      POWER_CARDS.find((c) => c.id === this.saveState.equippedCardIds[0])?.cooldown || 12,
      POWER_CARDS.find((c) => c.id === this.saveState.equippedCardIds[1])?.cooldown || 12,
      POWER_CARDS.find((c) => c.id === this.saveState.equippedCardIds[2])?.cooldown || 12,
    ];

    const radarBlips: HudSnapshot['radarBlips'] = [];
    for (const a of this.actors) {
      if (!a.alive || a.isPlayer) continue;
      radarBlips.push({
        x: a.pos.x,
        z: a.pos.z,
        kind: a.team === 'blue' ? 'ally' : 'enemy',
      });
    }
    for (const c of this.collectibles) {
      if (!c.active) continue;
      if (c.kind === 'token') radarBlips.push({ x: c.pos.x, z: c.pos.z, kind: 'token' });
      else if (c.kind === 'cactus' || c.kind === 'golden_cactus') radarBlips.push({ x: c.pos.x, z: c.pos.z, kind: 'cactus' });
      else if (c.kind === 'power_crate') radarBlips.push({ x: c.pos.x, z: c.pos.z, kind: 'crate' });
    }
    if (this.modeId === 'siege') {
      radarBlips.push({ x: 0, z: 26, kind: 'vault_blue' });
      radarBlips.push({ x: 0, z: -26, kind: 'vault_red' });
    }

    this.onHudUpdate({
      hp: Math.ceil(this.player.hp),
      maxHp: this.player.maxHp,
      shield: Math.ceil(this.player.shield),
      ammo: this.player.ammo,
      maxAmmo: stats.magSize,
      reloading: this.player.reloading,
      reloadProgress: this.player.reloading ? Math.max(0, 1 - this.player.reloadTimer / stats.reloadTime) : 1,
      timeLeft: Math.ceil(this.timeLeft),
      blueScore: this.blueScore,
      redScore: this.redScore,
      blueTokens: this.blueTokens,
      redTokens: this.redTokens,
      tokenHoldTimer: Math.ceil(this.tokenHoldTimer),
      blueVaultHp: this.blueVaultHp,
      redVaultHp: this.redVaultHp,
      aliveCount: this.actors.filter((a) => a.alive).length,
      zombieWave: this.zombieWave,
      zombiesRemaining: this.actors.filter((a) => a.alive && a.team === 'zombie').length,
      playerKos: this.player.kos,
      playerDeaths: this.player.deaths,
      playerDamage: Math.round(this.playerDamageDealt),
      playerTokensCarried: this.player.tokensCarried,
      playerObjectiveScore: this.playerObjectiveScore,
      cactiSmashed: this.cactiSmashed,
      cardsActivated: this.cardsActivated,
      cardCooldowns: [...this.cardCooldowns] as [number, number, number],
      cardMaxCooldowns: maxCd,
      cardActiveTime: [...this.cardActiveTime] as [number, number, number],
      activeBlasterName: this.player.blaster.name,
      partyTimer: Math.ceil(this.partyTimer),
      killFeed: [...this.killFeed],
      hitMarker: this.hitMarker,
      damageFlash: this.damageFlash,
      pointerLocked: this.pointerLocked,
      radarBlips,
      playerX: this.player.pos.x,
      playerZ: this.player.pos.z,
      playerYaw: this.player.yaw,
      zoneRadius: this.zoneRadius,
      paused: this.paused,
      matchEnded: this.matchEnded,
      matchWon: this.matchWon,
      placement: this.placement,
      respawnTimer: Math.max(0, Math.ceil(this.player.respawnTimer)),
      isZoomed: this.isZoomed,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.cleanupListeners.forEach((fn) => fn());
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

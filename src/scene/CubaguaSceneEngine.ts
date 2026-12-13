import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraPresetId,
  CircuitId,
  ScenePresentationMode,
} from '../types/solar';
import {
  createBreakerPanelInteriorTexture,
  createBreezeBlockPbrMaps,
  createBrushedMetalPbrMaps,
  createConcreteBlockPbrMaps,
  createCoralStonePbrMaps,
  createDcProtectionCabinetTexture,
  createGroundingPitSignTexture,
  createHologramPlaqueTexture,
  createOceanCausticsTexture,
  createOceanNormalTexture,
  createPvCombinerTexture,
  createRenovatedRoofPbrMaps,
  createRibbedTankNormalMap,
  createSatelliteTerrainPbrMaps,
  createSeaweedPlotTexture,
  createSignTexture,
  createSolarPanelPbrMaps,
  createSwingBatteryTexture,
  createSwingInverterTexture,
  createSwingMpptTexture,
  createTimberPlankPbrMaps,
  createTravertineDeckPbrMaps,
  createWhiteBlockWallPbrMaps,
  cubaguaShorelineX,
  PbrTextureSet,
} from './textures';

import { HD_VISUAL_ASSETS } from '../data/cubawattsBaseline';

export interface SceneSimulationState {
  hourOfDay: number;
  presentationMode: ScenePresentationMode;
  showEnergyFlow: boolean;
  showHolograms: boolean;
  roomsCutaway: boolean;
  solarGenerationW: number;
  instantLoadW: number;
  batterySocPct: number;
  activeCircuits: Record<CircuitId, boolean>;
  panelCountPreview: number;
}

interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  satellite: {
    position: [-2.0, 56, 4.2],
    target: [0.6, 0.4, -2.2],
  },
  overview: {
    position: [-10.8, 5.4, 7.6],
    target: [5.4, 1.85, -1.4],
  },
  pergola: {
    position: [-1.8, 6.1, 3.6],
    target: [7.4, 2.85, -1.9],
  },
  cabinet: {
    position: [9.22, 2.1, 6.18],
    target: [9.22, 1.76, 3.42],
  },
  protection: {
    position: [9.42, 1.98, 5.24],
    target: [9.46, 1.48, 3.28],
  },
  breakerPanel: {
    position: [10.06, 2.15, 4.92],
    target: [10.06, 2.15, 3.33],
  },
  roomCold: {
    position: [1.0, 5.7, -8.5],
    target: [7.7, 1.2, -3.7],
  },
  roomDorms: {
    position: [1.1, 5.6, 2.8],
    target: [8.2, 1.2, -1.2],
  },
  roomComms: {
    position: [0.7, 5.2, 1.9],
    target: [6.5, 1.2, -1.0],
  },
  dock: {
    position: [-13.8, 6.0, 12.6],
    target: [-7.0, 1.25, 1.0],
  },
};

// Reusable math objects (zero GC inside animation loop)
const _v3 = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _boatPos = new THREE.Vector3();
const _boatNext = new THREE.Vector3();
const _tourCamGoal = new THREE.Vector3();
const _tourLookGoal = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _moveForward = new THREE.Vector3();
const _moveRight = new THREE.Vector3();
const _moveDelta = new THREE.Vector3();

function groundHeightAt(x: number, z: number): number {
  const shore = cubaguaShorelineX(z);
  // West of shoreline: shallow turquoise sandbar transitioning to deep bay
  if (x < shore) {
    const t = Math.min(1, (shore - x) / 22);
    return -0.06 - t * 2.15 + Math.sin(z * 0.16) * 0.05;
  }

  // Southeast sunlit ochre desert hill rising smoothly behind the southern cove
  const seHillZ = Math.max(0, Math.min(1, (z - 5.8) / 11.0));
  const seHillX = Math.max(0, Math.min(1, (x - (shore + 2.0)) / 12.0));
  const seHillHeight = Math.pow(seHillZ * seHillX, 1.15) * 5.2;

  // Flat compacted coastal compound terrace around Casa UDO, 3 tanks & circular ring
  const distEast = x - shore;
  if (distEast <= 11.2) {
    const beachSlope = Math.min(0.42, distEast * 0.055);
    return (
      beachSlope +
      seHillHeight +
      Math.sin(x * 0.22) * 0.02 +
      Math.cos(z * 0.18) * 0.02
    );
  }

  // Arid scrubland ridges to the east
  const hillT = (distEast - 11.2) / 14;
  return (
    0.42 +
    seHillHeight * 0.72 +
    Math.pow(hillT, 1.32) * 4.1 +
    Math.sin(z * 0.24 + x * 0.14) * 0.38
  );
}

export class CubaguaSceneEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private clock = new THREE.Clock();
  private disposed = false;
  private paused = false;
  private contextLost = false;

  // Dynamic simulation state
  private simState: SceneSimulationState;
  private onHotspotSelect?: (hotspotId: string) => void;
  private onTourStateChange?: (active: boolean, stageIndex: number) => void;
  private onFlowStageChange?: (
    active: boolean,
    paused: boolean,
    stageIndex: number,
    progress: number,
    cameraFollow: boolean,
  ) => void;

  // Camera transition state
  private cameraTransitionActive = false;
  private desiredCamPos = new THREE.Vector3(...CAMERA_PRESETS.overview.position);
  private desiredCamTarget = new THREE.Vector3(...CAMERA_PRESETS.overview.target);

  // Tourist boat & guided approach tour state
  private tourBoatGroup = new THREE.Group();
  private tourWakeMesh!: THREE.Mesh;
  private tourCurve!: THREE.CatmullRomCurve3;
  private tourActive = false;
  private tourProgress = 0;
  private lastTourStage = -1;

  // Guided 7-Stage Current Travel ("Play") Animation state & harmonic flow controls
  private flowTourActive = false;
  private flowTourPaused = false;
  private flowTourProgress = 0;
  private lastFlowTourStage = -1;
  private flowPhaseClock = 0;
  private flowSpeedMultiplier = 1.0;
  private flowCameraFollow = true;
  private flowLoop = false;
  private flowFilter: 'all' | 'solar_dc' | 'ac_loads' | 'ground' = 'all';
  private lastFlowNotifyTime = 0;

  // Game-engine coastal life & atmosphere refs
  private surfFoamMesh: THREE.Mesh | null = null;
  private surfFoamBaseX: Float32Array | null = null;
  private motesPoints: THREE.Points | null = null;
  private motesBasePos: Float32Array | null = null;
  private gullsGroup = new THREE.Group();
  private gulls: Array<{
    root: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    radius: number;
    speed: number;
    phase: number;
    height: number;
    centerX: number;
    centerZ: number;
  }> = [];

  // Lighting & Atmosphere refs
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fillLight!: THREE.DirectionalLight;
  private ledLights: THREE.PointLight[] = [];
  private ledBulbs: THREE.Mesh[] = [];
  private waterMesh!: THREE.Mesh;
  private waterBaseY: Float32Array | null = null;
  private waterNormalTex!: THREE.CanvasTexture;
  private waterCausticsTex!: THREE.CanvasTexture;
  private skyColor = new THREE.Color('#84C7E8');
  private maquetteSkyColor = new THREE.Color('#EAECE8');

  // Interactive & animated refs
  private fanBlades: THREE.Group[] = [];
  private pumpRotor!: THREE.Mesh;
  private fridgeGlowMat!: THREE.MeshStandardMaterial;
  private commsGlowMat!: THREE.MeshStandardMaterial;
  private vhfLedMat!: THREE.MeshStandardMaterial;
  private houseRoofGroup = new THREE.Group();
  private houseRoofMesh!: THREE.Mesh;
  private houseRoofMat!: THREE.MeshPhysicalMaterial;
  private houseWallMat: THREE.MeshStandardMaterial | null = null;
  private houseBreezeMat: THREE.MeshStandardMaterial | null = null;
  private housePartitionMat: THREE.MeshStandardMaterial | null = null;
  private cloudsGroup = new THREE.Group();
  private skyDomeMesh!: THREE.Mesh;
  private skyDomeMat!: THREE.MeshBasicMaterial;
  private satellitePlaneMesh!: THREE.Mesh;
  private breakerLeds: Record<CircuitId, THREE.Mesh> = {} as Record<
    CircuitId,
    THREE.Mesh
  >;
  private breakerToggles: Record<CircuitId, THREE.Group> = {} as Record<
    CircuitId,
    THREE.Group
  >;
  private batterySocBar!: THREE.Mesh;
  private batterySocMat!: THREE.MeshStandardMaterial;
  private techDoorPivot: THREE.Group | null = null;
  private techDoorAngle = 0;
  private techDoorTarget = 0;
  private techExhaustRotor: THREE.Group | null = null;
  private techShellCutawayGroup: THREE.Group | null = null;
  private techInspectionLight: THREE.PointLight | null = null;
  private techEntryActive = false;
  private techEntryProgress = 0;
  private techEntryTargetPreset: 'cabinet' | 'protection' | 'breakerPanel' =
    'cabinet';
  private techFrontOpen = false;
  private activeCamPreset: CameraPresetId = 'overview';

  // Pergola scalable panels group
  private pergolaArrayGroup!: THREE.Group;
  private currentRenderedPanels = 6;
  private pvPbr!: PbrTextureSet;
  private brushedMetalPbr!: PbrTextureSet;

  // Maquette vs Real Cubagua groups
  private naturalBackdropGroup = new THREE.Group();
  private maquettePlinthGroup = new THREE.Group();

  // 3D Holographic Callout Plaques ("Hologramas") & active selection ring
  private hologramGroup = new THREE.Group();
  private hologramPlaques: THREE.Mesh[] = [];
  private hologramSpinRings: THREE.Mesh[] = [];
  private hologramBeams: THREE.Mesh[] = [];
  private selectedHotspotId: string | null = null;
  private hoveredHotspotId: string | null = null;
  private selectionSpring = 0;
  private selectionBasePos = new THREE.Vector3();
  private selectionBeaconGroup = new THREE.Group();
  private selectionRingMesh: THREE.Mesh | null = null;
  private selectionPadMesh: THREE.Mesh | null = null;
  private selectionWireMesh: THREE.LineSegments | null = null;
  private hoverRingMesh: THREE.Mesh | null = null;
  private resizeObserver: ResizeObserver | null = null;

  // Energy flow particle curves & instanced orbs
  private flowGroup = new THREE.Group();
  private flowPaths: Array<{
    curve: THREE.CatmullRomCurve3;
    category: 'pv' | 'bat' | 'acMain' | 'pe' | 'C1' | 'C2' | 'C3' | 'C4';
    count: number;
    phaseOffset: number;
    tubeMat: THREE.MeshStandardMaterial;
  }> = [];
  private flowOrbs!: THREE.InstancedMesh;
  private totalFlowOrbs = 0;

  // 3D Sun Emitter, Solar Photon Beams & Panel Activation Pulse
  private solarSunGroup = new THREE.Group();
  private solarCoronaMat!: THREE.MeshBasicMaterial;
  private solarFlareRing1!: THREE.Mesh;
  private solarFlareRing2!: THREE.Mesh;
  private solarRayPaths: Array<{
    curve: THREE.CatmullRomCurve3;
    tube: THREE.Mesh;
    tubeMat: THREE.MeshBasicMaterial;
    phaseOffset: number;
    count: number;
  }> = [];
  private solarPhotonOrbs!: THREE.InstancedMesh;
  private totalSolarPhotons = 0;
  private solarPanelGlowMesh: THREE.Mesh | null = null;
  private solarPanelGlowMat: THREE.MeshBasicMaterial | null = null;
  private flowHeadOrbMesh!: THREE.Mesh;
  private flowHeadOrbMat!: THREE.MeshBasicMaterial;

  // Raycasting & Video-Game WASD Exploration
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private clickableProxies: THREE.Mesh[] = [];
  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverCheck = 0;
  private pressedKeys = new Set<string>();

  // Resource tracking for clean disposal
  private disposableTextures: THREE.Texture[] = [];
  private disposableMaterials: THREE.Material[] = [];
  private disposableGeometries: THREE.BufferGeometry[] = [];

  constructor(
    container: HTMLElement,
    initialState: SceneSimulationState,
    onHotspotSelect?: (hotspotId: string) => void,
    onTourStateChange?: (active: boolean, stageIndex: number) => void,
    onFlowStageChange?: (
      active: boolean,
      paused: boolean,
      stageIndex: number,
      progress: number,
      cameraFollow: boolean,
    ) => void,
  ) {
    this.container = container;
    this.simState = { ...initialState };
    this.onHotspotSelect = onHotspotSelect;
    this.onTourStateChange = onTourStateChange;
    this.onFlowStageChange = onFlowStageChange;

    // 1. Renderer configuration (single native MSAA WebGL context; no throwaway probe context)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });

    this.isSoftwareGl = (() => {
      try {
        const gl = this.renderer.getContext();
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) ?? '');
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || 1280,
      container.clientHeight || 720,
    );
    container.appendChild(this.renderer.domElement);

    // 3. Scene & Calibrated PMREM Studio Environment (low outdoor intensity preserves shadows & textures)
    this.scene = new THREE.Scene();
    this.scene.background = this.skyColor.clone();
    this.scene.fog = new THREE.FogExp2('#8AC4E3', 0.0018);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(roomEnv, 0.04).texture;
    this.scene.environmentIntensity = 0.24;
    roomEnv.dispose();
    pmrem.dispose();

    // 4. Camera & OrbitControls
    const aspect =
      (container.clientWidth || 1280) / (container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(44, aspect, 0.2, 680);
    this.camera.position.set(...CAMERA_PRESETS.overview.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...CAMERA_PRESETS.overview.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 175;

    // Cancel camera preset transitions or boat tour when user grabs controls; for flow tour just unlock free camera
    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
      if (this.techEntryActive) {
        this.techEntryActive = false;
        this.techFrontOpen = true;
        this.updateTechDoorState();
      }
      if (this.tourActive) {
        this.stopBoatTour();
      }
      if (this.flowTourActive && this.flowCameraFollow) {
        this.flowCameraFollow = false;
        this.emitFlowState();
      }
    });

    // 5. Build scene modules
    this.setupLighting();
    this.buildSatelliteAndCloudLayers();
    this.buildTerrainAndOcean();
    this.buildGameAtmosphereAndLife();
    this.buildDockAndCommunityUsb();
    this.buildTouristBoat();
    this.buildUdoHouseAndGuards();
    this.buildRoofSolarArray();
    this.buildSwingCabinetAndBreakerBoard();
    this.buildEnergyFlowSystem();
    this.buildMaquettePlinth();
    this.buildHotspotProxies();
    this.buildHologramPlaques();

    this.applySimulationState(this.simState);

    // 6. Bind DOM events
    this.bindEvents();

    // 7. Start animation loop
    this.tick();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMaterials.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.disposableTextures.push(t);
    return t;
  }

  private trackPbr(set: PbrTextureSet): PbrTextureSet {
    this.trackTex(set.map);
    this.trackTex(set.normalMap);
    this.trackTex(set.roughnessMap);
    return set;
  }

  private buildSatelliteAndCloudLayers() {
    const loader = new THREE.TextureLoader();
    const aniso = this.renderer.capabilities.getMaxAnisotropy();

    // HD Satellite imagery plane framing the surrounding Isla de Cubagua bay & peninsula
    const satTex = this.trackTex(loader.load(HD_VISUAL_ASSETS.satelliteCubagua));
    satTex.colorSpace = THREE.SRGBColorSpace;
    satTex.anisotropy = aniso;

    const satMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: satTex,
      }),
    );
    const satGeo = this.trackGeo(new THREE.PlaneGeometry(340, 192));
    satGeo.rotateX(-Math.PI / 2);
    this.satellitePlaneMesh = new THREE.Mesh(satGeo, satMat);
    this.satellitePlaneMesh.position.set(4, -2.55, 0);
    this.naturalBackdropGroup.add(this.satellitePlaneMesh);

    // Seamless HD 360° Caribbean Horizon Panorama Dome (azure sky, cumulus clouds & turquoise horizon)
    const skyTex = this.trackTex(loader.load(HD_VISUAL_ASSETS.horizonPanorama));
    skyTex.colorSpace = THREE.SRGBColorSpace;
    skyTex.anisotropy = aniso;
    this.skyDomeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: skyTex,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    );
    this.skyDomeMesh = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(330, 48, 32)),
      this.skyDomeMat,
    );
    this.skyDomeMesh.rotation.y = Math.PI * 0.72;
    this.naturalBackdropGroup.add(this.skyDomeMesh);

    // Soft radial cloud puffs at high altitude (32m - 76m) for the Satellite-to-Island plunge
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = 256;
    cloudCanvas.height = 256;
    const cctx = cloudCanvas.getContext('2d');
    if (cctx) {
      const grad = cctx.createRadialGradient(128, 128, 12, 128, 128, 124);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      grad.addColorStop(0.45, 'rgba(248, 252, 255, 0.45)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      cctx.fillStyle = grad;
      cctx.fillRect(0, 0, 256, 256);
    }
    const cloudTex = this.trackTex(new THREE.CanvasTexture(cloudCanvas));
    cloudTex.colorSpace = THREE.SRGBColorSpace;
    const cloudMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const cloudGeo = this.trackGeo(new THREE.PlaneGeometry(36, 26));
    cloudGeo.rotateX(-Math.PI / 2);

    const cloudSpots: Array<[number, number, number, number]> = [
      [-26, 46, 18, 1.15],
      [-14, 58, -14, 1.35],
      [14, 52, 22, 1.2],
      [-32, 74, -8, 1.5],
      [18, 68, -20, 1.4],
      [-8, 36, 26, 0.95],
      [-36, 42, -26, 1.25],
    ];
    for (const [cx, cy, cz, sc] of cloudSpots) {
      const cMesh = new THREE.Mesh(cloudGeo, cloudMat);
      cMesh.position.set(cx, cy, cz);
      cMesh.scale.setScalar(sc);
      this.cloudsGroup.add(cMesh);
    }
    this.naturalBackdropGroup.add(this.cloudsGroup);
  }

  private setupLighting() {
    this.hemiLight = new THREE.HemisphereLight('#78C2EA', '#8D6E48', 0.42);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#FFF2D6', 1.75);
    this.sunLight.position.set(16, 22, 12);
    this.sunLight.target.position.set(4, 0.5, 0);
    this.scene.add(this.sunLight.target);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(
      this.isSoftwareGl ? 1024 : 2048,
      this.isSoftwareGl ? 1024 : 2048,
    );
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 75;
    const d = 19;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.radius = 2.0;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.018;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight('#9ACAE6', 0.22);
    this.fillLight.position.set(-18, 10, -14);
    this.scene.add(this.fillLight);
  }

  private buildTerrainAndOcean() {
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    const satTerrainPbr = this.trackPbr(createSatelliteTerrainPbrMaps(aniso));
    const seaweedTex = this.trackTex(createSeaweedPlotTexture(aniso));
    this.waterNormalTex = this.trackTex(createOceanNormalTexture(aniso));
    this.waterCausticsTex = this.trackTex(createOceanCausticsTexture(aniso));

    // High-density coastal terrain mesh (covering x: [-30, 34], z: [-28, 28]) aligned 1:1 with HD PBR overlay
    const terrainGeo = this.trackGeo(new THREE.PlaneGeometry(64, 56, 160, 140));
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + 2;
      const z = pos.getZ(i);
      pos.setX(i, x);
      pos.setY(i, groundHeightAt(x, z));
    }
    terrainGeo.computeVertexNormals();

    const terrainMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: satTerrainPbr.map,
        normalMap: satTerrainPbr.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughnessMap: satTerrainPbr.roughnessMap,
        roughness: 1.0,
        metalness: 0.02,
        envMapIntensity: 0.18,
      }),
    );
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    this.scene.add(terrainMesh);

    // Turquoise shallow sandbar transitioning to deep emerald-teal Caribbean Sea
    const waterGeo = this.trackGeo(new THREE.PlaneGeometry(52, 56, 96, 88));
    waterGeo.rotateX(-Math.PI / 2);
    waterGeo.translate(-20.0, 0.0, 0);
    const wPos = waterGeo.attributes.position;
    const wColors = new Float32Array(wPos.count * 3);
    this.waterBaseY = new Float32Array(wPos.count);

    for (let i = 0; i < wPos.count; i++) {
      const wx = wPos.getX(i);
      const wz = wPos.getZ(i);
      this.waterBaseY[i] = wPos.getY(i);
      const distOffshore = Math.max(0, cubaguaShorelineX(wz) - wx);
      const t = Math.min(1, distOffshore / 21);
      if (t < 0.35) {
        _color.set('#4CE0D2').lerp(new THREE.Color('#19A9B5'), t / 0.35);
      } else {
        _color
          .set('#19A9B5')
          .lerp(new THREE.Color('#0B5D6B'), (t - 0.35) / 0.65);
      }
      wColors[i * 3] = _color.r;
      wColors[i * 3 + 1] = _color.g;
      wColors[i * 3 + 2] = _color.b;
    }
    waterGeo.setAttribute('color', new THREE.BufferAttribute(wColors, 3));

    const waterMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        vertexColors: true,
        normalMap: this.waterNormalTex,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.14,
        metalness: 0.05,
        clearcoat: 0.72,
        clearcoatRoughness: 0.12,
        envMapIntensity: 0.65,
        transparent: true,
        opacity: 0.82,
      }),
    );
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);

    // Subtle shimmering Caribbean seabed caustics layer across the shallow turquoise shelf
    const causticsGeo = this.trackGeo(new THREE.PlaneGeometry(24, 54));
    causticsGeo.rotateX(-Math.PI / 2);
    const causticsMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.waterCausticsTex,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    const causticsMesh = new THREE.Mesh(causticsGeo, causticsMat);
    causticsMesh.position.set(-9.5, -0.14, 0);
    this.scene.add(causticsMesh);

    // Extended outer sea horizon plane blending the coastal bay seamlessly into the 360° HD panorama
    const outerSeaGeo = this.trackGeo(new THREE.RingGeometry(24, 310, 64));
    outerSeaGeo.rotateX(-Math.PI / 2);
    const outerSeaMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#0B6374',
        normalMap: this.waterNormalTex,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.16,
        metalness: 0.08,
        clearcoat: 0.65,
        envMapIntensity: 1.2,
        transparent: true,
        opacity: 0.8,
      }),
    );
    const outerSeaMesh = new THREE.Mesh(outerSeaGeo, outerSeaMat);
    outerSeaMesh.position.set(-28, -0.32, 0);
    this.naturalBackdropGroup.add(outerSeaMesh);

    // 5 Revolution Seaweed netted cultivation plots along the shallow sandbar north of the L-pier
    const plotMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: seaweedTex,
        transparent: true,
        opacity: 0.88,
        roughness: 0.85,
        depthWrite: false,
      }),
    );
    const plotGeo = this.trackGeo(new THREE.PlaneGeometry(2.3, 4.4));
    plotGeo.rotateX(-Math.PI / 2);
    const plotPositions: Array<[number, number, number]> = [
      [-4.6, -1.2, 0.24],
      [-5.1, -6.2, 0.14],
      [-4.8, -11.4, -0.04],
      [-4.1, -16.8, -0.14],
      [-4.3, -22.2, 0.08],
    ];
    for (const [px, pz, rotY] of plotPositions) {
      const plot = new THREE.Mesh(plotGeo, plotMat);
      plot.position.set(px, groundHeightAt(px, pz) + 0.08, pz);
      plot.rotation.y = rotY;
      this.scene.add(plot);
    }

    // Subtle red seaweed marker buoy pin matching aerial satellite photo (Plot 1)
    const pinGroup = new THREE.Group();
    const pinY = groundHeightAt(-4.4, -0.4);
    pinGroup.position.set(-4.4, Math.max(0.05, pinY + 0.2), -0.4);
    const pinStem = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 8)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#E2E8F0' })),
    );
    pinStem.position.y = 0.38;
    pinGroup.add(pinStem);
    const pinHead = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.2, 14, 14)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#DC2626',
          emissive: '#991B1B',
          emissiveIntensity: 0.3,
          roughness: 0.3,
        }),
      ),
    );
    pinHead.position.y = 0.84;
    pinGroup.add(pinHead);
    this.scene.add(pinGroup);

    // Authentic Isla de Cubagua xerophytic scrub (low gnarled cují canopies & olive desert brush)
    const scrubMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#626B45',
        roughness: 0.92,
      }),
    );
    const branchMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#6B553E',
        roughness: 0.94,
      }),
    );
    const tuftGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.32, 0));
    const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.04, 0.08, 0.42, 6));
    const scrubCount = 46;
    const scrubTufts = new THREE.InstancedMesh(tuftGeo, scrubMat, scrubCount * 3);
    const scrubTrunks = new THREE.InstancedMesh(trunkGeo, branchMat, scrubCount);
    scrubTufts.castShadow = !this.isSoftwareGl;
    scrubTufts.receiveShadow = true;

    let seed = 42;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < scrubCount; i++) {
      const bx = 11.4 + rand() * 17.0;
      const bz = -24 + rand() * 29.0; // north & east of SE ochre headland
      const by = groundHeightAt(bx, bz);
      const s = 0.58 + rand() * 0.92;

      _dummy.position.set(bx, by + 0.16 * s, bz);
      _dummy.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI * 2, (rand() - 0.5) * 0.35);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      scrubTrunks.setMatrixAt(i, _dummy.matrix);

      for (let t = 0; t < 3; t++) {
        const ang = (t / 3) * Math.PI * 2 + rand() * 0.8;
        const rad = 0.24 * s;
        _dummy.position.set(
          bx + Math.cos(ang) * rad,
          by + (0.24 + rand() * 0.14) * s,
          bz + Math.sin(ang) * rad,
        );
        _dummy.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
        _dummy.scale.set(s * (1.25 + rand() * 0.45), s * 0.48, s * (1.05 + rand() * 0.35));
        _dummy.updateMatrix();
        scrubTufts.setMatrixAt(i * 3 + t, _dummy.matrix);
        _color.setHSL(0.2 + rand() * 0.05, 0.22, 0.26 + rand() * 0.11);
        scrubTufts.setColorAt(i * 3 + t, _color);
      }
    }
    scrubTrunks.instanceMatrix.needsUpdate = true;
    scrubTufts.instanceMatrix.needsUpdate = true;
    if (scrubTufts.instanceColor) scrubTufts.instanceColor.needsUpdate = true;
    scrubTrunks.computeBoundingSphere();
    scrubTufts.computeBoundingSphere();
    this.naturalBackdropGroup.add(scrubTrunks, scrubTufts);

    // Coastal Venezuelan cardón cacti (Stenocereus griseus) & tuna pads on arid ridges
    const cactusMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#4E6B42', roughness: 0.78 }),
    );
    const cactusBodyGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.105, 0.135, 1.95, 8),
    );
    const cactusArmGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.075, 0.088, 0.82, 8),
    );
    const cactusCoords = [
      [14.2, -10.5],
      [15.8, -3.2],
      [18.2, 2.8],
      [16.5, -17.0],
      [12.8, -21.0],
      [19.5, -8.4],
      [14.8, 12.2],
    ];
    for (const [cx, cz] of cactusCoords) {
      const cg = new THREE.Group();
      const trunk = new THREE.Mesh(cactusBodyGeo, cactusMat);
      trunk.position.y = 0.97;
      trunk.castShadow = !this.isSoftwareGl;
      cg.add(trunk);

      const armL = new THREE.Mesh(cactusArmGeo, cactusMat);
      armL.position.set(-0.22, 1.08, 0);
      armL.rotation.z = 0.45;
      cg.add(armL);

      const armR = new THREE.Mesh(cactusArmGeo, cactusMat);
      armR.position.set(0.22, 1.28, 0);
      armR.rotation.z = -0.45;
      cg.add(armR);

      const armTop = new THREE.Mesh(cactusArmGeo, cactusMat);
      armTop.position.set(0.04, 1.46, 0.2);
      armTop.rotation.x = 0.4;
      cg.add(armTop);

      cg.position.set(cx, groundHeightAt(cx, cz), cz);
      cg.rotation.y = rand() * Math.PI * 2;
      this.naturalBackdropGroup.add(cg);
    }

    // Coastal limestone outcrops & weathered shell boulders along shoreline & ridges (clear of central courtyard)
    const rockGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.42, 0));
    const rockMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#C2B49B', roughness: 0.92 }),
    );
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, 32);
    rocks.castShadow = !this.isSoftwareGl;
    rocks.receiveShadow = true;
    for (let i = 0; i < 32; i++) {
      const rz = -23 + rand() * 44;
      const rx = cubaguaShorelineX(rz) + (rz < -8 || rz > 10 ? 0.4 + rand() * 6.5 : 12.5 + rand() * 9);
      const ry = groundHeightAt(rx, rz);
      const s = 0.36 + rand() * 0.85;
      _dummy.position.set(rx, ry + 0.07 * s, rz);
      _dummy.rotation.set(rand(), rand(), rand());
      _dummy.scale.set(s * 1.45, s * 0.52, s);
      _dummy.updateMatrix();
      rocks.setMatrixAt(i, _dummy.matrix);
      _color.setHSL(0.1 + rand() * 0.03, 0.18, 0.62 + rand() * 0.14);
      rocks.setColorAt(i, _color);
    }
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    this.naturalBackdropGroup.add(rocks);

    // Subtle soft radial contact shadow pads beneath Casa UDO and Technical Room so structures anchor physically into the sand
    const contactCanvas = document.createElement('canvas');
    contactCanvas.width = 256;
    contactCanvas.height = 256;
    const csCtx = contactCanvas.getContext('2d');
    if (csCtx) {
      const grad = csCtx.createRadialGradient(128, 128, 22, 128, 128, 124);
      grad.addColorStop(0, 'rgba(15, 22, 26, 0.42)');
      grad.addColorStop(0.68, 'rgba(15, 22, 26, 0.18)');
      grad.addColorStop(1, 'rgba(15, 22, 26, 0)');
      csCtx.fillStyle = grad;
      csCtx.fillRect(0, 0, 256, 256);
    }
    const contactTex = this.trackTex(new THREE.CanvasTexture(contactCanvas));
    const contactMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const houseContact = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(11.6, 9.6)),
      contactMat,
    );
    houseContact.rotation.x = -Math.PI / 2;
    houseContact.position.set(6.4, groundHeightAt(6.2, -2.2) + 0.025, -2.2);
    this.scene.add(houseContact);

    const cabContact = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(4.8, 3.8)),
      contactMat,
    );
    cabContact.rotation.x = -Math.PI / 2;
    cabContact.position.set(9.2, groundHeightAt(9.2, 3.6) + 0.025, 4.05);
    this.scene.add(cabContact);

    this.scene.add(this.naturalBackdropGroup);
  }

  private buildGameAtmosphereAndLife() {
    // 1. Animated shoreline seafoam surf ribbon gently lapping along Isla de Cubagua sandbar
    const surfSegs = 80;
    const surfGeo = this.trackGeo(new THREE.PlaneGeometry(1.5, 52, 2, surfSegs));
    surfGeo.rotateX(-Math.PI / 2);
    const sPos = surfGeo.attributes.position;
    this.surfFoamBaseX = new Float32Array(sPos.count);
    for (let i = 0; i < sPos.count; i++) {
      const lx = sPos.getX(i);
      const lz = sPos.getZ(i);
      const shoreX = cubaguaShorelineX(lz) - 0.55;
      const x = shoreX + lx;
      sPos.setX(i, x);
      sPos.setY(i, 0.032);
      this.surfFoamBaseX[i] = x;
    }
    surfGeo.computeVertexNormals();

    const foamCanvas = document.createElement('canvas');
    foamCanvas.width = 128;
    foamCanvas.height = 64;
    const fCtx = foamCanvas.getContext('2d');
    if (fCtx) {
      const grad = fCtx.createLinearGradient(0, 0, 128, 0);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      grad.addColorStop(0.35, 'rgba(224, 247, 250, 0.42)');
      grad.addColorStop(0.68, 'rgba(255, 255, 255, 0.78)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      fCtx.fillStyle = grad;
      fCtx.fillRect(0, 0, 128, 64);
    }
    const foamTex = this.trackTex(new THREE.CanvasTexture(foamCanvas));
    foamTex.colorSpace = THREE.SRGBColorSpace;
    const foamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: foamTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    this.surfFoamMesh = new THREE.Mesh(surfGeo, foamMat);
    this.naturalBackdropGroup.add(this.surfFoamMesh);

    // 2. Stylized soaring coastal seabirds (tropical gulls gliding over the turquoise bay)
    const gullBodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#FAF8F5', roughness: 0.55 }),
    );
    const wingTipMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.5 }),
    );
    const gullSpecs = [
      { radius: 11.5, speed: 0.24, phase: 0.0, height: 10.5, cx: -6, cz: 0 },
      { radius: 14.0, speed: 0.2, phase: 1.9, height: 12.2, cx: -4, cz: -3 },
      { radius: 9.2, speed: 0.28, phase: 3.7, height: 9.4, cx: -9, cz: 3 },
      { radius: 16.5, speed: 0.17, phase: 5.1, height: 13.6, cx: -2, cz: 1 },
    ];
    const bodyGeo = this.trackGeo(new THREE.ConeGeometry(0.08, 0.48, 6));
    bodyGeo.rotateX(Math.PI / 2);
    const wingGeo = this.trackGeo(new THREE.BoxGeometry(0.52, 0.02, 0.16));

    for (const spec of gullSpecs) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, gullBodyMat);
      root.add(body);

      const leftWing = new THREE.Mesh(wingGeo, wingTipMat);
      leftWing.position.set(-0.26, 0, 0);
      root.add(leftWing);

      const rightWing = new THREE.Mesh(wingGeo, wingTipMat);
      rightWing.position.set(0.26, 0, 0);
      root.add(rightWing);

      this.gullsGroup.add(root);
      this.gulls.push({
        root,
        leftWing,
        rightWing,
        radius: spec.radius,
        speed: spec.speed,
        phase: spec.phase,
        height: spec.height,
        centerX: spec.cx,
        centerZ: spec.cz,
      });
    }
    this.naturalBackdropGroup.add(this.gullsGroup);

    // 3. Ambient sunlit golden dust & sea-spray motes hovering over Cubagua compound
    const moteCount = 150;
    const motePos = new Float32Array(moteCount * 3);
    this.motesBasePos = new Float32Array(moteCount * 3);
    let mSeed = 1337;
    const mRand = () => {
      mSeed = (mSeed * 48271) % 2147483647;
      return (mSeed - 1) / 2147483646;
    };
    for (let i = 0; i < moteCount; i++) {
      const mx = -14 + mRand() * 28;
      const my = 0.6 + mRand() * 5.8;
      const mz = -14 + mRand() * 26;
      motePos[i * 3] = mx;
      motePos[i * 3 + 1] = my;
      motePos[i * 3 + 2] = mz;
      this.motesBasePos[i * 3] = mx;
      this.motesBasePos[i * 3 + 1] = my;
      this.motesBasePos[i * 3 + 2] = mz;
    }
    const moteGeo = this.trackGeo(new THREE.BufferGeometry());
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));

    const moteCanvas = document.createElement('canvas');
    moteCanvas.width = 64;
    moteCanvas.height = 64;
    const mCtx = moteCanvas.getContext('2d');
    if (mCtx) {
      const grad = mCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255, 250, 224, 0.95)');
      grad.addColorStop(0.5, 'rgba(253, 230, 138, 0.45)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      mCtx.fillStyle = grad;
      mCtx.fillRect(0, 0, 64, 64);
    }
    const moteTex = this.trackTex(new THREE.CanvasTexture(moteCanvas));
    moteTex.colorSpace = THREE.SRGBColorSpace;
    const moteMat = this.trackMat(
      new THREE.PointsMaterial({
        map: moteTex,
        size: 0.12,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.motesPoints = new THREE.Points(moteGeo, moteMat);
    this.naturalBackdropGroup.add(this.motesPoints);
  }

  private buildDockAndCommunityUsb() {
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    const dockTimberPbr = this.trackPbr(createTimberPlankPbrMaps(aniso, false));
    // Weathered coastal timber pier deck with crisp plank normal grain
    const dockMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: dockTimberPbr.map,
        normalMap: dockTimberPbr.normalMap,
        normalScale: new THREE.Vector2(1.35, 1.35),
        roughnessMap: dockTimberPbr.roughnessMap,
        color: '#D5CFC2',
        roughness: 1.0,
        metalness: 0.03,
        envMapIntensity: 0.25,
      }),
    );
    const pilingMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: dockTimberPbr.map,
        normalMap: dockTimberPbr.normalMap,
        color: '#6E675C',
        roughness: 0.9,
      }),
    );

    const dockGroup = new THREE.Group();
    // Pivoted at shore headland (-0.8, 2.6) and angled WNW matching aerial satellite image
    dockGroup.position.set(-0.8, 0.72, 2.6);
    dockGroup.rotation.y = -0.17;

    // Main pier span extending 14.5m out into turquoise water
    const mainDeck = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(14.5, 0.16, 1.55)),
      dockMat,
    );
    mainDeck.position.set(-7.1, 0, 0);
    mainDeck.castShadow = !this.isSoftwareGl;
    mainDeck.receiveShadow = true;
    dockGroup.add(mainDeck);

    // North-turning L-shape head at outer tip
    const lHead = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.75, 0.16, 3.6)),
      dockMat,
    );
    lHead.position.set(-14.1, 0, -1.1);
    lHead.castShadow = !this.isSoftwareGl;
    lHead.receiveShadow = true;
    dockGroup.add(lHead);

    // Concrete/wood marine pilings along pier span
    const pilingGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.11, 0.12, 2.6, 10),
    );
    for (let x = -1.0; x >= -14.0; x -= 2.6) {
      for (const zOff of [-0.65, 0.65]) {
        const pile = new THREE.Mesh(pilingGeo, pilingMat);
        pile.position.set(x, -1.07, zOff);
        pile.castShadow = !this.isSoftwareGl;
        dockGroup.add(pile);
      }
    }

    // 5 Illuminated LED Bollards along the full L-pier span (Fase 1 · Circuit 3)
    const bollardGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.06, 0.07, 0.85, 10),
    );
    const bollardBodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#2A343B',
        metalness: 0.6,
        roughness: 0.35,
      }),
    );
    const bulbGeo = this.trackGeo(new THREE.SphereGeometry(0.08, 12, 12));

    for (const bx of [-2.0, -5.2, -8.5, -11.4, -14.1]) {
      const post = new THREE.Mesh(bollardGeo, bollardBodyMat);
      post.position.set(bx, 0.5, 0.62);
      dockGroup.add(post);

      const bulbMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FFF6D6',
          emissive: '#FBBF24',
          emissiveIntensity: 0.25,
          roughness: 0.2,
        }),
      );
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(bx, 0.94, 0.62);
      dockGroup.add(bulb);
      this.ledBulbs.push(bulb);

      const pt = new THREE.PointLight('#FCD34D', 0, 7.2, 1.8);
      pt.position.set(bx, 1.08, 0.62);
      dockGroup.add(pt);
      this.ledLights.push(pt);
    }

    // L-wing corner beacon bollard illuminating the mooring elbow
    const elbowPost = new THREE.Mesh(bollardGeo, bollardBodyMat);
    elbowPost.position.set(-14.2, 0.5, 2.25);
    dockGroup.add(elbowPost);

    const elbowBulb = new THREE.Mesh(
      bulbGeo,
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FFF6D6',
          emissive: '#FBBF24',
          emissiveIntensity: 0.25,
          roughness: 0.2,
        }),
      ),
    );
    elbowBulb.position.set(-14.2, 0.94, 2.25);
    dockGroup.add(elbowBulb);
    this.ledBulbs.push(elbowBulb);

    const elbowLight = new THREE.PointLight('#FCD34D', 0, 7.5, 1.8);
    elbowLight.position.set(-14.2, 1.08, 2.25);
    dockGroup.add(elbowLight);
    this.ledLights.push(elbowLight);

    this.scene.add(dockGroup);

    // Fisherman / Seaweed Worker / Visitor 10-Port USB Support Station at pier shore entrance (Fase 1 · C4)
    const usbStation = new THREE.Group();
    const baseY = groundHeightAt(-0.15, 1.35);
    const plinth = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.6, 0.14, 1.4)),
      this.trackMat(
        new THREE.MeshStandardMaterial({ color: '#E2E0D8', roughness: 0.7 }),
      ),
    );
    plinth.position.y = 0.07;
    usbStation.add(plinth);

    const bench = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.1, 0.12, 0.42)),
      dockMat,
    );
    bench.position.set(0, 0.48, 0.35);
    usbStation.add(bench);

    const kiosk = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.5, 1.35, 0.32)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#0D7A7E',
          roughness: 0.35,
          metalness: 0.25,
        }),
      ),
    );
    kiosk.position.set(-0.35, 0.75, -0.35);
    kiosk.castShadow = !this.isSoftwareGl;
    usbStation.add(kiosk);

    const usbSignTex = this.trackTex(
      createSignTexture('CARGA USB 10P', 'Pescadores y Visitantes', '#0F1E22', '#F8FAFC', aniso),
    );
    const usbFace = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.42, 0.21)),
      this.trackMat(
        new THREE.MeshStandardMaterial({ map: usbSignTex, roughness: 0.4 }),
      ),
    );
    usbFace.position.set(-0.35, 1.15, -0.185);
    usbStation.add(usbFace);

    // Warm LED canopy light over the 10-port USB pier station
    const usbLightBulb = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.38, 0.04, 0.1)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FFF8DB',
          emissive: '#FBBF24',
          emissiveIntensity: 0.3,
          roughness: 0.2,
        }),
      ),
    );
    usbLightBulb.position.set(-0.35, 1.44, -0.22);
    usbStation.add(usbLightBulb);
    this.ledBulbs.push(usbLightBulb);

    const usbPt = new THREE.PointLight('#FCD34D', 0, 5.8, 1.8);
    usbPt.position.set(-0.35, 1.45, -0.05);
    usbStation.add(usbPt);
    this.ledLights.push(usbPt);

    usbStation.position.set(-0.15, baseY, 1.35);
    this.scene.add(usbStation);
  }

  private buildUdoHouseAndGuards() {
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    const blockPbr = this.trackPbr(createConcreteBlockPbrMaps(aniso));
    const breezePbr = this.trackPbr(createBreezeBlockPbrMaps(aniso));
    const renovatedRoofPbr = this.trackPbr(createRenovatedRoofPbrMaps(aniso));
    const warmTimberPbr = this.trackPbr(createTimberPlankPbrMaps(aniso, true));
    const coralStonePbr = this.trackPbr(createCoralStonePbrMaps(aniso));
    const houseFloorPbr = this.trackPbr(createTravertineDeckPbrMaps(aniso));
    const tankRibNormal = this.trackTex(createRibbedTankNormalMap(aniso));

    const houseGroup = new THREE.Group();
    const hx = 6.2;
    const hz = -2.2;
    const baseY = groundHeightAt(hx, hz);
    houseGroup.position.set(hx, baseY, hz);

    // Coral-concrete foundation slab + raised front veranda step matching ground photo
    const slabMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: coralStonePbr.map,
        normalMap: coralStonePbr.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: coralStonePbr.roughnessMap,
        color: '#CFC8BA',
        roughness: 1.0,
      }),
    );
    const slab = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(7.9, 0.24, 6.7)),
      slabMat,
    );
    slab.position.set(0, 0.12, 0);
    slab.receiveShadow = true;
    houseGroup.add(slab);

    // Stepped Eastern Wing Foundation (matching stepped L-footprint in satellite photo!)
    const eastWingSlab = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.45, 0.24, 3.05)),
      slabMat,
    );
    eastWingSlab.position.set(4.1, 0.12, 0.85);
    eastWingSlab.receiveShadow = true;
    houseGroup.add(eastWingSlab);

    // Clean interior coastal travertine floor for the 3 rooms (Altura aesthetic inside)
    const interiorFloor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.0, 0.04, 4.95)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          map: houseFloorPbr.map,
          normalMap: houseFloorPbr.normalMap,
          normalScale: new THREE.Vector2(0.75, 0.75),
          roughnessMap: houseFloorPbr.roughnessMap,
          color: '#F4F1EA',
          roughness: 1.0,
        }),
      ),
    );
    interiorFloor.position.set(1.4, 0.25, 0);
    interiorFloor.receiveShadow = true;
    houseGroup.add(interiorFloor);

    // Concrete block main outer walls (east side of slab)
    const wallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: blockPbr.map,
        normalMap: blockPbr.normalMap,
        normalScale: new THREE.Vector2(1.35, 1.35),
        roughnessMap: blockPbr.roughnessMap,
        roughness: 1.0,
        metalness: 0.02,
        envMapIntensity: 0.22,
      }),
    );
    this.houseWallMat = wallMat;
    const breezeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: breezePbr.map,
        normalMap: breezePbr.normalMap,
        normalScale: new THREE.Vector2(1.45, 1.45),
        roughnessMap: breezePbr.roughnessMap,
        roughness: 1.0,
        envMapIntensity: 0.22,
      }),
    );
    this.houseBreezeMat = breezeMat;
    const whitePlasterMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#DFDAD0',
        normalMap: coralStonePbr.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughness: 0.84,
        envMapIntensity: 0.2,
      }),
    );
    this.housePartitionMat = whitePlasterMat;

    // Back wall (North)
    const backWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.2, 2.55, 0.2)),
      wallMat,
    );
    backWall.position.set(1.4, 1.48, -2.5);
    backWall.castShadow = !this.isSoftwareGl;
    backWall.receiveShadow = true;
    houseGroup.add(backWall);

    // East outer wall split around central through-corridor doorway (visible light through corridor like real photo!)
    const eastWallNorth = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.2, 2.55, 1.95)),
      wallMat,
    );
    eastWallNorth.position.set(3.4, 1.48, -1.52);
    eastWallNorth.castShadow = !this.isSoftwareGl;
    houseGroup.add(eastWallNorth);

    const eastWallSouth = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.2, 2.55, 2.1)),
      wallMat,
    );
    eastWallSouth.position.set(3.4, 1.48, 1.45);
    eastWallSouth.castShadow = !this.isSoftwareGl;
    houseGroup.add(eastWallSouth);

    const eastDoorLintel = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.2, 0.55, 1.0)),
      wallMat,
    );
    eastDoorLintel.position.set(3.4, 2.48, -0.05);
    houseGroup.add(eastDoorLintel);

    // Stepped Eastern Wing Masonry Wall (matches satellite footprint projection)
    const eastWingWallN = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.3, 2.35, 0.18)),
      wallMat,
    );
    eastWingWallN.position.set(4.1, 1.38, -0.58);
    eastWingWallN.castShadow = !this.isSoftwareGl;
    houseGroup.add(eastWingWallN);

    const eastWingWallE = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 2.35, 2.95)),
      wallMat,
    );
    eastWingWallE.position.set(4.72, 1.38, 0.85);
    eastWingWallE.castShadow = !this.isSoftwareGl;
    houseGroup.add(eastWingWallE);

    const eastWingWallS = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.3, 2.35, 0.18)),
      wallMat,
    );
    eastWingWallS.position.set(4.1, 1.38, 2.28);
    eastWingWallS.castShadow = !this.isSoftwareGl;
    houseGroup.add(eastWingWallS);

    // South outer wall
    const southWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.2, 2.55, 0.2)),
      wallMat,
    );
    southWall.position.set(1.4, 1.48, 2.45);
    southWall.castShadow = !this.isSoftwareGl;
    houseGroup.add(southWall);

    // West front wall with central open corridor doorway & pierced concrete breeze-blocks ("bloques calados")
    const frontUpper = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.2, 0.48, 5.05)),
      wallMat,
    );
    frontUpper.position.set(-0.6, 2.45, 0);
    houseGroup.add(frontUpper);

    const frontSideL = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.2, 2.02, 1.9)),
      wallMat,
    );
    frontSideL.position.set(-0.6, 1.2, -1.55);
    frontSideL.castShadow = !this.isSoftwareGl;
    houseGroup.add(frontSideL);

    const frontSideR = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.2, 2.02, 2.05)),
      wallMat,
    );
    frontSideR.position.set(-0.6, 1.2, 1.45);
    frontSideR.castShadow = !this.isSoftwareGl;
    houseGroup.add(frontSideR);

    // Pierced concrete breeze-block ventilation bands ("bloques calados") flanking front doorway
    const breezeBandN = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.23, 0.56, 1.45)),
      breezeMat,
    );
    breezeBandN.position.set(-0.6, 1.94, -1.55);
    houseGroup.add(breezeBandN);

    const breezeBandS = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.23, 0.56, 1.65)),
      breezeMat,
    );
    breezeBandS.position.set(-0.6, 1.94, 1.45);
    houseGroup.add(breezeBandS);

    // Low concrete veranda masonry bench ("poyete") on right side of front facade (ground photo!)
    const verandaBench = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.72, 0.36, 1.65)),
      slabMat,
    );
    verandaBench.position.set(-1.05, 0.36, 1.55);
    verandaBench.castShadow = !this.isSoftwareGl;
    verandaBench.receiveShadow = true;
    houseGroup.add(verandaBench);

    // INTERNAL MULTI-ROOM PARTITIONS (Cuarto 1 Frío | Cuarto 2 Dormitorios | Cuarto 3 Monitoreo)
    const partNorthL = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.5, 2.1, 0.14)),
      whitePlasterMat,
    );
    partNorthL.position.set(2.15, 1.25, -0.55);
    partNorthL.castShadow = !this.isSoftwareGl;
    houseGroup.add(partNorthL);

    const partCenter = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.14, 2.1, 2.0)),
      whitePlasterMat,
    );
    partCenter.position.set(1.25, 1.25, 1.38);
    partCenter.castShadow = !this.isSoftwareGl;
    houseGroup.add(partCenter);

    // Room floor sign labels visible when renovated roof cutaway is opened
    const c1SignTex = this.trackTex(
      createSignTexture('CUARTO 1 · FRÍO', 'Cto. 2 Nevera · Cto. 3 Bomba', '#0D7A7E', '#FFFFFF', aniso),
    );
    const c1FloorSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.4, 0.42)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: c1SignTex })),
    );
    c1FloorSign.rotation.x = -Math.PI / 2;
    c1FloorSign.position.set(1.2, 0.27, -1.45);
    houseGroup.add(c1FloorSign);

    const c2SignTex = this.trackTex(
      createSignTexture('CUARTO 2 · DORMS', 'Cto. 1 LEDs + Vent/Tomas', '#D97706', '#FFFFFF', aniso),
    );
    const c2FloorSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.45, 0.42)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: c2SignTex })),
    );
    c2FloorSign.rotation.x = -Math.PI / 2;
    c2FloorSign.position.set(2.3, 0.27, 0.9);
    houseGroup.add(c2FloorSign);

    const c3SignTex = this.trackTex(
      createSignTexture('CUARTO 3 · COMMS', 'Cto. 1 C4 GFCI + USB', '#334155', '#FFFFFF', aniso),
    );
    const c3FloorSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.4, 0.42)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: c3SignTex })),
    );
    c3FloorSign.rotation.x = -Math.PI / 2;
    c3FloorSign.position.set(0.35, 0.27, 1.15);
    houseGroup.add(c3FloorSign);

    // === RENOVATED GALVALUME/ALUZINC ROOF MATCHING REAL GROUND & SATELLITE PHOTOS ===
    this.houseRoofMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: renovatedRoofPbr.map,
        normalMap: renovatedRoofPbr.normalMap,
        normalScale: new THREE.Vector2(1.5, 1.5),
        roughnessMap: renovatedRoofPbr.roughnessMap,
        color: '#C7D3DE',
        roughness: 1.0,
        metalness: 0.58,
        clearcoat: this.isSoftwareGl ? 0 : 0.18,
        clearcoatRoughness: 0.34,
        envMapIntensity: 0.48,
        transparent: true,
        opacity: 1.0,
      }),
    );

    // 1. Main West-Sloping Galvalume Gable Plane (carries coplanar 2S2P solar panels; slopes down toward front veranda!)
    const mainPitch = 0.175;
    this.houseRoofMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.55, 0.08, 6.15)),
      this.houseRoofMat,
    );
    this.houseRoofMesh.position.set(1.45, 3.04, 0.0);
    this.houseRoofMesh.rotation.z = mainPitch;
    this.houseRoofMesh.castShadow = !this.isSoftwareGl;
    this.houseRoofMesh.receiveShadow = true;
    this.houseRoofGroup.add(this.houseRoofMesh);

    // 2. East Back Gable Slope + Stepped Eastern Wing Roof (matching satellite silhouette!)
    const eastBackRoof = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.35, 0.08, 6.15)),
      this.houseRoofMat,
    );
    eastBackRoof.position.set(4.35, 3.12, 0.0);
    eastBackRoof.rotation.z = -0.26;
    eastBackRoof.castShadow = !this.isSoftwareGl;
    eastBackRoof.receiveShadow = true;
    this.houseRoofGroup.add(eastBackRoof);

    const eastWingRoof = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.55, 0.07, 3.05)),
      this.houseRoofMat,
    );
    eastWingRoof.position.set(4.15, 2.66, 0.85);
    eastWingRoof.rotation.z = -0.14;
    eastWingRoof.castShadow = !this.isSoftwareGl;
    eastWingRoof.receiveShadow = true;
    this.houseRoofGroup.add(eastWingRoof);

    // 3. Front Covered Veranda Roof (South & Center Porch) + Stepped North Boat Awning (from ground photo!)
    const porchPitch = 0.11;
    const mainPorchRoof = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.25, 0.07, 3.55)),
      this.houseRoofMat,
    );
    mainPorchRoof.position.set(-2.15, 2.48, 1.25);
    mainPorchRoof.rotation.z = porchPitch;
    mainPorchRoof.castShadow = !this.isSoftwareGl;
    mainPorchRoof.receiveShadow = true;
    this.houseRoofGroup.add(mainPorchRoof);

    const awningPitch = 0.135;
    const northBoatAwning = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.38, 0.07, 3.15)),
      this.houseRoofMat,
    );
    northBoatAwning.position.set(-2.22, 2.58, -1.85);
    northBoatAwning.rotation.z = awningPitch;
    northBoatAwning.castShadow = !this.isSoftwareGl;
    northBoatAwning.receiveShadow = true;
    this.houseRoofGroup.add(northBoatAwning);

    // 4. Exposed Underside Structural Rafters & Cross-Purlins ("vigas y correas") under Porch Roofs
    const purlinMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#5B493B',
        roughness: 0.78,
        metalness: 0.18,
      }),
    );
    for (const rz of [-3.1, -2.2, -1.3, -0.45]) {
      const rafter = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(3.25, 0.075, 0.07)),
        purlinMat,
      );
      rafter.position.set(-2.22, 2.51, rz);
      rafter.rotation.z = awningPitch;
      this.houseRoofGroup.add(rafter);
    }
    for (const px of [-3.35, -2.55, -1.75, -0.95]) {
      const dy = (px + 2.22) * Math.sin(awningPitch);
      const purlin = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.055, 0.055, 3.05)),
        purlinMat,
      );
      purlin.position.set(px, 2.47 + dy, -1.85);
      this.houseRoofGroup.add(purlin);
    }
    for (const rz of [0.1, 1.0, 1.9, 2.75]) {
      const rafter = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(3.15, 0.075, 0.07)),
        purlinMat,
      );
      rafter.position.set(-2.15, 2.41, rz);
      rafter.rotation.z = porchPitch;
      this.houseRoofGroup.add(rafter);
    }
    for (const px of [-3.35, -2.55, -1.75, -0.95]) {
      const dy = (px + 2.15) * Math.sin(porchPitch);
      const purlin = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.055, 0.055, 3.4)),
        purlinMat,
      );
      purlin.position.set(px, 2.37 + dy, 1.25);
      this.houseRoofGroup.add(purlin);
    }

    // Galvanized ridge flashing cap & front veranda fascia collar
    const trimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#CBD5E1',
        metalness: 0.76,
        roughness: 0.26,
      }),
    );
    const ridgeCap = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.24, 0.07, 6.2)),
      trimMat,
    );
    ridgeCap.position.set(3.48, 3.43, 0);
    this.houseRoofGroup.add(ridgeCap);

    const fasciaCollar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.15, 0.36)),
      trimMat,
    );
    fasciaCollar.position.set(-3.75, 2.34, -0.58);
    this.houseRoofGroup.add(fasciaCollar);

    houseGroup.add(this.houseRoofGroup);

    // Iconic White Cylindrical Veranda Columns (prominent central column + north/south corners from ground photo!)
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.105, 0.11, 2.36, 16));
    const postMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#F1F4F6', roughness: 0.55 }),
    );
    for (const [px, py, pz] of [
      [-3.45, 1.32, -3.05],
      [-3.45, 1.32, -0.58], // Central white cylindrical column from ground photo!
      [-3.45, 1.32, 2.75],
    ]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(px, py, pz);
      post.castShadow = !this.isSoftwareGl;
      post.receiveShadow = true;
      houseGroup.add(post);
    }

    // Iconic Tall Bright-Blue Vertical Drum on Front Veranda (just beside central column & doorway in ground photo!)
    const verandaDrumMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#0B63CE',
        roughness: 0.28,
        metalness: 0.08,
        clearcoat: 0.45,
        normalMap: tankRibNormal,
        normalScale: new THREE.Vector2(0.25, 0.25),
      }),
    );
    const verandaDrum = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.34, 0.34, 1.48, 22)),
      verandaDrumMat,
    );
    verandaDrum.position.set(-3.08, 0.98, -0.02);
    verandaDrum.castShadow = !this.isSoftwareGl;
    verandaDrum.receiveShadow = true;
    houseGroup.add(verandaDrum);

    const drumLid = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 18)),
      this.trackMat(
        new THREE.MeshStandardMaterial({ color: '#084C9E', roughness: 0.38 }),
      ),
    );
    drumLid.position.set(-3.08, 1.74, -0.02);
    houseGroup.add(drumLid);

    // 3 Cylindrical Water Cistern Tanks lined up north of Casa UDO (matching satellite image!)
    const tankPad = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(4.2, 0.12, 1.45)),
      slabMat,
    );
    tankPad.position.set(-0.35, 0.06, -4.05);
    tankPad.receiveShadow = true;
    houseGroup.add(tankPad);

    const whiteTankMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#E6ECF2',
        normalMap: tankRibNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.34,
        metalness: 0.06,
      }),
    );
    const blueTankMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0B63CE',
        normalMap: tankRibNormal,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.32,
        metalness: 0.08,
      }),
    );
    const tankOffsetsX = [-1.6, -0.35, 0.9];
    tankOffsetsX.forEach((tx, idx) => {
      const tank = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.46, 0.46, 1.55, 18)),
        idx === 1 ? blueTankMat : whiteTankMat,
      );
      tank.position.set(tx, 0.88, -4.05);
      tank.castShadow = !this.isSoftwareGl;
      tank.receiveShadow = true;
      houseGroup.add(tank);

      const lid = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12)),
        this.trackMat(
          new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.45 }),
        ),
      );
      lid.position.set(tx, 1.68, -4.05);
      houseGroup.add(lid);
    });

    // Connecting PVC header pipe across the 3 northern water tanks
    const tankHeader = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 2.75, 8)),
      this.trackMat(
        new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.4 }),
      ),
    );
    tankHeader.rotation.z = Math.PI / 2;
    tankHeader.position.set(-0.35, 0.28, -3.45);
    houseGroup.add(tankHeader);

    // 1/2 HP Water Pump next to northern tank manifold (Circuito 3 · C2 Bomba) — Detailed Centrifugal Model
    const pumpGroup = new THREE.Group();
    pumpGroup.position.set(-1.35, 0.22, -2.95);
    const pumpBlueMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0369A1',
        metalness: 0.62,
        roughness: 0.28,
      }),
    );
    const castIronMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#1E293B',
        metalness: 0.72,
        roughness: 0.36,
      }),
    );
    const pvcPipeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.38 }),
    );
    const valveRedMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.32 }),
    );

    // Concrete plinth + mounting feet
    const pumpPad = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.54, 0.08, 0.36)),
      slabMat,
    );
    pumpPad.position.set(0, 0.04, 0);
    pumpGroup.add(pumpPad);

    // Cast-iron motor body + axial cooling fins
    const pumpBody = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.135, 0.135, 0.32, 16)),
      pumpBlueMat,
    );
    pumpBody.rotation.z = Math.PI / 2;
    pumpBody.position.set(-0.04, 0.22, 0);
    pumpBody.castShadow = !this.isSoftwareGl;
    pumpGroup.add(pumpBody);

    for (let fin = 0; fin < 5; fin++) {
      const finRing = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.018, 16)),
        pumpBlueMat,
      );
      finRing.rotation.z = Math.PI / 2;
      finRing.position.set(-0.15 + fin * 0.055, 0.22, 0);
      pumpGroup.add(finRing);
    }

    // Centrifugal volute head (brass/iron front chamber) + top electrical terminal box
    const voluteHead = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.09, 18)),
      castIronMat,
    );
    voluteHead.rotation.z = Math.PI / 2;
    voluteHead.position.set(0.15, 0.22, 0);
    pumpGroup.add(voluteHead);

    const pumpTerminalBox = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.11, 0.08, 0.1)),
      castIronMat,
    );
    pumpTerminalBox.position.set(-0.04, 0.38, 0);
    pumpGroup.add(pumpTerminalBox);

    // Rear spinning cooling rotor
    this.pumpRotor = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 10)),
      this.trackMat(
        new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.38 }),
      ),
    );
    this.pumpRotor.rotation.z = Math.PI / 2;
    this.pumpRotor.position.set(-0.23, 0.22, 0);
    pumpGroup.add(this.pumpRotor);

    // Suction PVC pipe from northern tanks + vertical discharge riser with red ball valve & pressure gauge
    const suctionPipe = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.62, 10)),
      pvcPipeMat,
    );
    suctionPipe.rotation.x = Math.PI / 2;
    suctionPipe.position.set(0.15, 0.22, -0.32);
    pumpGroup.add(suctionPipe);

    const dischargeRiser = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.56, 10)),
      pvcPipeMat,
    );
    dischargeRiser.position.set(0.15, 0.52, 0);
    pumpGroup.add(dischargeRiser);

    const ballValve = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.11, 0.025, 0.028)),
      valveRedMat,
    );
    ballValve.position.set(0.21, 0.56, 0);
    pumpGroup.add(ballValve);

    const gaugeDial = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.025, 14)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.2 })),
    );
    gaugeDial.rotation.x = Math.PI / 2;
    gaugeDial.position.set(0.15, 0.68, 0.04);
    pumpGroup.add(gaugeDial);

    // Local IP65 Guardamotor / Breaker C2 (20 A) mounted on adjacent north wall beside the pump
    const pumpGuardBox = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.22, 0.28, 0.11)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.35 })),
    );
    pumpGuardBox.position.set(-0.42, 0.72, 0.42);
    pumpGroup.add(pumpGuardBox);
    const pumpGuardBtn = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.07, 0.05, 0.03)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#2563EB', emissive: '#2563EB', emissiveIntensity: 0.45 })),
    );
    pumpGuardBtn.position.set(-0.42, 0.73, 0.48);
    pumpGroup.add(pumpGuardBtn);

    houseGroup.add(pumpGroup);

    // Circular stone/concrete ring structure south of Casa UDO (distinctive satellite landmark!)
    const ringGroup = new THREE.Group();
    const ringWorldX = 5.1;
    const ringWorldZ = 2.85;
    ringGroup.position.set(
      ringWorldX - hx,
      groundHeightAt(ringWorldX, ringWorldZ) - baseY,
      ringWorldZ - hz,
    );

    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, 1.55, 0, Math.PI * 2, false);
    const ringHole = new THREE.Path();
    ringHole.absarc(0, 0, 1.08, 0, Math.PI * 2, true);
    ringShape.holes.push(ringHole);
    const ringWallGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(ringShape, {
        depth: 0.48,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 2,
      }),
    );
    ringWallGeo.rotateX(-Math.PI / 2);
    const ringWall = new THREE.Mesh(ringWallGeo, slabMat);
    ringWall.castShadow = !this.isSoftwareGl;
    ringWall.receiveShadow = true;
    ringGroup.add(ringWall);

    const innerPad = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(1.06, 1.06, 0.08, 24)),
      this.trackMat(
        new THREE.MeshStandardMaterial({ color: '#B4A995', roughness: 0.92 }),
      ),
    );
    innerPad.position.y = 0.04;
    innerPad.receiveShadow = true;
    ringGroup.add(innerPad);
    houseGroup.add(ringGroup);

    // Small weathered square coastal foundation pad south of circular ring (matching satellite image)
    const southPad = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.5, 0.14, 1.4)),
      slabMat,
    );
    southPad.position.set(5.6 - hx, groundHeightAt(5.6, 6.2) - baseY + 0.07, 6.2 - hz);
    southPad.rotation.y = 0.22;
    southPad.receiveShadow = true;
    houseGroup.add(southPad);

    // Parked Boat "UDO ARSH 106-23" tucked longitudinally under the north porch awning (matching ground photo!)
    const boatGroup = new THREE.Group();
    boatGroup.position.set(-2.12, 0.28, -1.92);
    boatGroup.rotation.y = -0.26;
    const hullShape = new THREE.Shape();
    hullShape.moveTo(-1.55, 0);
    hullShape.quadraticCurveTo(-0.4, 0.44, 1.32, 0.34);
    hullShape.lineTo(1.62, 0);
    hullShape.lineTo(1.32, -0.34);
    hullShape.quadraticCurveTo(-0.4, -0.44, -1.55, 0);
    const hullGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(hullShape, {
        depth: 0.52,
        bevelEnabled: true,
        bevelThickness: 0.05,
        bevelSize: 0.04,
        bevelSegments: 2,
      }),
    );
    hullGeo.rotateX(Math.PI / 2);
    const boatMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#E5DFD3',
        roughness: 0.62,
      }),
    );
    const hull = new THREE.Mesh(hullGeo, boatMat);
    hull.position.y = 0.56;
    hull.castShadow = !this.isSoftwareGl;
    boatGroup.add(hull);

    // Timber keel support chocks under the stored UDO research boat
    for (const chockX of [-0.75, 0.65]) {
      const chock = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.18, 0.14, 0.52)),
        purlinMat,
      );
      chock.position.set(chockX, 0.04, 0);
      boatGroup.add(chock);
    }

    const boatSignTex = this.trackTex(
      createSignTexture('UDO', 'ARSH 106-23', '#E5DFD3', '#1E293B', aniso),
    );
    const boatLabel = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.05, 0.32)),
      this.trackMat(
        new THREE.MeshStandardMaterial({ map: boatSignTex, roughness: 0.55 }),
      ),
    );
    boatLabel.position.set(0.12, 0.42, 0.385);
    boatGroup.add(boatLabel);
    houseGroup.add(boatGroup);

    // === CUARTO 1 FURNISHING: Realistic 2-Door Conservation Refrigerator (Cto. 2 · C1) + Kitchen Sink & Kappaphycus Samples ===
    const stainlessMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#E2E8F0',
        roughness: 0.22,
        metalness: 0.72,
      }),
    );
    const darkTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#1E293B',
        roughness: 0.38,
        metalness: 0.35,
      }),
    );
    const chromeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#F8FAFC',
        roughness: 0.14,
        metalness: 0.92,
      }),
    );

    const fridgeGroup = new THREE.Group();
    fridgeGroup.position.set(2.75, 0.25, -1.95);

    // Main insulated cabinet + lower black vent plinth
    const fridgePlinth = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.7, 0.12, 0.66)),
      darkTrimMat,
    );
    fridgePlinth.position.set(0, 0.06, 0);
    fridgeGroup.add(fridgePlinth);

    const fridgeChassis = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.72, 1.56, 0.68)),
      stainlessMat,
    );
    fridgeChassis.position.set(0, 0.9, 0);
    fridgeChassis.castShadow = !this.isSoftwareGl;
    fridgeGroup.add(fridgeChassis);

    // Distinct Upper Freezer Door + Lower Refrigerator Door facing West (-X)
    const upperDoor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.05, 0.46, 0.65)),
      stainlessMat,
    );
    upperDoor.position.set(-0.37, 1.42, 0);
    fridgeGroup.add(upperDoor);

    const lowerDoor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.05, 1.02, 0.65)),
      stainlessMat,
    );
    lowerDoor.position.set(-0.37, 0.64, 0);
    fridgeGroup.add(lowerDoor);

    // Door seam gasket + brushed chrome handles
    const doorGap = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.06, 0.025, 0.66)),
      darkTrimMat,
    );
    doorGap.position.set(-0.37, 1.17, 0);
    fridgeGroup.add(doorGap);

    for (const [hy, hh] of [
      [1.36, 0.24],
      [0.92, 0.42],
    ]) {
      const handle = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, hh, 8)),
        chromeMat,
      );
      handle.position.set(-0.42, hy, 0.24);
      fridgeGroup.add(handle);
    }

    // Recessed LED Temperature Display & Water Dispenser Niche
    const dispenserFrame = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.04, 0.34, 0.24)),
      darkTrimMat,
    );
    dispenserFrame.position.set(-0.39, 0.94, -0.05);
    fridgeGroup.add(dispenserFrame);

    this.fridgeGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0D7A7E',
        emissive: '#14B8A6',
        emissiveIntensity: 0.9,
        roughness: 0.18,
      }),
    );
    const fridgeDisplay = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.045, 0.12, 0.18)),
      this.fridgeGlowMat,
    );
    fridgeDisplay.position.set(-0.4, 1.02, -0.05);
    fridgeGroup.add(fridgeDisplay);

    // Local wall Voltage Protector / Breaker C1 (20 A) beside Fridge
    const fridgeProtBox = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.08, 0.22, 0.16)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.3 })),
    );
    fridgeProtBox.position.set(0.42, 1.15, -0.35);
    fridgeGroup.add(fridgeProtBox);
    const fridgeProtLed = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.09, 0.04, 0.05)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#06B6D4', emissive: '#06B6D4', emissiveIntensity: 0.9 })),
    );
    fridgeProtLed.position.set(0.42, 1.18, -0.35);
    fridgeGroup.add(fridgeProtLed);

    houseGroup.add(fridgeGroup);

    // Realistic Kitchen Counter with Recessed Stainless Sink, Gooseneck Faucet & Kappaphycus Sample Tray
    const kitchenGroup = new THREE.Group();
    kitchenGroup.position.set(1.45, 0.25, -2.02);
    const counterBase = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.42, 0.78, 0.6)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          map: warmTimberPbr.map,
          normalMap: warmTimberPbr.normalMap,
          roughnessMap: warmTimberPbr.roughnessMap,
          roughness: 1.0,
        }),
      ),
    );
    counterBase.position.set(0, 0.39, 0);
    kitchenGroup.add(counterBase);

    const counterTop = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.46, 0.06, 0.64)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.25 })),
    );
    counterTop.position.set(0, 0.81, 0);
    kitchenGroup.add(counterTop);

    const sinkBasin = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.48, 0.03, 0.38)),
      stainlessMat,
    );
    sinkBasin.position.set(-0.34, 0.84, 0);
    kitchenGroup.add(sinkBasin);

    const faucetStem = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.014, 0.016, 0.24, 8)),
      chromeMat,
    );
    faucetStem.position.set(-0.34, 0.96, -0.22);
    kitchenGroup.add(faucetStem);

    const faucetSpout = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8)),
      chromeMat,
    );
    faucetSpout.rotation.x = Math.PI / 2;
    faucetSpout.position.set(-0.34, 1.06, -0.16);
    kitchenGroup.add(faucetSpout);

    // Kappaphycus sample crate on counter
    const sampleTray = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.42, 0.1, 0.32)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#0F766E', roughness: 0.55 })),
    );
    sampleTray.position.set(0.32, 0.89, 0.02);
    kitchenGroup.add(sampleTray);
    const algaeSamples = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.36, 0.05, 0.26)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#991B1B', roughness: 0.78 })),
    );
    algaeSamples.position.set(0.32, 0.94, 0.02);
    kitchenGroup.add(algaeSamples);

    houseGroup.add(kitchenGroup);

    // === CUARTO 2 FURNISHING: Realistic Coastal Beds (4–8 team) + Nightstand & Lamp ===
    const bedFrameMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: warmTimberPbr.map,
        normalMap: warmTimberPbr.normalMap,
        roughnessMap: warmTimberPbr.roughnessMap,
        roughness: 1.0,
      }),
    );
    const mattressMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.85 }),
    );
    const blanketMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#0E7490', roughness: 0.82 }),
    );
    const pillowMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#EED9B7', roughness: 0.78 }),
    );
    for (const [bx, bz] of [
      [2.58, 0.22],
      [2.58, 1.72],
    ]) {
      const bedGroup = new THREE.Group();
      bedGroup.position.set(bx, 0.25, bz);

      // 4 Corner Legs
      for (const lx of [-0.56, 0.56]) {
        for (const lz of [-0.36, 0.36]) {
          const leg = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(0.06, 0.32, 0.06)),
            bedFrameMat,
          );
          leg.position.set(lx, 0.16, lz);
          bedGroup.add(leg);
        }
      }
      // Side Rails + Slatted Headboard (East wall) + Low Footboard
      const platform = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.18, 0.12, 0.78)),
        bedFrameMat,
      );
      platform.position.set(0, 0.28, 0);
      bedGroup.add(platform);

      const headboard = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.07, 0.74, 0.8)),
        bedFrameMat,
      );
      headboard.position.set(0.57, 0.55, 0);
      bedGroup.add(headboard);

      const footboard = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.06, 0.38, 0.8)),
        bedFrameMat,
      );
      footboard.position.set(-0.57, 0.36, 0);
      bedGroup.add(footboard);

      // Mattress + Folded Coastal Blanket + Two Pillows
      const mattress = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.08, 0.16, 0.72)),
        mattressMat,
      );
      mattress.position.set(0, 0.42, 0);
      bedGroup.add(mattress);

      const blanket = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.68, 0.175, 0.74)),
        blanketMat,
      );
      blanket.position.set(-0.2, 0.425, 0);
      bedGroup.add(blanket);

      for (const pz of [-0.17, 0.17]) {
        const pillow = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.24, 0.1, 0.28)),
          pillowMat,
        );
        pillow.position.set(0.36, 0.54, pz);
        bedGroup.add(pillow);
      }

      houseGroup.add(bedGroup);
    }

    // Shared Wooden Nightstand + Warm Bedside Lamp between the 2 beds
    const nightstand = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.42, 0.48, 0.44)),
      bedFrameMat,
    );
    nightstand.position.set(2.92, 0.49, 0.97);
    houseGroup.add(nightstand);
    const lampBase = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.055, 0.07, 0.14, 10)),
      chromeMat,
    );
    lampBase.position.set(2.92, 0.8, 0.97);
    houseGroup.add(lampBase);
    const lampShade = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.07, 0.12, 0.15, 12)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FEF3C7',
          emissive: '#F59E0B',
          emissiveIntensity: 0.45,
          roughness: 0.6,
        }),
      ),
    );
    lampShade.position.set(2.92, 0.94, 0.97);
    houseGroup.add(lampShade);

    // === CUARTO 3 FURNISHING: Realistic Comms Desk, Chair, Monitor, Starlink Router, VHF Radio & GFCI Outlet (Cto. 1 · C4) ===
    const commsGroup = new THREE.Group();
    commsGroup.position.set(0.35, 0.25, 1.92);

    // Desktop + 2 Legs + Side Drawer Pedestal
    const deskTop = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.24, 0.055, 0.64)),
      bedFrameMat,
    );
    deskTop.position.set(0, 0.74, 0);
    commsGroup.add(deskTop);

    const drawerUnit = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.36, 0.71, 0.56)),
      bedFrameMat,
    );
    drawerUnit.position.set(0.4, 0.355, 0);
    commsGroup.add(drawerUnit);

    for (const lz of [-0.26, 0.26]) {
      const deskLeg = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.05, 0.71, 0.05)),
        darkTrimMat,
      );
      deskLeg.position.set(-0.56, 0.355, lz);
      commsGroup.add(deskLeg);
    }

    // Swivel Office Chair tucked in front of desk (-Z)
    const chairSeat = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.42, 0.06, 0.4)),
      darkTrimMat,
    );
    chairSeat.position.set(-0.15, 0.46, -0.52);
    commsGroup.add(chairSeat);
    const chairBack = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.4, 0.44, 0.05)),
      darkTrimMat,
    );
    chairBack.position.set(-0.15, 0.7, -0.71);
    commsGroup.add(chairBack);
    const chairStem = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.03, 0.035, 0.42, 8)),
      chromeMat,
    );
    chairStem.position.set(-0.15, 0.22, -0.52);
    commsGroup.add(chairStem);
    const chairBase = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 10)),
      darkTrimMat,
    );
    chairBase.position.set(-0.15, 0.03, -0.52);
    commsGroup.add(chairBase);

    // Widescreen Monitor on Stand + Keyboard
    const monitorStand = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.14, 0.12)),
      darkTrimMat,
    );
    monitorStand.position.set(-0.14, 0.83, 0.14);
    commsGroup.add(monitorStand);

    const monitorBezel = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.52, 0.34, 0.04)),
      darkTrimMat,
    );
    monitorBezel.position.set(-0.14, 1.03, 0.14);
    commsGroup.add(monitorBezel);

    this.commsGlowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0284C7',
        emissive: '#38BDF8',
        emissiveIntensity: 0.92,
        roughness: 0.18,
      }),
    );
    const monitorScreen = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.47, 0.29)),
      this.commsGlowMat,
    );
    monitorScreen.position.set(-0.14, 1.03, 0.118);
    monitorScreen.rotation.y = Math.PI;
    commsGroup.add(monitorScreen);

    const keyboard = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.36, 0.02, 0.13)),
      darkTrimMat,
    );
    keyboard.position.set(-0.14, 0.78, -0.08);
    commsGroup.add(keyboard);

    // White Starlink / Satellite Router
    const satRouter = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.22, 0.16, 0.07)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.28 })),
    );
    satRouter.position.set(-0.48, 0.85, 0.12);
    commsGroup.add(satRouter);

    // Marine VHF Radio Unit + Side Handset + Tall Whip Antenna
    const vhfBox = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.28, 0.14, 0.22)),
      darkTrimMat,
    );
    vhfBox.position.set(0.34, 0.84, 0.08);
    commsGroup.add(vhfBox);

    const vhfAntenna = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.006, 0.01, 0.56, 6)),
      chromeMat,
    );
    vhfAntenna.position.set(0.44, 1.18, 0.15);
    commsGroup.add(vhfAntenna);

    this.vhfLedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#10B981',
        emissive: '#10B981',
        emissiveIntensity: 1.0,
      }),
    );
    const vhfLed = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.11, 0.045, 0.02)),
      this.vhfLedMat,
    );
    vhfLed.position.set(0.34, 0.85, -0.035);
    commsGroup.add(vhfLed);

    // Local Wall GFCI Marine Outlet Box (C4 · 20 A GFCI) on South Wall behind desk
    const gfciWallBox = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.16, 0.22, 0.07)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.35 })),
    );
    gfciWallBox.position.set(0.05, 1.12, 0.4);
    commsGroup.add(gfciWallBox);
    const gfciAccent = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.06, 0.04, 0.02)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: '#D97706', emissive: '#F59E0B', emissiveIntensity: 0.7 })),
    );
    gfciAccent.position.set(0.05, 1.12, 0.36);
    commsGroup.add(gfciAccent);

    houseGroup.add(commsGroup);

    // 4 Realistic Standing/Wall Fans with Circular Base, Motor Housing & Protective Wire Guard Ring (Cto. 1 · C4)
    const fanStandMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#334155',
        metalness: 0.6,
        roughness: 0.34,
      }),
    );
    const bladeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.26 }),
    );
    const fanCoords: Array<[number, number, number, boolean]> = [
      [1.8, 1.32, 1.05, true], // Dorms pedestal fan (Ventilador 1)
      [0.15, 1.32, 0.45, true], // Comms/living room pedestal fan (Ventilador 2)
    ];
    for (const [fx, fy, fz, hasBase] of fanCoords) {
      const fanGroup = new THREE.Group();
      fanGroup.position.set(fx, fy, fz);

      if (hasBase) {
        const post = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.02, 0.032, 1.04, 10)),
          chromeMat,
        );
        post.position.y = -0.52;
        fanGroup.add(post);

        const baseDisk = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.22, 0.25, 0.045, 18)),
          fanStandMat,
        );
        baseDisk.position.y = -1.04;
        fanGroup.add(baseDisk);
      }

      // Rear motor housing + protective circular guard ring
      const motorPod = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.065, 0.055, 0.14, 12)),
        fanStandMat,
      );
      motorPod.rotation.z = Math.PI / 2;
      motorPod.position.x = -0.07;
      fanGroup.add(motorPod);

      const guardRing = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.29, 0.012, 8, 24)),
        chromeMat,
      );
      guardRing.rotation.y = Math.PI / 2;
      fanGroup.add(guardRing);

      const blades = new THREE.Group();
      const hub = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.035, 10)),
        fanStandMat,
      );
      hub.rotation.x = Math.PI / 2;
      blades.add(hub);
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.085, 0.24, 0.012)),
          bladeMat,
        );
        blade.position.y = 0.14;
        blade.rotation.y = 0.22;
        const pivot = new THREE.Group();
        pivot.rotation.z = (b * Math.PI * 2) / 3;
        pivot.add(blade);
        blades.add(pivot);
      }
      blades.rotation.y = Math.PI / 2;
      fanGroup.add(blades);
      this.fanBlades.push(blades);
      houseGroup.add(fanGroup);
    }

    // 5 Realistic IP65 House/Room/Patio LED Canopy Fixtures (plus 3 on dock = 8 LEDs total · Cto. 1 C3)
    const ledPositions = [
      [-3.15, 2.48, -2.0],
      [-3.15, 2.48, 2.0],
      [2.1, 2.38, -1.5], // Cuarto 1 Cold Room LED
      [2.3, 2.38, 1.0], // Cuarto 2 Dorms LED
      [0.35, 2.38, 1.15], // Cuarto 3 Comms LED
    ];
    const canopyGeo = this.trackGeo(new THREE.CylinderGeometry(0.13, 0.14, 0.04, 14));
    const bulbGeo = this.trackGeo(new THREE.SphereGeometry(0.085, 12, 10, 0, Math.PI * 2, Math.PI * 0.4, Math.PI * 0.6));
    for (const [lx, ly, lz] of ledPositions) {
      const canopy = new THREE.Mesh(canopyGeo, darkTrimMat);
      canopy.position.set(lx, ly + 0.04, lz);
      houseGroup.add(canopy);

      const bMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FFFBEB',
          emissive: '#FBBF24',
          emissiveIntensity: 0.28,
          roughness: 0.2,
        }),
      );
      const bMesh = new THREE.Mesh(bulbGeo, bMat);
      bMesh.position.set(lx, ly + 0.02, lz);
      houseGroup.add(bMesh);
      this.ledBulbs.push(bMesh);

      const pLight = new THREE.PointLight('#FDE68A', 0, 7, 2);
      pLight.position.set(lx, ly - 0.12, lz);
      houseGroup.add(pLight);
      this.ledLights.push(pLight);
    }

    // 4-Legged Wooden Sorting Table + Kappaphycus Harvest Crates under Porch Shade
    const porchTableGroup = new THREE.Group();
    porchTableGroup.position.set(-2.3, 0.22, 1.3);
    const tableTop = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.5, 0.07, 0.85)),
      bedFrameMat,
    );
    tableTop.position.set(0, 0.72, 0);
    porchTableGroup.add(tableTop);
    for (const tx of [-0.66, 0.66]) {
      for (const tz of [-0.34, 0.34]) {
        const tLeg = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.065, 0.7, 0.065)),
          bedFrameMat,
        );
        tLeg.position.set(tx, 0.35, tz);
        porchTableGroup.add(tLeg);
      }
    }
    for (const cxOff of [-0.36, 0.32]) {
      const crate = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.48, 0.18, 0.38)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.5 })),
      );
      crate.position.set(cxOff, 0.84, 0);
      porchTableGroup.add(crate);
      const harvest = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.42, 0.07, 0.32)),
        this.trackMat(new THREE.MeshStandardMaterial({ color: '#7F1D1D', roughness: 0.8 })),
      );
      harvest.position.set(cxOff, 0.92, 0);
      porchTableGroup.add(harvest);
    }
    houseGroup.add(porchTableGroup);

    // 7 Coastal Guard Dogs around the UDO station!
    const dogPlacements: Array<[number, number, number, string]> = [
      [-3.6, 1.1, 0.5, '#A16E45'],
      [-2.5, 2.7, -0.4, '#C69563'],
      [-4.4, -0.8, 1.9, '#6F4E37'],
      [0.1, 3.3, 0.9, '#D4A874'],
      [-1.4, -3.5, -1.1, '#4A3728'],
      [3.9, 2.8, 2.3, '#B57B4C'],
      [-5.1, 3.6, 0.2, '#8D6242'],
    ];
    for (const [dx, dz, rotY, furHex] of dogPlacements) {
      const dog = this.createDogMesh(furHex);
      const wx = hx + dx;
      const wz = hz + dz;
      dog.position.set(dx, groundHeightAt(wx, wz) - baseY, dz);
      dog.rotation.y = rotY;
      houseGroup.add(dog);
    }

    this.scene.add(houseGroup);
  }

  private createDogMesh(furHex: string): THREE.Group {
    const g = new THREE.Group();
    const furMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: furHex, roughness: 0.85 }),
    );
    const collarMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#0D7A7E', roughness: 0.5 }),
    );

    // Body
    const body = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.48, 0.22, 0.22)),
      furMat,
    );
    body.position.y = 0.28;
    body.castShadow = !this.isSoftwareGl;
    g.add(body);

    // Head
    const head = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.18, 0.17)),
      furMat,
    );
    head.position.set(0.27, 0.4, 0);
    g.add(head);

    // Snout
    const snout = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.1, 0.08, 0.1)),
      furMat,
    );
    snout.position.set(0.38, 0.37, 0);
    g.add(snout);

    // Ears
    const earGeo = this.trackGeo(new THREE.ConeGeometry(0.035, 0.09, 4));
    for (const ez of [-0.055, 0.055]) {
      const ear = new THREE.Mesh(earGeo, furMat);
      ear.position.set(0.25, 0.52, ez);
      g.add(ear);
    }

    // Collar
    const collar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.05, 0.19, 0.19)),
      collarMat,
    );
    collar.position.set(0.21, 0.35, 0);
    g.add(collar);

    // 4 Legs
    const legGeo = this.trackGeo(new THREE.BoxGeometry(0.06, 0.2, 0.06));
    for (const lx of [-0.17, 0.17]) {
      for (const lz of [-0.07, 0.07]) {
        const leg = new THREE.Mesh(legGeo, furMat);
        leg.position.set(lx, 0.1, lz);
        g.add(leg);
      }
    }

    // Tail
    const tail = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.04, 0.04)),
      furMat,
    );
    tail.position.set(-0.29, 0.36, 0);
    tail.rotation.z = 0.65;
    g.add(tail);

    return g;
  }

  private buildRoofSolarArray() {
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    this.pvPbr = this.trackPbr(createSolarPanelPbrMaps(aniso));
    this.brushedMetalPbr = this.trackPbr(
      createBrushedMetalPbrMaps(aniso, '#CFD8E2'),
    );

    // Coplanar Solar Array Group mounted flush & exact on Casa UDO's renovated Galvalume roof slope
    this.pergolaArrayGroup = new THREE.Group();
    this.pergolaArrayGroup.position.set(1.45, 3.04, 0.05);
    this.pergolaArrayGroup.rotation.z = 0.175;
    this.houseRoofGroup.add(this.pergolaArrayGroup);

    this.rebuildSolarArray(this.simState.panelCountPreview);

    // IP65 DC Combiner Box mounted on the south-east exterior wall of Casa UDO (with visible fuses, DPS, DC disconnect & PE ground)
    const hx = 6.2;
    const hz = -2.2;
    const yHouse = groundHeightAt(hx, hz);
    const combGroup = new THREE.Group();
    combGroup.position.set(hx + 2.85, yHouse + 1.55, hz + 2.58);

    const combBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.42, 0.52, 0.22)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#CBD5E1',
          roughness: 0.36,
          metalness: 0.3,
        }),
      ),
    );
    combBody.castShadow = !this.isSoftwareGl;
    combGroup.add(combBody);

    const pvCombTex = this.trackTex(createPvCombinerTexture(aniso));
    const combInterior = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.36, 0.45)),
      this.trackMat(
        new THREE.MeshStandardMaterial({ map: pvCombTex, roughness: 0.35 }),
      ),
    );
    combInterior.position.set(0, 0, 0.112);
    combGroup.add(combInterior);

    // Physical 3D 2x gPV 20A fuse holders + SPD PV Tipo II (Orange cartridge + green OK LED) + Seccionador DC 40A
    const darkFuseMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.35 }),
    );
    const dpsRedMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.32 }),
    );
    const spdOrangeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#EA580C', roughness: 0.28 }),
    );
    const spdOkGreenMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#22C55E',
        emissive: '#22C55E',
        emissiveIntensity: 0.9,
      }),
    );
    const yellowBaseMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.35 }),
    );
    for (let i = 0; i < 2; i++) {
      const fuse = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.055, 0.095, 0.035)),
        darkFuseMat,
      );
      fuse.position.set(-0.11 + i * 0.08, 0.075, 0.125);
      combGroup.add(fuse);
    }
    const pvDps = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.088, 0.1, 0.04)),
      spdOrangeMat,
    );
    pvDps.position.set(0.085, 0.075, 0.126);
    combGroup.add(pvDps);
    const pvSpdLed = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.032, 0.016, 0.012)),
      spdOkGreenMat,
    );
    pvSpdLed.position.set(0.085, 0.105, 0.145);
    combGroup.add(pvSpdLed);

    const rotaryBase = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.11, 0.11, 0.025)),
      yellowBaseMat,
    );
    rotaryBase.position.set(-0.07, -0.07, 0.125);
    combGroup.add(rotaryBase);

    const rotaryKnob = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 0.035, 12)),
      dpsRedMat,
    );
    rotaryKnob.rotation.x = Math.PI / 2;
    rotaryKnob.position.set(-0.07, -0.07, 0.145);
    combGroup.add(rotaryKnob);

    // Smoked acrylic protective inspection cover
    const combGlass = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.39, 0.48, 0.016)),
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#E2E8F0',
          transparent: true,
          opacity: 0.22,
          roughness: 0.1,
          depthWrite: false,
        }),
      ),
    );
    combGlass.position.set(0, 0, 0.158);
    combGroup.add(combGlass);

    // Bottom waterproof cable glands
    for (const gx of [-0.11, -0.03, 0.05, 0.12]) {
      const gland = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.04, 8)),
        darkFuseMat,
      );
      gland.position.set(gx, -0.28, 0);
      combGroup.add(gland);
    }
    this.scene.add(combGroup);

    // Green PE Equipotential Grounding Wire from Solar Rails/Roof -> PV Combiner DPS -> Casa UDO Grounding Pit
    const peWireMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#16A34A',
        roughness: 0.35,
        metalness: 0.15,
      }),
    );
    const copperMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#D97706',
        metalness: 0.88,
        roughness: 0.22,
      }),
    );
    const pvGroundY = groundHeightAt(hx + 2.85, hz + 2.82);
    const pvPeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(hx + 2.6, yHouse + 2.95, hz + 1.25),
      new THREE.Vector3(hx + 2.98, yHouse + 2.55, hz + 2.58),
      new THREE.Vector3(hx + 2.97, yHouse + 1.48, hz + 2.58),
      new THREE.Vector3(hx + 2.97, pvGroundY + 0.14, hz + 2.66),
      new THREE.Vector3(hx + 2.85, pvGroundY + 0.16, hz + 2.82),
    ]);
    const pvPeTube = new THREE.Mesh(
      this.trackGeo(new THREE.TubeGeometry(pvPeCurve, 24, 0.016, 6, false)),
      peWireMat,
    );
    this.scene.add(pvPeTube);

    // Casa UDO Roof/PV Copperweld Grounding Inspection Pit
    const pvPitGroup = new THREE.Group();
    pvPitGroup.position.set(hx + 2.85, pvGroundY, hz + 2.82);
    const pitConcreteMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.8 }),
    );
    const pitInteriorMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.9 }),
    );
    const pvPitRim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.36, 0.1, 0.36)),
      pitConcreteMat,
    );
    pvPitRim.position.y = 0.05;
    pvPitGroup.add(pvPitRim);
    const pvPitWell = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.24, 0.11, 0.24)),
      pitInteriorMat,
    );
    pvPitWell.position.y = 0.055;
    pvPitGroup.add(pvPitWell);
    const pvRod = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 10)),
      copperMat,
    );
    pvRod.position.y = 0.12;
    pvPitGroup.add(pvRod);
    const pvClamp = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.05, 0.04, 0.05)),
      copperMat,
    );
    pvClamp.position.y = 0.17;
    pvPitGroup.add(pvClamp);
    this.scene.add(pvPitGroup);
  }

  private rebuildSolarArray(panelCount: number) {
    while (this.pergolaArrayGroup.children.length > 0) {
      const child = this.pergolaArrayGroup.children[0];
      this.pergolaArrayGroup.remove(child);
    }

    const panelMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: this.pvPbr.map,
        normalMap: this.pvPbr.normalMap,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: this.pvPbr.roughnessMap,
        roughness: 1.0,
        metalness: 0.24,
        clearcoat: this.isSoftwareGl ? 0.2 : 0.55,
        clearcoatRoughness: 0.14,
        envMapIntensity: 0.45,
      }),
    );
    const frameMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: this.brushedMetalPbr.map,
        normalMap: this.brushedMetalPbr.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: this.brushedMetalPbr.roughnessMap,
        metalness: 0.86,
        roughness: 0.9,
        anisotropy: this.isSoftwareGl ? 0 : 0.72,
      }),
    );
    const clampMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: this.brushedMetalPbr.map,
        normalMap: this.brushedMetalPbr.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: this.brushedMetalPbr.roughnessMap,
        color: '#94A3B8',
        metalness: 0.9,
        roughness: 0.85,
        anisotropy: this.isSoftwareGl ? 0 : 0.65,
      }),
    );

    // 4 panels = 2×2; 5 panels = 3 + 2 centered on Galvalume roof (3,50 kWp); 6 panels = 3×2; 8 panels = 4×2
    const cols = panelCount <= 4 ? 2 : panelCount <= 6 ? 3 : panelCount <= 16 ? 4 : 6;
    const rows = Math.ceil(panelCount / cols);
    const pw = 1.15;
    const ph = 2.05;
    const gap = 0.08;

    const totalW = cols * pw + (cols - 1) * gap;
    const totalH = rows * ph + (rows - 1) * gap;

    // Extruded anodized aluminum mounting rails + AISI 316 standing-seam roof clamps sized per row
    const clampGeo = this.trackGeo(new THREE.BoxGeometry(0.09, 0.05, 0.07));
    for (let r = 0; r < rows; r++) {
      const panelsInRow = Math.min(cols, panelCount - r * cols);
      if (panelsInRow <= 0) break;
      const rowW = panelsInRow * pw + (panelsInRow - 1) * gap;
      const rz = -totalH / 2 + ph / 2 + r * (ph + gap);
      for (const railOff of [-0.55, 0.55]) {
        const rail = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(rowW + 0.26, 0.04, 0.045)),
          frameMat,
        );
        rail.position.set(0, 0.08, rz + railOff);
        this.pergolaArrayGroup.add(rail);

        for (let cx = -rowW / 2; cx <= rowW / 2 + 0.01; cx += 0.8) {
          const clamp = new THREE.Mesh(clampGeo, clampMat);
          clamp.position.set(cx, 0.055, rz + railOff);
          this.pergolaArrayGroup.add(clamp);
        }
      }
    }

    let placed = 0;
    const panelGeo = this.trackGeo(new THREE.BoxGeometry(pw, 0.04, ph));
    for (let r = 0; r < rows; r++) {
      const panelsInRow = Math.min(cols, panelCount - r * cols);
      if (panelsInRow <= 0) break;
      const rowW = panelsInRow * pw + (panelsInRow - 1) * gap;
      for (let c = 0; c < panelsInRow; c++) {
        if (placed >= panelCount) break;
        const px = -rowW / 2 + pw / 2 + c * (pw + gap);
        const pz = -totalH / 2 + ph / 2 + r * (ph + gap);
        const panel = new THREE.Mesh(panelGeo, panelMat);
        panel.position.set(px, 0.12, pz);
        panel.castShadow = !this.isSoftwareGl;
        panel.receiveShadow = true;
        this.pergolaArrayGroup.add(panel);
        placed++;
      }
    }

    if (!this.solarPanelGlowMat) {
      this.solarPanelGlowMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: '#FCD34D',
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
    }
    const glowPlane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(totalW + 0.14, totalH + 0.14)),
      this.solarPanelGlowMat,
    );
    glowPlane.rotation.x = -Math.PI / 2;
    glowPlane.position.set(0, 0.156, 0);
    this.pergolaArrayGroup.add(glowPlane);
    this.solarPanelGlowMesh = glowPlane;

    this.currentRenderedPanels = panelCount;
  }

  private buildSwingCabinetAndBreakerBoard() {
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    const whiteBlockPbr = this.trackPbr(createWhiteBlockWallPbrMaps(aniso));
    const travertinePbr = this.trackPbr(createTravertineDeckPbrMaps(aniso));
    const spiFrontTex = this.trackTex(createSwingInverterTexture(aniso));
    const dcProtTex = this.trackTex(createDcProtectionCabinetTexture(aniso));
    const mpptFrontTex = this.trackTex(createSwingMpptTexture(aniso));
    const batLabelTex = this.trackTex(createSwingBatteryTexture(aniso));
    const breakerInteriorTex = this.trackTex(
      createBreakerPanelInteriorTexture(aniso),
    );
    const groundSignTex = this.trackTex(createGroundingPitSignTexture(aniso));

    const cabGroup = new THREE.Group();
    const cx = 9.2;
    const cz = 3.6;
    const baseY = groundHeightAt(cx, cz);
    cabGroup.position.set(cx, baseY, cz);

    // 1. Polished Coastal Concrete / Travertine Floor Slab with generous walkable maintenance aisle
    const slab = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.25, 0.16, 2.35)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          map: travertinePbr.map,
          normalMap: travertinePbr.normalMap,
          normalScale: new THREE.Vector2(0.8, 0.8),
          roughnessMap: travertinePbr.roughnessMap,
          roughness: 1.0,
          metalness: 0.04,
        }),
      ),
    );
    slab.position.set(0, 0.08, 0.48);
    slab.receiveShadow = true;
    cabGroup.add(slab);

    // 2. White-Painted Concrete Block L-Wall (matching swing_catalog_techwall)
    const whiteBlockMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: whiteBlockPbr.map,
        normalMap: whiteBlockPbr.normalMap,
        normalScale: new THREE.Vector2(1.35, 1.35),
        roughnessMap: whiteBlockPbr.roughnessMap,
        roughness: 1.0,
        metalness: 0.02,
        envMapIntensity: 0.22,
      }),
    );

    // Main Rear Block Wall (holding SPI 5 kW + MPPT 100A + Breaker Board)
    const rearWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.05, 2.38, 0.18)),
      whiteBlockMat,
    );
    rearWall.position.set(0.05, 1.35, -0.48);
    rearWall.castShadow = !this.isSoftwareGl;
    rearWall.receiveShadow = true;
    cabGroup.add(rearWall);

    // Left (West) Enclosed Block Wall with Brushed Aluminum Louvered Ventilation Grille
    const westWallBottom = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 1.15, 2.15)),
      whiteBlockMat,
    );
    westWallBottom.position.set(-1.42, 0.74, 0.54);
    westWallBottom.castShadow = !this.isSoftwareGl;
    westWallBottom.receiveShadow = true;
    cabGroup.add(westWallBottom);

    const westWallLintel = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.42, 2.15)),
      whiteBlockMat,
    );
    westWallLintel.position.set(-1.42, 2.33, 0.54);
    cabGroup.add(westWallLintel);

    const westPillarN = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.85, 0.56)),
      whiteBlockMat,
    );
    westPillarN.position.set(-1.42, 1.72, -0.25);
    cabGroup.add(westPillarN);

    const westPillarS = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.85, 0.72)),
      whiteBlockMat,
    );
    westPillarS.position.set(-1.42, 1.72, 1.25);
    cabGroup.add(westPillarS);

    const brushedCharcoalPbr = this.trackPbr(
      createBrushedMetalPbrMaps(aniso, '#2A333E'),
    );
    const brushedAluminumPbr = this.trackPbr(
      createBrushedMetalPbrMaps(aniso, '#C4CDD6'),
    );

    const alumDarkMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: brushedCharcoalPbr.map,
        normalMap: brushedCharcoalPbr.normalMap,
        normalScale: new THREE.Vector2(0.5, 0.5),
        roughnessMap: brushedCharcoalPbr.roughnessMap,
        metalness: 0.72,
        roughness: 0.95,
      }),
    );
    const louverMetalMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        map: brushedAluminumPbr.map,
        normalMap: brushedAluminumPbr.normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: brushedAluminumPbr.roughnessMap,
        metalness: 0.82,
        roughness: 0.88,
        anisotropy: this.isSoftwareGl ? 0 : 0.65,
      }),
    );
    const louverPlenumMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0F172A',
        roughness: 0.9,
      }),
    );

    const addLouverVent = (
      w: number,
      h: number,
      blades: number,
      pos: [number, number, number],
      rotY: number,
    ) => {
      const vg = new THREE.Group();
      vg.position.set(...pos);
      vg.rotation.y = rotY;
      const frame = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.08)),
        alumDarkMat,
      );
      vg.add(frame);
      const back = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(w, h, 0.04)),
        louverPlenumMat,
      );
      back.position.z = -0.01;
      vg.add(back);
      const step = h / (blades + 1);
      for (let i = 1; i <= blades; i++) {
        const blade = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(w - 0.02, 0.024, 0.075)),
          louverMetalMat,
        );
        blade.position.set(0, -h / 2 + i * step, 0.02);
        blade.rotation.x = 0.55;
        vg.add(blade);
      }
      return vg;
    };

    // West wall intake louver grille
    cabGroup.add(addLouverVent(0.92, 0.74, 7, [-1.42, 1.72, 0.44], -Math.PI / 2));

    // Right (East) Enclosed Block Wall + Exhaust Louver Grille & Extractor Fan
    const eastWallLower = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 1.48, 2.15)),
      whiteBlockMat,
    );
    eastWallLower.position.set(1.52, 0.9, 0.54);
    eastWallLower.castShadow = !this.isSoftwareGl;
    eastWallLower.receiveShadow = true;
    cabGroup.add(eastWallLower);

    const eastWallTop = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.34, 2.15)),
      whiteBlockMat,
    );
    eastWallTop.position.set(1.52, 2.37, 0.54);
    cabGroup.add(eastWallTop);

    const eastPillarN = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.62, 0.68)),
      whiteBlockMat,
    );
    eastPillarN.position.set(1.52, 1.92, -0.18);
    cabGroup.add(eastPillarN);

    const eastPillarS = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.18, 0.62, 0.84)),
      whiteBlockMat,
    );
    eastPillarS.position.set(1.52, 1.92, 1.18);
    cabGroup.add(eastPillarS);

    cabGroup.add(addLouverVent(0.68, 0.52, 6, [1.52, 1.92, 0.44], Math.PI / 2));

    // Spinning exhaust extractor rotor inside East louver plenum
    const exhaustRotor = new THREE.Group();
    exhaustRotor.position.set(1.42, 1.92, 0.44);
    const exHub = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 10)),
      alumDarkMat,
    );
    exHub.rotation.z = Math.PI / 2;
    exhaustRotor.add(exHub);
    for (let b = 0; b < 4; b++) {
      const exBlade = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.015, 0.19, 0.055)),
        louverMetalMat,
      );
      exBlade.rotation.x = (b * Math.PI) / 2;
      exhaustRotor.add(exBlade);
    }
    cabGroup.add(exhaustRotor);
    this.techExhaustRotor = exhaustRotor;

    // Front Doorway & Roof Canopy Cutaway Group (hides cleanly after walking inside so equipment is 100% free to orbit!)
    const shellCutaway = new THREE.Group();

    const southLeftWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.92, 2.38, 0.18)),
      whiteBlockMat,
    );
    southLeftWall.position.set(-1.02, 1.35, 1.52);
    southLeftWall.castShadow = !this.isSoftwareGl;
    southLeftWall.receiveShadow = true;
    shellCutaway.add(southLeftWall);

    const southRightWall = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.96, 2.38, 0.18)),
      whiteBlockMat,
    );
    southRightWall.position.set(1.09, 1.35, 1.52);
    southRightWall.castShadow = !this.isSoftwareGl;
    southRightWall.receiveShadow = true;
    shellCutaway.add(southRightWall);

    const southTopLintel = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.22, 0.44, 0.18)),
      whiteBlockMat,
    );
    southTopLintel.position.set(0.03, 2.32, 1.52);
    shellCutaway.add(southTopLintel);

    // Transom louver ventilation grille above the technical door
    shellCutaway.add(addLouverVent(0.92, 0.28, 4, [0.03, 2.31, 1.53], 0));

    // Hinged Marine Charcoal Steel Access Door (stays visible swung open even during interior cutaway!)
    const doorPivot = new THREE.Group();
    doorPivot.position.set(0.61, 0.16, 1.52);

    const doorLeaf = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.18, 1.94, 0.055)),
      alumDarkMat,
    );
    doorLeaf.position.set(-0.59, 0.97, 0);
    doorLeaf.castShadow = !this.isSoftwareGl;
    doorPivot.add(doorLeaf);

    // Lower aluminum ventilation louver panel built into door bottom
    doorPivot.add(addLouverVent(0.74, 0.48, 5, [-0.59, 0.44, 0.02], 0));

    // Upper narrow inspection glass slit so LED telemetry glows through when closed
    const doorWindow = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.24, 0.52, 0.068)),
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#BAE6FD',
          transparent: true,
          opacity: 0.34,
          roughness: 0.08,
          depthWrite: false,
        }),
      ),
    );
    doorWindow.position.set(-0.59, 1.38, 0);
    doorPivot.add(doorWindow);

    // Stainless marine lever handle
    const doorHandle = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.14, 0.035, 0.09)),
      louverMetalMat,
    );
    doorHandle.position.set(-1.05, 0.98, 0.045);
    doorPivot.add(doorHandle);

    cabGroup.add(doorPivot);
    this.techDoorPivot = doorPivot;

    // Protective Insulated Roof Slab + Rooftop Turbine Exhaust Ventilator (part of cutaway shell)
    const canopyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#F3F2EE', roughness: 0.65 }),
    );
    const canopy = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.32, 0.12, 2.38)),
      canopyMat,
    );
    canopy.position.set(0.05, 2.58, 0.52);
    canopy.castShadow = !this.isSoftwareGl;
    shellCutaway.add(canopy);

    const roofVentBase = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.16, 12)),
      louverMetalMat,
    );
    roofVentBase.position.set(0.95, 2.7, 0.52);
    shellCutaway.add(roofVentBase);

    const roofVentCap = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.23, 0.23, 0.14, 14)),
      alumDarkMat,
    );
    roofVentCap.position.set(0.95, 2.82, 0.52);
    shellCutaway.add(roofVentCap);

    cabGroup.add(shellCutaway);
    this.techShellCutawayGroup = shellCutaway;

    // Interior warm ceiling light + clean inspection studio fill light inside technical room
    const techLedStrip = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.5, 0.04, 0.1)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FFF6D6',
          emissive: '#FBBF24',
          emissiveIntensity: 0.4,
          roughness: 0.2,
        }),
      ),
    );
    techLedStrip.position.set(0.05, 2.48, 0.42);
    shellCutaway.add(techLedStrip);
    this.ledBulbs.push(techLedStrip);

    const techInteriorLight = new THREE.PointLight('#FDE68A', 0, 6.8, 1.6);
    techInteriorLight.position.set(0.05, 2.25, 0.55);
    cabGroup.add(techInteriorLight);
    this.ledLights.push(techInteriorLight);

    this.techInspectionLight = new THREE.PointLight('#F8FAFC', 0, 7.2, 1.3);
    this.techInspectionLight.position.set(0.05, 1.85, 1.05);
    cabGroup.add(this.techInspectionLight);

    // 3. White PVC Horizontal Raceway Trunking ("canaleta") + Vertical PV Conduit
    const pvcMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.36 }),
    );
    const raceway = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.26, 0.13, 0.08)),
      pvcMat,
    );
    raceway.position.set(0.04, 1.18, -0.35);
    cabGroup.add(raceway);

    const pvTrunkUp = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.08, 1.25, 0.06)),
      pvcMat,
    );
    pvTrunkUp.position.set(-0.34, 1.85, -0.36);
    cabGroup.add(pvTrunkUp);

    // 4. TOP-LEFT WALL: Swing Energy SPI 5 kW Inverter (x = -0.92)
    const spiBodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#F1F5F9',
        roughness: 0.32,
        metalness: 0.18,
      }),
    );
    const spiBlueCapMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#1976D2',
        roughness: 0.35,
        metalness: 0.22,
      }),
    );
    const spiChassis = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.5, 0.64, 0.22)),
      spiBodyMat,
    );
    spiChassis.position.set(-0.92, 1.72, -0.26);
    spiChassis.castShadow = !this.isSoftwareGl;
    cabGroup.add(spiChassis);

    const spiBottomCap = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.505, 0.12, 0.225)),
      spiBlueCapMat,
    );
    spiBottomCap.position.set(-0.92, 1.44, -0.26);
    cabGroup.add(spiBottomCap);

    const spiFrontPlane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.48, 0.72)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          map: spiFrontTex,
          roughness: 0.25,
          metalness: 0.1,
        }),
      ),
    );
    spiFrontPlane.position.set(-0.92, 1.7, -0.146);
    cabGroup.add(spiFrontPlane);

    const spiLcdGlow = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.15, 0.11)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: '#38BDF8',
          transparent: true,
          opacity: 0.28,
        }),
      ),
    );
    spiLcdGlow.position.set(-0.92, 1.78, -0.143);
    cabGroup.add(spiLcdGlow);

    // 4b. TOP CENTER-LEFT WALL: DC 48 V Protection & MCCB Cabinet (Breakers DC 63A / 125A / MCCB 125A / DPS DC)
    const dcProtGroup = new THREE.Group();
    dcProtGroup.position.set(-0.34, 1.72, -0.27);

    const dcCabinetBox = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.44, 0.58, 0.17)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#475569',
          roughness: 0.38,
          metalness: 0.42,
        }),
      ),
    );
    dcCabinetBox.castShadow = !this.isSoftwareGl;
    dcProtGroup.add(dcCabinetBox);

    const dcCabInterior = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.39, 0.52)),
      this.trackMat(
        new THREE.MeshStandardMaterial({ map: dcProtTex, roughness: 0.35 }),
      ),
    );
    dcCabInterior.position.set(0, 0, 0.088);
    dcProtGroup.add(dcCabInterior);

    // Physical 3D DC Breakers + Red DPS DC + Molded-Case MCCB 125A + Copper Busbars
    const breakerBlackMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.32 }),
    );
    const breakerWhiteMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.35 }),
    );
    const breakerRedMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.3 }),
    );
    const copperMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#D97706',
        metalness: 0.88,
        roughness: 0.22,
      }),
    );

    // Top DIN row inside DC box: 63A PV IN (Red DC), 125A MPPT OUT (Purple DC), SPD DC II 150V (Orange + Green OK)
    const dcPurpleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#A855F7', roughness: 0.3 }),
    );
    const spdCabinetOrangeMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#EA580C', roughness: 0.28 }),
    );
    const spdCabinetGreenOkMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#22C55E',
        emissive: '#22C55E',
        emissiveIntensity: 0.9,
      }),
    );
    [-0.11, 0, 0.11].forEach((dx, idx) => {
      const mod = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.078, 0.105, 0.036)),
        idx === 2 ? spdCabinetOrangeMat : breakerWhiteMat,
      );
      mod.position.set(dx, 0.08, 0.102);
      dcProtGroup.add(mod);

      if (idx === 2) {
        const okWin = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.03, 0.015, 0.012)),
          spdCabinetGreenOkMat,
        );
        okWin.position.set(dx, 0.112, 0.122);
        dcProtGroup.add(okWin);
      } else {
        const handle = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.044, 0.022, 0.025)),
          idx === 0 ? breakerRedMat : dcPurpleMat,
        );
        handle.position.set(dx, 0.08, 0.124);
        handle.rotation.x = -0.35;
        dcProtGroup.add(handle);
      }
    });

    // Lower left: MCCB 125A-150A Battery Molded-Case Breaker + red handle
    const mccbBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.145, 0.14, 0.04)),
      breakerBlackMat,
    );
    mccbBody.position.set(-0.08, -0.08, 0.105);
    dcProtGroup.add(mccbBody);
    const mccbHandle = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.055, 0.03, 0.032)),
      breakerRedMat,
    );
    mccbHandle.position.set(-0.08, -0.075, 0.132);
    mccbHandle.rotation.x = -0.4;
    dcProtGroup.add(mccbHandle);

    // Lower right: +48V Red & -0V Black Copper Busbars
    const busPos = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.028, 0.11, 0.018)),
      breakerRedMat,
    );
    busPos.position.set(0.07, -0.08, 0.1);
    dcProtGroup.add(busPos);
    const busNeg = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.028, 0.11, 0.018)),
      breakerBlackMat,
    );
    busNeg.position.set(0.13, -0.08, 0.1);
    dcProtGroup.add(busNeg);

    const dcSmokedDoor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.41, 0.55, 0.015)),
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#CBD5E1',
          transparent: true,
          opacity: 0.22,
          roughness: 0.12,
          depthWrite: false,
        }),
      ),
    );
    dcSmokedDoor.position.set(0, 0, 0.148);
    dcSmokedDoor.renderOrder = 4;
    dcProtGroup.add(dcSmokedDoor);

    cabGroup.add(dcProtGroup);

    // 5. TOP CENTER-RIGHT WALL: Swing Energy MPPT 100 A Controller (x = +0.20)
    const mpptGrayMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#CBD5E1',
        roughness: 0.38,
        metalness: 0.32,
      }),
    );
    const mpptBody = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.38, 0.5, 0.18)),
      mpptGrayMat,
    );
    mpptBody.position.set(0.2, 1.72, -0.28);
    mpptBody.castShadow = !this.isSoftwareGl;
    cabGroup.add(mpptBody);

    const mpptHeatsink = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.42, 0.42, 0.08)),
      alumDarkMat,
    );
    mpptHeatsink.position.set(0.2, 1.72, -0.33);
    cabGroup.add(mpptHeatsink);

    const mpptFront = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.37, 0.49)),
      this.trackMat(
        new THREE.MeshStandardMaterial({ map: mpptFrontTex, roughness: 0.28 }),
      ),
    );
    mpptFront.position.set(0.2, 1.72, -0.186);
    cabGroup.add(mpptFront);

    // 6. TOP-RIGHT WALL: Smoked-Transparent-Door 3-Phase AC Breaker Board (x = +0.86)
    const boardGroup = new THREE.Group();
    boardGroup.position.set(0.86, 1.72, -0.27);

    const boardBox = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.68, 0.78, 0.18)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: '#64748B',
          roughness: 0.4,
          metalness: 0.35,
        }),
      ),
    );
    boardBox.castShadow = !this.isSoftwareGl;
    boardGroup.add(boardBox);

    const boardInterior = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.6, 0.7)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          map: breakerInteriorTex,
          roughness: 0.35,
        }),
      ),
    );
    boardInterior.position.set(0, 0, 0.092);
    boardGroup.add(boardInterior);

    // Top DIN Rail 3D Devices: MAIN 50A, GFCI 30mA (with yellow TEST button), SPD AC Tipo II 120V (Orange + Green OK)
    const gfciTealMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#0D7A7E', roughness: 0.32 }),
    );
    [-0.16, 0, 0.16].forEach((mx, idx) => {
      const topBody = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.11, 0.125, 0.038)),
        idx === 2 ? spdCabinetOrangeMat : breakerWhiteMat,
      );
      topBody.position.set(mx, 0.135, 0.106);
      boardGroup.add(topBody);

      if (idx === 2) {
        const acSpdOk = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.038, 0.018, 0.012)),
          spdCabinetGreenOkMat,
        );
        acSpdOk.position.set(mx, 0.172, 0.128);
        boardGroup.add(acSpdOk);
      } else {
        const topToggle = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.056, 0.022, 0.028)),
          idx === 0 ? breakerBlackMat : gfciTealMat,
        );
        topToggle.position.set(mx, 0.145, 0.128);
        topToggle.rotation.x = -0.4;
        boardGroup.add(topToggle);
      }
    });

    // Lower DIN Rail: 4 Real 3D Circuit Breaker Bodies + Pivoting ON/OFF Toggle Handles + Status LEDs
    const circuitIds: CircuitId[] = ['C1', 'C2', 'C3', 'C4'];
    const circuitColors: Record<CircuitId, string> = {
      C1: '#06B6D4', // AC Fase 2 · Neveras
      C2: '#2563EB', // AC Fase 3 · Bomba 1/2 HP
      C3: '#F59E0B', // AC Fase 1 · Luminarias LED
      C4: '#D97706', // AC Fase 1 · Tomas, Vent., Comms, USB
    };
    circuitIds.forEach((cid, idx) => {
      const bx = -0.205 + idx * 0.136;

      // Molded breaker case
      const brkCase = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.096, 0.145, 0.036)),
        breakerWhiteMat,
      );
      brkCase.position.set(bx, -0.095, 0.105);
      boardGroup.add(brkCase);

      // Pivoting physical toggle lever (UP = ON, DOWN = OFF)
      const togglePivot = new THREE.Group();
      togglePivot.position.set(bx, -0.095, 0.122);
      const lever = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.058, 0.022, 0.034)),
        this.trackMat(
          new THREE.MeshStandardMaterial({
            color: circuitColors[cid],
            roughness: 0.28,
          }),
        ),
      );
      lever.position.set(0, 0, 0.015);
      togglePivot.add(lever);
      togglePivot.rotation.x = this.simState.activeCircuits[cid] ? -0.45 : 0.45;
      boardGroup.add(togglePivot);
      this.breakerToggles[cid] = togglePivot;

      // Emissive ON/OFF pilot LED
      const ledMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: circuitColors[cid],
          emissive: circuitColors[cid],
          emissiveIntensity: 0.95,
          roughness: 0.2,
        }),
      );
      const led = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.056, 0.024, 0.018)),
        ledMat,
      );
      led.position.set(bx, -0.18, 0.11);
      boardGroup.add(led);
      this.breakerLeds[cid] = led;
    });

    // Bottom Copper Grounding Bar + Neutral Bar inside AC Breaker Box
    const panelPeBar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.21, 0.026, 0.022)),
      copperMat,
    );
    panelPeBar.position.set(-0.13, -0.27, 0.105);
    boardGroup.add(panelPeBar);

    const smokedDoor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.64, 0.74, 0.018)),
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#CBD5E1',
          transparent: true,
          opacity: 0.22,
          roughness: 0.12,
          depthWrite: false,
        }),
      ),
    );
    smokedDoor.position.set(0, 0, 0.155);
    smokedDoor.renderOrder = 4;
    boardGroup.add(smokedDoor);

    // Vertical white PVC conduits entering/exiting breaker board
    const conduitGeoBot = this.trackGeo(
      new THREE.CylinderGeometry(0.022, 0.022, 0.38, 10),
    );
    const conduitGeoTop = this.trackGeo(
      new THREE.CylinderGeometry(0.022, 0.022, 0.45, 10),
    );
    for (const cxOff of [-0.18, 0, 0.18]) {
      const cBot = new THREE.Mesh(conduitGeoBot, pvcMat);
      cBot.position.set(cxOff, -0.42, -0.02);
      boardGroup.add(cBot);
    }
    for (const cxOff of [-0.1, 0.14]) {
      const cTop = new THREE.Mesh(conduitGeoTop, pvcMat);
      cTop.position.set(cxOff, 0.56, -0.02);
      boardGroup.add(cTop);
    }

    cabGroup.add(boardGroup);

    // 7. Matte-Black Steel 2-Tier Open Battery Rack + 2 × Modular 48V 200Ah LiFePO4 Batteries (1S2P = 19,20 kWh · 36 h respaldo)
    const rackSteelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#181B20',
        roughness: 0.38,
        metalness: 0.72,
      }),
    );
    const rackW = 1.56;
    const rackH = 0.88;
    const rackD = 0.56;
    const rackCenterZ = -0.06;

    // 4 Corner Steel Posts
    const legGeo = this.trackGeo(new THREE.BoxGeometry(0.05, rackH, 0.05));
    for (const lx of [-rackW / 2 + 0.03, rackW / 2 - 0.03]) {
      for (const lz of [-rackD / 2 + 0.03, rackD / 2 - 0.03]) {
        const leg = new THREE.Mesh(legGeo, rackSteelMat);
        leg.position.set(lx, 0.16 + rackH / 2, rackCenterZ + lz);
        leg.castShadow = !this.isSoftwareGl;
        cabGroup.add(leg);
      }
    }
    // Lower, Mid-Tier & Top Steel Shelf Rails (supporting 2 stacked 48 V / 200 Ah LiFePO4 units)
    for (const ry of [0.22, 0.62, 1.02]) {
      for (const rz of [-rackD / 2 + 0.03, rackD / 2 - 0.03]) {
        const bar = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(rackW, 0.04, 0.04)),
          rackSteelMat,
        );
        bar.position.set(0.0, ry, rackCenterZ + rz);
        cabGroup.add(bar);
      }
      for (const rx of [-rackW / 2 + 0.03, rackW / 2 - 0.03]) {
        const sbar = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(0.04, 0.04, rackD)),
          rackSteelMat,
        );
        sbar.position.set(rx, ry, rackCenterZ);
        cabGroup.add(sbar);
      }
    }

    // 2 × Modular 48V 200Ah LiFePO4 Rack Units stacked in parallel (1S2P = 48 V / 400 Ah = 19,20 kWh)
    const batBodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#1B1F24',
        roughness: 0.42,
        metalness: 0.25,
      }),
    );
    const batSilverLidMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#D1D5DB',
        roughness: 0.26,
        metalness: 0.65,
      }),
    );
    const batLabelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: batLabelTex,
        roughness: 0.35,
      }),
    );
    const redTerminalMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.3 }),
    );
    const blackTerminalMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.35 }),
    );
    const batStatusLedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#22C55E',
        emissive: '#22C55E',
        emissiveIntensity: 0.95,
      }),
    );

    const tierYPositions = [0.41, 0.81];
    for (const tierY of tierYPositions) {
      const bat = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.18, 0.33, 0.46)),
        batBodyMat,
      );
      bat.position.set(0, tierY, rackCenterZ);
      bat.castShadow = !this.isSoftwareGl;
      cabGroup.add(bat);

      const lid = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(1.2, 0.04, 0.47)),
        batSilverLidMat,
      );
      lid.position.set(0, tierY + 0.18, rackCenterZ);
      cabGroup.add(lid);

      const label = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.84, 0.27)),
        batLabelMat,
      );
      label.position.set(0, tierY, rackCenterZ + 0.233);
      cabGroup.add(label);

      // BMS Green OK indicator LED on right face of each rack unit
      const bmsLed = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.036, 0.018, 0.012)),
        batStatusLedMat,
      );
      bmsLed.position.set(0.49, tierY + 0.08, rackCenterZ + 0.234);
      cabGroup.add(bmsLed);

      // Positive & Negative terminals per rack module
      const termPos = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.045, 8)),
        redTerminalMat,
      );
      termPos.position.set(-0.46, tierY + 0.04, rackCenterZ + 0.24);
      termPos.rotation.x = Math.PI / 2;
      cabGroup.add(termPos);

      const termNeg = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.045, 8)),
        blackTerminalMat,
      );
      termNeg.position.set(0.46, tierY - 0.06, rackCenterZ + 0.24);
      termNeg.rotation.x = Math.PI / 2;
      cabGroup.add(termNeg);
    }

    // Parallel 1S2P Vertical Interconnect Busbars (+48V Red left, -48V Black right) linking Unit 1 & Unit 2
    const parBusPos = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 8)),
      redTerminalMat,
    );
    parBusPos.position.set(-0.46, 0.65, rackCenterZ + 0.255);
    cabGroup.add(parBusPos);

    const parBusNeg = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 8)),
      blackTerminalMat,
    );
    parBusNeg.position.set(0.46, 0.55, rackCenterZ + 0.255);
    cabGroup.add(parBusNeg);

    // Red & Black DC main feeder cables rising from 2-tier battery rack -> DC Protection MCCB -> Raceway
    for (const [dx, mat] of [
      [-0.78, redTerminalMat],
      [-0.64, blackTerminalMat],
      [-0.4, redTerminalMat],
      [-0.28, blackTerminalMat],
      [0.14, redTerminalMat],
      [0.26, blackTerminalMat],
    ] as Array<[number, THREE.MeshStandardMaterial]>) {
      const dropCable = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.42, 6)),
        mat,
      );
      dropCable.position.set(dx, 1.12, -0.32);
      cabGroup.add(dropCable);
    }

    // Live Battery SoC Vertical Bar beside 2-Tier Rack
    this.batterySocMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#10B981',
        emissive: '#10B981',
        emissiveIntensity: 0.7,
        roughness: 0.2,
      }),
    );
    this.batterySocBar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.055, 0.84, 0.055)),
      this.batterySocMat,
    );
    this.batterySocBar.position.set(1.16, 0.62, rackCenterZ + 0.2);
    cabGroup.add(this.batterySocBar);

    // 8. COVENIN 200 Internal Copper Equipotential Ground Busbar + Green PE Conductors + External Copperweld Pit
    const peGreenMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#16A34A',
        roughness: 0.34,
        metalness: 0.15,
      }),
    );
    const groundBusBack = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.92, 0.11, 0.025)),
      alumDarkMat,
    );
    groundBusBack.position.set(-0.04, 0.98, -0.375);
    cabGroup.add(groundBusBack);

    const copperGroundBar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.84, 0.045, 0.03)),
      copperMat,
    );
    copperGroundBar.position.set(-0.04, 0.98, -0.352);
    cabGroup.add(copperGroundBar);

    // Brass grounding lugs along busbar
    for (let bx = -0.38; bx <= 0.31; bx += 0.115) {
      const lug = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.024, 6)),
        copperMat,
      );
      lug.rotation.x = Math.PI / 2;
      lug.position.set(bx, 0.98, -0.335);
      cabGroup.add(lug);
    }

    // Green PE AWG 6 Equipotential Grounding Conductors bonding SPI, DC Box, MPPT, AC Panel & Battery Rack
    const addPeBond = (pts: [number, number, number][]) => {
      const curve = new THREE.CatmullRomCurve3(
        pts.map((p) => new THREE.Vector3(...p)),
      );
      const mesh = new THREE.Mesh(
        this.trackGeo(new THREE.TubeGeometry(curve, 16, 0.011, 6, false)),
        peGreenMat,
      );
      cabGroup.add(mesh);
    };

    // SPI 5kW -> Busbar
    addPeBond([
      [-0.92, 1.4, -0.33],
      [-0.92, 1.01, -0.34],
      [-0.4, 0.98, -0.34],
    ]);
    // DC Protections Cabinet -> Busbar
    addPeBond([
      [-0.34, 1.43, -0.33],
      [-0.34, 1.0, -0.34],
    ]);
    // MPPT 100A -> Busbar
    addPeBond([
      [0.2, 1.47, -0.33],
      [0.2, 1.0, -0.34],
    ]);
    // AC Breaker Panel -> Busbar
    addPeBond([
      [0.73, 1.45, -0.33],
      [0.73, 0.98, -0.34],
      [0.34, 0.98, -0.34],
    ]);
    // Battery Rack Steel Frame -> Busbar
    addPeBond([
      [-1.0, 0.8, -0.25],
      [-0.65, 0.94, -0.33],
      [-0.42, 0.98, -0.34],
    ]);
    // Main AWG 6 PE Conductor out through west masonry wall -> External Copperweld Pit
    addPeBond([
      [-0.42, 0.98, -0.35],
      [-1.28, 0.98, -0.35],
      [-1.3, 0.38, 0.95],
      [-1.78, 0.22, 1.08],
      [-1.78, 0.18, 1.24],
    ]);

    // External COVENIN 200 Copperweld Inspection Pit outside West Wall (clearly visible!)
    const pitConcreteMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.78 }),
    );
    const pitGravelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.9 }),
    );
    const pitRim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.44, 0.12, 0.44)),
      pitConcreteMat,
    );
    pitRim.position.set(-1.78, 0.06, 1.24);
    cabGroup.add(pitRim);

    const pitWell = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.3, 0.13, 0.3)),
      pitGravelMat,
    );
    pitWell.position.set(-1.78, 0.065, 1.24);
    cabGroup.add(pitWell);

    const copperRod = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 10)),
      copperMat,
    );
    copperRod.position.set(-1.78, 0.15, 1.24);
    cabGroup.add(copperRod);

    const rodClamp = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.06, 0.045, 0.06)),
      copperMat,
    );
    rodClamp.position.set(-1.78, 0.21, 1.24);
    cabGroup.add(rodClamp);

    // High-visibility COVENIN 200 Grounding Plaque on West Wall directly above the pit
    const groundSign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.56, 0.28)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          map: groundSignTex,
          roughness: 0.32,
        }),
      ),
    );
    groundSign.position.set(-1.52, 0.64, 1.24);
    groundSign.rotation.y = -Math.PI / 2;
    cabGroup.add(groundSign);

    this.scene.add(cabGroup);
  }

  private buildEnergyFlowSystem() {
    this.scene.add(this.flowGroup);

    const hx = 6.2;
    const hz = -2.2;
    const cx = 9.2;
    const cz = 3.6;
    const yHouse = groundHeightAt(hx, hz);
    const yCab = groundHeightAt(cx, cz);
    const yDock = groundHeightAt(-0.15, 1.35);

    // Physical exterior inspection junction pedestals along the visible outdoor conduit run
    const boxConcreteMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.78 }),
    );
    const boxLidMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#334155',
        metalness: 0.45,
        roughness: 0.45,
      }),
    );
    for (const [tx, tz] of [
      [8.92, 1.45],
      [6.75, 1.65],
      [3.45, 2.55],
    ] as Array<[number, number]>) {
      const ty = groundHeightAt(tx, tz);
      const boxBase = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.42, 0.14, 0.42)),
        boxConcreteMat,
      );
      boxBase.position.set(tx, ty + 0.06, tz);
      boxBase.receiveShadow = true;
      this.scene.add(boxBase);

      const boxLid = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.32, 0.04, 0.32)),
        boxLidMat,
      );
      boxLid.position.set(tx, ty + 0.14, tz);
      this.scene.add(boxLid);
    }

    // Helper to create organized exterior 3D conduits without arrows (clean glowing tubes + harmonic pulses)
    const addFlowCurve = (
      points: [number, number, number][],
      category: 'pv' | 'bat' | 'acMain' | 'pe' | 'C1' | 'C2' | 'C3' | 'C4',
      count: number,
      tubeColor: string,
      radius = 0.032,
    ) => {
      const curve = new THREE.CatmullRomCurve3(
        points.map((p) => new THREE.Vector3(...p)),
        false,
        'catmullrom',
        0.18,
      );
      const tubeGeo = this.trackGeo(
        new THREE.TubeGeometry(curve, 64, radius, 10, false),
      );
      const tubeMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: tubeColor,
          emissive: tubeColor,
          emissiveIntensity: 0.42,
          roughness: 0.24,
          metalness: 0.14,
          transparent: true,
          opacity: 0.9,
        }),
      );
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      this.flowGroup.add(tube);

      this.flowPaths.push({
        curve,
        category,
        count,
        phaseOffset: this.flowPaths.length * 0.17,
        tubeMat,
      });
      this.totalFlowOrbs += count;
    };

    const gY = (x: number, z: number, lift = 0.24) => groundHeightAt(x, z) + lift;

    // 1. TIER DC SOLAR FV (Rojo Coral #EF4444):
    // Paneles 2S2P -> alero SE -> Combinadora IP65 -> canaleta recta exterior x=8.92 -> pared Oeste Sala Técnica -> Breaker DC 63A -> MPPT 100A
    addFlowCurve(
      [
        [hx + 1.45, yHouse + 3.24, hz + 0.05],
        [hx + 2.88, yHouse + 3.04, hz + 1.85],
        [hx + 3.04, yHouse + 2.38, hz + 2.62],
        [hx + 3.04, yHouse + 1.54, hz + 2.64],
        [8.92, gY(8.92, 0.85, 0.28), 0.85],
        [8.92, gY(8.92, 1.45, 0.28), 1.45],
        [8.92, gY(8.92, 2.35, 0.28), 2.35],
        [cx - 1.58, gY(cx - 1.58, cz - 0.28, 0.30), cz - 0.28],
        [cx - 1.58, yCab + 1.76, cz - 0.28],
        [cx - 0.34, yCab + 1.74, cz - 0.28],
        [cx + 0.2, yCab + 1.72, cz - 0.28],
      ],
      'pv',
      10,
      '#EF4444',
      0.034,
    );

    // 1b. PUESTA A TIERRA PE CONTINUA (Verde Tierra #16A34A):
    // Marco paneles -> bajante exterior separada (+0.28m) -> enlace suelo -> Pozo Copperweld -> Barra PE Sala Técnica
    addFlowCurve(
      [
        [hx + 2.62, yHouse + 3.08, hz + 1.28],
        [hx + 3.34, yHouse + 2.48, hz + 2.45],
        [hx + 3.34, gY(hx + 3.34, 0.65, 0.14), 0.65],
        [8.1, gY(8.1, 1.85, 0.14), 1.85],
        [7.42, gY(7.42, 3.6, 0.14), 3.6],
        [cx - 1.78, yCab + 0.22, cz + 1.24],
        [cx - 1.58, yCab + 0.98, cz - 0.35],
        [cx - 0.42, yCab + 0.98, cz - 0.35],
      ],
      'pe',
      8,
      '#16A34A',
      0.028,
    );

    // 2. BUS INTERIOR DC 48 V (Púrpura #A855F7): MPPT -> LiFePO4 48V -> MCCB 125A -> Inversor SPI 5kW
    addFlowCurve(
      [
        [cx + 0.2, yCab + 1.72, cz - 0.28],
        [cx + 0.02, yCab + 0.82, cz - 0.08],
        [cx - 0.34, yCab + 1.56, cz - 0.27],
        [cx - 0.92, yCab + 1.64, cz - 0.26],
      ],
      'bat',
      7,
      '#A855F7',
      0.034,
    );

    // 2b. AC TRONCAL 120 V (Cian Claro #38BDF8): barra horizontal limpia Inversor SPI 5kW -> Tablero AC 120V
    addFlowCurve(
      [
        [cx - 0.92, yCab + 1.36, cz - 0.22],
        [cx - 0.1, yCab + 1.36, cz - 0.22],
        [cx + 0.86, yCab + 1.66, cz - 0.24],
      ],
      'acMain',
      6,
      '#38BDF8',
      0.032,
    );

    // 3. AC CIRCUITO 2 · C1 NEVERAS (Turquesa #06B6D4):
    // Sale del Breaker C1 (20A C) -> corredor exterior Este visible -> caja paso IP65 -> Protector C1 y Nevera Cuarto 1
    addFlowCurve(
      [
        [cx + 0.64, yCab + 1.54, cz - 0.22],
        [cx + 1.62, yCab + 1.54, cz - 0.45],
        [11.45, gY(11.45, 1.5, 0.32), 1.5],
        [11.45, gY(11.45, -1.8, 0.32), -1.8],
        [11.45, yHouse + 1.4, -4.15],
        [9.42, yHouse + 1.4, -4.15],
        [8.95, yHouse + 1.28, -4.15],
      ],
      'C1',
      10,
      '#06B6D4',
      0.034,
    );

    // 4. AC CIRCUITO 3 · C2 BOMBA 1/2 HP (Azul Eléctrico #2563EB):
    // Sale del Breaker C2 (20A C) -> zanja exterior Oeste limpia -> Guardamotor C2 -> Bornes Bomba 1/2 HP
    addFlowCurve(
      [
        [cx + 0.78, yCab + 1.42, cz - 0.22],
        [cx + 0.78, yCab + 1.12, cz - 0.68],
        [7.1, gY(7.1, 2.75, 0.26), 2.75],
        [3.45, gY(3.45, 2.55, 0.26), 2.55],
        [2.15, gY(2.15, -0.5, 0.26), -0.5],
        [2.55, gY(2.55, -4.85, 0.26), -4.85],
        [4.43, yHouse + 0.94, -4.73],
        [4.81, yHouse + 0.6, -5.15],
      ],
      'C2',
      10,
      '#2563EB',
      0.034,
    );

    // 5. AC CIRCUITO 1 · C3 LUMINARIAS LED EXTERIOR + MUELLE (Ámbar #F59E0B):
    // Sale del Breaker C3 (15A) -> viga alta de fachada -> 3 balizas LED del Muelle en L
    addFlowCurve(
      [
        [cx + 0.92, yCab + 1.88, cz - 0.22],
        [cx + 0.92, yCab + 2.28, cz - 0.22],
        [7.2, yHouse + 2.55, 1.35],
        [3.05, yHouse + 2.52, -0.2],
        [0.6, 1.35, 1.95],
        [-4.8, 1.35, 1.95],
        [-14.2, 1.35, 0.25],
      ],
      'C3',
      10,
      '#F59E0B',
      0.032,
    );

    // 5b. AC CIRCUITO 1 · C3 RAMAL INTERIOR LEDs CASA UDO (Ámbar #F59E0B):
    // Deriva visible sobre los 3 cuartos (Comms -> Dorms -> Frío)
    addFlowCurve(
      [
        [7.2, yHouse + 2.55, 1.35],
        [6.55, yHouse + 2.42, -1.05],
        [8.5, yHouse + 2.42, -1.2],
        [8.3, yHouse + 2.42, -3.7],
      ],
      'C3',
      6,
      '#F59E0B',
      0.026,
    );

    // 6. AC CIRCUITO 1 · C4 TOMAS, COMMS/VHF Y VENTILADORES (Naranja #D97706):
    // Sala Técnica -> pedestal [6.75, 1.65] -> Caja GFCI Cuarto 3 (Escritorio/VHF) -> Ventilador Cuarto 2 Dorms
    addFlowCurve(
      [
        [cx + 1.04, yCab + 1.22, cz - 0.22],
        [cx - 1.64, yCab + 1.06, cz + 0.35],
        [6.75, gY(6.75, 1.65, 0.28), 1.65],
        [6.6, yHouse + 1.35, 0.12],
        [6.55, yHouse + 1.15, -0.28],
        [7.98, yHouse + 1.18, -1.15],
      ],
      'C4',
      8,
      '#D97706',
      0.032,
    );

    // 7. AC CIRCUITO 1 · C4 RAMAL MUELLE USB 10P (Naranja #D97706): deriva limpio desde el pedestal [6.75, 1.65] -> Muelle USB
    addFlowCurve(
      [
        [6.75, gY(6.75, 1.65, 0.28), 1.65],
        [4.2, gY(4.2, 1.75, 0.28), 1.75],
        [1.2, yDock + 0.38, 1.35],
        [-0.5, yDock + 1.18, 1.0],
      ],
      'C4',
      7,
      '#D97706',
      0.032,
    );

    // Smooth Luminous Current Pulses (no arrows) gliding cleanly along all organized tubes
    const orbGeo = this.trackGeo(new THREE.SphereGeometry(0.058, 12, 10));
    const orbMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: '#FFFFFF' }),
    );
    this.flowOrbs = new THREE.InstancedMesh(orbGeo, orbMat, this.totalFlowOrbs);
    this.flowOrbs.frustumCulled = false;
    this.flowGroup.add(this.flowOrbs);

    this.buildSolarRaySystem();
  }

  private buildSolarRaySystem() {
    // 1. Visible 3D Tropical Sun Emitter positioned over the NW bay sky illuminating the 2S2P roof panels
    const sunPos = new THREE.Vector3(2.2, 8.8, -0.8);
    this.solarSunGroup.position.copy(sunPos);

    const sunCore = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.66, 24, 18)),
      this.trackMat(new THREE.MeshBasicMaterial({ color: '#FFF7CC' })),
    );
    this.solarSunGroup.add(sunCore);

    this.solarCoronaMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#FBBF24',
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
      }),
    );
    const sunCorona = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.96, 20, 14)),
      this.solarCoronaMat,
    );
    this.solarSunGroup.add(sunCorona);

    const flareMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#F59E0B',
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
    );
    this.solarFlareRing1 = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(1.22, 0.036, 10, 44)),
      flareMat,
    );
    this.solarFlareRing1.rotation.x = 0.55;
    this.solarSunGroup.add(this.solarFlareRing1);

    this.solarFlareRing2 = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(1.42, 0.024, 10, 44)),
      flareMat,
    );
    this.solarFlareRing2.rotation.y = 0.85;
    this.solarFlareRing2.rotation.x = -0.35;
    this.solarSunGroup.add(this.solarFlareRing2);

    this.flowGroup.add(this.solarSunGroup);

    // 2. Clean, Well-Spaced Solar Photon Rays descending from the Sun onto the 2S2P array
    const hx = 6.2;
    const hz = -2.2;
    const yHouse = groundHeightAt(hx, hz);
    const panelTargets: Array<[number, number, number]> = [
      [hx + 0.86, yHouse + 3.08, hz - 0.25], // West zone
      [hx + 1.48, yHouse + 3.20, hz + 0.05], // Center array
      [hx + 2.08, yHouse + 3.30, hz + 0.25], // East zone
    ];

    this.totalSolarPhotons = 0;
    panelTargets.forEach((targetPt, idx) => {
      const startPt = new THREE.Vector3(
        sunPos.x + (idx - 1) * 0.28,
        sunPos.y - 0.52,
        sunPos.z + (idx - 1) * 0.22,
      );
      const endPt = new THREE.Vector3(...targetPt);
      const midPt = startPt.clone().lerp(endPt, 0.48);
      midPt.y += 0.24;
      const curve = new THREE.CatmullRomCurve3([startPt, midPt, endPt]);

      const tubeMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: '#FDE047',
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      const rayTube = new THREE.Mesh(
        this.trackGeo(new THREE.TubeGeometry(curve, 24, 0.015, 8, false)),
        tubeMat,
      );
      rayTube.visible = false;
      this.flowGroup.add(rayTube);

      const photonCount = 3;
      this.solarRayPaths.push({
        curve,
        tube: rayTube,
        tubeMat,
        phaseOffset: idx * 0.27,
        count: photonCount,
      });
      this.totalSolarPhotons += photonCount;
    });

    const photonGeo = this.trackGeo(new THREE.OctahedronGeometry(0.072, 1));
    const photonMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: '#FFFFFF' }),
    );
    this.solarPhotonOrbs = new THREE.InstancedMesh(
      photonGeo,
      photonMat,
      this.totalSolarPhotons,
    );
    this.solarPhotonOrbs.frustumCulled = false;
    this.flowGroup.add(this.solarPhotonOrbs);

    // 3. Leading glowing wavefront marker orb for the active stage during Play animation
    this.flowHeadOrbMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#FFFBEB',
        transparent: true,
        opacity: 0.95,
      }),
    );
    this.flowHeadOrbMesh = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.115, 16, 12)),
      this.flowHeadOrbMat,
    );
    this.flowHeadOrbMesh.visible = false;
    this.flowGroup.add(this.flowHeadOrbMesh);
  }

  private buildMaquettePlinth() {
    // Clean architectural scale-model framing plinth (Altura Coastal Residences aesthetic)
    const plinthMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#E8E6DF',
        roughness: 0.72,
        metalness: 0.04,
      }),
    );
    const trimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0D7A7E',
        roughness: 0.45,
        metalness: 0.2,
      }),
    );

    // Outer frame borders around the coastal slice
    const northEdge = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(64.8, 3.4, 0.6)),
      plinthMat,
    );
    northEdge.position.set(2, -1.7, -28.2);
    this.maquettePlinthGroup.add(northEdge);

    const southEdge = northEdge.clone();
    southEdge.position.set(2, -1.7, 28.2);
    this.maquettePlinthGroup.add(southEdge);

    const westEdge = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.6, 3.4, 57)),
      plinthMat,
    );
    westEdge.position.set(-30.3, -1.7, 0);
    this.maquettePlinthGroup.add(westEdge);

    const eastEdge = westEdge.clone();
    eastEdge.position.set(34.3, -1.7, 0);
    this.maquettePlinthGroup.add(eastEdge);

    // Architectural grid overlay slightly elevated on terrace
    const grid = new THREE.GridHelper(32, 32, '#0D7A7E', '#CBD5E1');
    grid.position.set(3, 0.56, 2);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.22;
    this.maquettePlinthGroup.add(grid);

    // Scale bar accent on south rim
    const scaleBar = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(10, 0.14, 0.2)),
      trimMat,
    );
    scaleBar.position.set(2, 0.08, 28.2);
    this.maquettePlinthGroup.add(scaleBar);

    this.maquettePlinthGroup.visible = false;
    this.scene.add(this.maquettePlinthGroup);
  }

  private buildHotspotProxies() {
    const proxyMat = this.trackMat(
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    const yHouse = groundHeightAt(6.2, -2.2);
    const yCab = groundHeightAt(9.2, 3.6);

    const hotspots: Array<{
      id: string;
      size: [number, number, number];
      pos: [number, number, number];
    }> = [
      {
        id: 'pergola',
        size: [4.8, 1.4, 6.2],
        pos: [7.65, yHouse + 3.2, -2.15],
      },
      {
        id: 'cabinet',
        size: [2.75, 2.35, 1.9],
        pos: [9.22, yCab + 1.25, 3.85],
      },
      {
        id: 'protection',
        size: [1.35, 1.65, 0.75],
        pos: [9.26, yCab + 1.48, 3.32],
      },
      {
        id: 'breakerPanel',
        size: [0.95, 1.4, 0.75],
        pos: [10.06, yCab + 1.72, 3.33],
      },
      {
        id: 'roomCold',
        size: [3.6, 2.4, 2.0],
        pos: [8.0, yHouse + 1.35, -3.75],
      },
      {
        id: 'roomDorms',
        size: [2.2, 2.4, 2.9],
        pos: [8.5, yHouse + 1.35, -1.2],
      },
      {
        id: 'roomComms',
        size: [1.9, 2.4, 2.9],
        pos: [6.5, yHouse + 1.35, -1.2],
      },
      {
        id: 'dock',
        size: [15.8, 2.4, 4.8],
        pos: [-8.2, 0.9, 0.8],
      },
    ];

    for (const hs of hotspots) {
      const proxy = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(...hs.size)),
        proxyMat,
      );
      proxy.position.set(...hs.pos);
      proxy.layers.set(1);
      proxy.userData.hotspotId = hs.id;
      this.scene.add(proxy);
      this.clickableProxies.push(proxy);
    }

    this.raycaster.layers.set(1);

    // Subtle luminous selection bracket, relief plinth pad & beacon ring for active hotspot inspection
    const unitBox = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const edges = this.trackGeo(new THREE.EdgesGeometry(unitBox));
    const wireMat = this.trackMat(
      new THREE.LineBasicMaterial({
        color: '#38BDF8',
        transparent: true,
        opacity: 0.92,
      }),
    );
    this.selectionWireMesh = new THREE.LineSegments(edges, wireMat);
    this.selectionBeaconGroup.add(this.selectionWireMesh);

    const padGeo = this.trackGeo(new THREE.BoxGeometry(1, 0.08, 1));
    const padMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      }),
    );
    this.selectionPadMesh = new THREE.Mesh(padGeo, padMat);
    this.selectionBeaconGroup.add(this.selectionPadMesh);

    const ringGeo = this.trackGeo(new THREE.RingGeometry(0.84, 1.0, 48));
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#EED9B7',
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.selectionRingMesh = new THREE.Mesh(ringGeo, ringMat);
    this.selectionBeaconGroup.add(this.selectionRingMesh);
    this.selectionBeaconGroup.visible = false;
    this.scene.add(this.selectionBeaconGroup);

    // Pre-selection hover halo ring so pointer hover feels immediately tactile
    const hoverRingGeo = this.trackGeo(new THREE.RingGeometry(0.86, 1.0, 40));
    hoverRingGeo.rotateX(-Math.PI / 2);
    const hoverRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#7DD3FC',
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.hoverRingMesh = new THREE.Mesh(hoverRingGeo, hoverRingMat);
    this.hoverRingMesh.visible = false;
    this.scene.add(this.hoverRingMesh);
  }

  private buildHologramPlaques() {
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    const yHouse = groundHeightAt(6.2, -2.2);
    const yCab = groundHeightAt(9.2, 3.6);

    const callouts: Array<{
      hotspotId: string;
      pos: [number, number, number];
      stemHeight: number;
      kicker: string;
      headline: string;
      specLine: string;
      priceTag: string;
      accentHex: string;
    }> = [
      {
        hotspotId: 'pergola',
        pos: [7.65, yHouse + 5.55, -2.15],
        stemHeight: 1.7,
        kicker: '01 · Techo Galvalume + Inox',
        headline: 'Paneles en Techo 3S2P',
        specLine: '6 × 700 W STC (529 W NOCT)',
        priceTag: '4,20 kWp · 3S2P',
        accentHex: '#00E5FF',
      },
      {
        hotspotId: 'cabinet',
        pos: [10.75, yCab + 3.75, 4.45],
        stemHeight: 1.05,
        kicker: '02 · Sala Técnica IP65',
        headline: 'SPI 5 kW + 2× Rack 48V',
        specLine: 'MPPT 100A · 19,20 kWh · 36h',
        priceTag: '48 V 400Ah',
        accentHex: '#38BDF8',
      },
      {
        hotspotId: 'breakerPanel',
        pos: [4.85, yHouse + 4.65, 1.55],
        stemHeight: 1.85,
        kicker: '03 · Tablero 3 Circuitos',
        headline: 'Cto.1 · Cto.2 · Cto.3',
        specLine: 'Nevera 24 h + Tierra < 5 Ω',
        priceTag: '100% AISLADO',
        accentHex: '#FBBF24',
      },
      {
        hotspotId: 'dock',
        pos: [-3.8, 3.05, 1.9],
        stemHeight: 1.55,
        kicker: '04 · Granja Algas y Muelle',
        headline: '5 Parcelas + USB 120 W',
        specLine: '4 LEDs IP65 · Apoyo Comunitario',
        priceTag: 'IMPACTO SOCIAL',
        accentHex: '#34D399',
      },
    ];

    // Vertical gradient fade alpha texture for volumetric hologram projection cones
    const coneCanvas = document.createElement('canvas');
    coneCanvas.width = 64;
    coneCanvas.height = 128;
    const ccCtx = coneCanvas.getContext('2d');
    if (ccCtx) {
      const grad = ccCtx.createLinearGradient(0, 128, 0, 0);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
      grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.42)');
      grad.addColorStop(0.85, 'rgba(255, 255, 255, 0.12)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
      ccCtx.fillStyle = grad;
      ccCtx.fillRect(0, 0, 64, 128);
    }
    const coneAlphaTex = this.trackTex(new THREE.CanvasTexture(coneCanvas));
    coneAlphaTex.wrapS = THREE.ClampToEdgeWrapping;
    coneAlphaTex.wrapT = THREE.ClampToEdgeWrapping;

    const emitterBaseMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0F172A',
        metalness: 0.85,
        roughness: 0.25,
      }),
    );

    callouts.forEach((c, idx) => {
      const tex = this.trackTex(
        createHologramPlaqueTexture(
          c.kicker,
          c.headline,
          c.specLine,
          c.accentHex,
          aniso,
          c.priceTag,
        ),
      );
      const plaqueMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          opacity: 0.98,
          alphaTest: 0.01,
          side: THREE.DoubleSide,
          depthWrite: false,
          fog: false,
          toneMapped: false,
        }),
      );
      // 2:1 plane geometry matching 1024x512 HUD canvas pixel-for-pixel
      const plaque = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(3.45, 1.725)),
        plaqueMat,
      );
      plaque.position.set(...c.pos);
      plaque.renderOrder = 8;
      plaque.layers.enable(1);
      plaque.userData.hotspotId = c.hotspotId;
      plaque.userData.baseY = c.pos[1];
      plaque.userData.phase = idx * 1.35;
      this.hologramGroup.add(plaque);
      this.hologramPlaques.push(plaque);
      this.clickableProxies.push(plaque);

      const anchorY = c.pos[1] - 0.86 - c.stemHeight;

      // 1. Dark metallic holoprojector emitter pad + glowing optic core at anchor
      const emitterPad = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.24, 0.3, 0.07, 20)),
        emitterBaseMat,
      );
      emitterPad.position.set(c.pos[0], anchorY, c.pos[2]);
      this.hologramGroup.add(emitterPad);

      const coreMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: c.accentHex,
          toneMapped: false,
        }),
      );
      const coreLens = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.085, 14, 14)),
        coreMat,
      );
      coreLens.position.set(c.pos[0], anchorY + 0.04, c.pos[2]);
      this.hologramGroup.add(coreLens);

      // 2. Volumetric translucent hologram projection beam cone (wider upward flare)
      const coneH = c.stemHeight + 0.12;
      const beamMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: c.accentHex,
          alphaMap: coneAlphaTex,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false,
          fog: false,
        }),
      );
      const beamCone = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(1.18, 0.14, coneH, 24, 1, true)),
        beamMat,
      );
      beamCone.position.set(c.pos[0], anchorY + coneH / 2 + 0.04, c.pos[2]);
      beamCone.userData.phase = idx * 1.1;
      this.hologramGroup.add(beamCone);
      this.hologramBeams.push(beamCone);

      // 3. Sharp central laser projection filament
      const stemMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: c.accentHex,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const stem = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.014, 0.018, c.stemHeight, 8)),
        stemMat,
      );
      stem.position.set(c.pos[0], anchorY + c.stemHeight / 2 + 0.04, c.pos[2]);
      this.hologramGroup.add(stem);

      // 4. Dual segmented counter-rotating AR holographic telemetry rings at projector base
      const ringMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: c.accentHex,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const innerArcGeo = this.trackGeo(
        new THREE.RingGeometry(0.32, 0.37, 28, 1, 0, Math.PI * 1.45),
      );
      innerArcGeo.rotateX(-Math.PI / 2);
      const innerRing = new THREE.Mesh(innerArcGeo, ringMat);
      innerRing.position.set(c.pos[0], anchorY + 0.045, c.pos[2]);
      this.hologramGroup.add(innerRing);
      this.hologramSpinRings.push(innerRing);

      const outerArcGeo = this.trackGeo(
        new THREE.RingGeometry(0.45, 0.485, 32, 1, 0, Math.PI * 1.15),
      );
      outerArcGeo.rotateX(-Math.PI / 2);
      const outerRing = new THREE.Mesh(outerArcGeo, ringMat);
      outerRing.position.set(c.pos[0], anchorY + 0.055, c.pos[2]);
      outerRing.rotation.y = Math.PI * 0.7;
      this.hologramGroup.add(outerRing);
      this.hologramSpinRings.push(outerRing);
    });

    this.scene.add(this.hologramGroup);
  }

  private buildTouristBoat() {
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    const hullWhiteMat = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#F8FAFC',
        roughness: 0.25,
        clearcoat: 0.7,
      }),
    );
    const turquoiseStripeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0D7A7E',
        roughness: 0.35,
      }),
    );
    const teakMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#B68A58',
        roughness: 0.72,
      }),
    );
    const chromeMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#E2E8F0',
        metalness: 0.9,
        roughness: 0.2,
      }),
    );
    const darkMotorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#1E293B',
        metalness: 0.55,
        roughness: 0.35,
      }),
    );

    // Sculpted fiberglass hull pointing along +X
    const hullShape = new THREE.Shape();
    hullShape.moveTo(-2.1, -0.78);
    hullShape.lineTo(0.85, -0.82);
    hullShape.quadraticCurveTo(2.15, -0.5, 2.55, 0);
    hullShape.quadraticCurveTo(2.15, 0.5, 0.85, 0.82);
    hullShape.lineTo(-2.1, 0.78);
    hullShape.closePath();

    const hullGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(hullShape, {
        depth: 0.58,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.06,
        bevelSegments: 2,
      }),
    );
    hullGeo.rotateX(Math.PI / 2);
    const hull = new THREE.Mesh(hullGeo, hullWhiteMat);
    hull.position.y = 0.52;
    hull.castShadow = !this.isSoftwareGl;
    this.tourBoatGroup.add(hull);

    // Turquoise sheerline accent band
    const stripe = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.6, 0.12, 1.66)),
      turquoiseStripeMat,
    );
    stripe.position.set(-0.2, 0.38, 0);
    this.tourBoatGroup.add(stripe);

    // Teak floor & passenger benches
    const deck = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(3.1, 0.06, 1.25)),
      teakMat,
    );
    deck.position.set(-0.2, 0.44, 0);
    this.tourBoatGroup.add(deck);

    for (const bx of [-0.95, 0.1, 1.05]) {
      const bench = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.42, 0.16, 1.18)),
        hullWhiteMat,
      );
      bench.position.set(bx, 0.55, 0);
      this.tourBoatGroup.add(bench);
    }

    // Console & Windshield
    const consoleBox = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.55, 0.7, 0.65)),
      hullWhiteMat,
    );
    consoleBox.position.set(0.35, 0.78, 0);
    this.tourBoatGroup.add(consoleBox);

    const windshield = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.06, 0.42, 0.68)),
      this.trackMat(
        new THREE.MeshPhysicalMaterial({
          color: '#BAE6FD',
          transparent: true,
          opacity: 0.45,
          roughness: 0.1,
        }),
      ),
    );
    windshield.position.set(0.55, 1.25, 0);
    windshield.rotation.z = 0.35;
    this.tourBoatGroup.add(windshield);

    // Bimini coastal canopy top with stainless frame
    const canopy = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.1, 0.06, 1.48)),
      this.trackMat(
        new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.65 }),
      ),
    );
    canopy.position.set(-0.25, 1.82, 0);
    canopy.castShadow = !this.isSoftwareGl;
    this.tourBoatGroup.add(canopy);

    for (const px of [-1.1, 0.6]) {
      for (const pz of [-0.66, 0.66]) {
        const pole = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 1.26, 6)),
          chromeMat,
        );
        pole.position.set(px, 1.18, pz);
        this.tourBoatGroup.add(pole);
      }
    }

    // Outboard marine motor at stern (-X)
    const motor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.44, 0.72, 0.34)),
      darkMotorMat,
    );
    motor.position.set(-2.3, 0.48, 0);
    this.tourBoatGroup.add(motor);

    // Boat nameplate
    const signTex = this.trackTex(
      createSignTexture('CUBAGUA', 'Tour Solar Off-Grid', '#0D7A7E', '#FFFFFF', aniso),
    );
    const sign = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(1.15, 0.24)),
      this.trackMat(
        new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 }),
      ),
    );
    sign.position.set(-0.2, 0.38, 0.84);
    this.tourBoatGroup.add(sign);

    // Translucent seafoam wake behind stern
    const wakeGeo = this.trackGeo(new THREE.PlaneGeometry(4.2, 1.5));
    wakeGeo.rotateX(-Math.PI / 2);
    const wakeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#E0F7FA',
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      }),
    );
    this.tourWakeMesh = new THREE.Mesh(wakeGeo, wakeMat);
    this.tourWakeMesh.position.set(-4.3, 0.09, 0);
    this.tourBoatGroup.add(this.tourWakeMesh);

    // Scenic approach curve from Caribbean open sea -> seaweed bay -> angled L-dock
    this.tourCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-42.0, 0.08, 12.5),
      new THREE.Vector3(-31.0, 0.08, 7.2),
      new THREE.Vector3(-22.0, 0.08, 3.4),
      new THREE.Vector3(-15.8, 0.08, 2.0),
    ]);

    // Default moored position beside the angled L-pier
    this.tourBoatGroup.position.set(-15.8, 0.08, 2.0);
    this.tourBoatGroup.rotation.y = 0.22;
    this.scene.add(this.tourBoatGroup);
  }

  public startBoatTour() {
    this.stopCurrentFlowAnimation();
    this.cameraTransitionActive = false;
    this.techEntryActive = false;
    this.techFrontOpen = false;
    this.controls.minDistance = 2.0;
    this.tourActive = true;
    this.tourProgress = 0;
    this.lastTourStage = -1;
    // Start directly at Orbital Satellite altitude matching aerial satellite photo
    this.camera.position.set(-2.0, 64, 4.5);
    this.controls.target.set(0.6, 0.4, -2.2);
    this.onTourStateChange?.(true, 0);
  }

  public stopBoatTour() {
    if (!this.tourActive) return;
    this.tourActive = false;
    (this.tourWakeMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    this.updateRoofCutaway(this.simState.roomsCutaway);
    this.updateTechDoorState();
    this.onTourStateChange?.(false, -1);
  }

  private static readonly FLOW_STAGE_STARTS = [
    0.0, 0.14, 0.3, 0.44, 0.58, 0.72, 0.87, 1.0,
  ];

  private getFlowStageForProgress(p: number): number {
    const starts = CubaguaSceneEngine.FLOW_STAGE_STARTS;
    for (let s = 0; s < 7; s++) {
      if (p >= starts[s] && (s === 6 || p < starts[s + 1])) {
        return s;
      }
    }
    return 6;
  }

  private emitFlowState() {
    const stage = this.flowTourActive
      ? this.getFlowStageForProgress(this.flowTourProgress)
      : -1;
    this.onFlowStageChange?.(
      this.flowTourActive,
      this.flowTourPaused,
      stage,
      this.flowTourProgress,
      this.flowCameraFollow,
    );
  }

  public startCurrentFlowAnimation(initialStage = 0) {
    this.stopBoatTour();
    this.cameraTransitionActive = false;
    this.techEntryActive = false;
    const clampedStage = Math.max(0, Math.min(6, initialStage));
    this.flowTourActive = true;
    this.flowTourPaused = false;
    this.flowCameraFollow = true;
    this.flowTourProgress =
      CubaguaSceneEngine.FLOW_STAGE_STARTS[clampedStage] ?? 0;
    this.lastFlowTourStage = clampedStage;
    this.controls.minDistance = 0.65;
    this.flowGroup.visible = true;
    this.emitFlowState();
  }

  public togglePauseCurrentFlow() {
    if (!this.flowTourActive) return;
    this.flowTourPaused = !this.flowTourPaused;
    this.emitFlowState();
  }

  public jumpToFlowStage(stageIndex: number) {
    const clamped = Math.max(0, Math.min(6, stageIndex));
    if (!this.flowTourActive) {
      this.startCurrentFlowAnimation(clamped);
      return;
    }
    this.flowTourProgress = CubaguaSceneEngine.FLOW_STAGE_STARTS[clamped] ?? 0;
    this.lastFlowTourStage = clamped;
    this.flowCameraFollow = true;
    this.emitFlowState();
  }

  public stepFlowStage(deltaStage: -1 | 1) {
    const current = this.flowTourActive
      ? this.getFlowStageForProgress(this.flowTourProgress)
      : 0;
    this.jumpToFlowStage(Math.max(0, Math.min(6, current + deltaStage)));
  }

  public setFlowProgress(progress01: number) {
    const p = THREE.MathUtils.clamp(progress01, 0, 0.999);
    if (!this.flowTourActive) {
      this.flowTourActive = true;
      this.flowTourPaused = true;
      this.controls.minDistance = 0.65;
      this.flowGroup.visible = true;
    }
    this.flowTourProgress = p;
    this.lastFlowTourStage = this.getFlowStageForProgress(p);
    this.emitFlowState();
  }

  public setFlowSpeed(multiplier: number) {
    this.flowSpeedMultiplier = THREE.MathUtils.clamp(multiplier, 0.25, 2.5);
  }

  public setFlowCameraFollow(follow: boolean) {
    this.flowCameraFollow = follow;
    this.emitFlowState();
  }

  public setFlowLoop(loop: boolean) {
    this.flowLoop = loop;
  }

  public setFlowFilter(filter: 'all' | 'solar_dc' | 'ac_loads' | 'ground') {
    this.flowFilter = filter;
  }

  public stopCurrentFlowAnimation() {
    if (!this.flowTourActive) return;
    this.flowTourActive = false;
    this.flowTourPaused = false;
    this.flowTourProgress = 0;
    this.flowHeadOrbMesh.visible = false;
    this.techFrontOpen = false;
    this.controls.minDistance = 2.0;
    this.updateRoofCutaway(this.simState.roomsCutaway);
    this.updateTechDoorState();
    this.applySimulationState(this.simState);
    this.onFlowStageChange?.(false, false, -1, 0, this.flowCameraFollow);
  }

  public setTechRoomOpen(open: boolean) {
    this.stopBoatTour();
    this.stopCurrentFlowAnimation();
    this.techEntryActive = false;
    this.techFrontOpen = open;
    this.controls.minDistance = open ? 0.5 : 2.0;
    this.updateTechDoorState();
  }

  public startTechRoomEntry(
    targetPreset: 'cabinet' | 'protection' | 'breakerPanel' = 'cabinet',
  ) {
    this.stopBoatTour();
    this.stopCurrentFlowAnimation();
    this.cameraTransitionActive = false;
    this.activeCamPreset = targetPreset;
    this.techEntryTargetPreset = targetPreset;
    this.techEntryActive = false;
    this.techFrontOpen = true;
    this.techDoorTarget = -1.96;
    this.controls.minDistance = 0.5;
    this.updateRoofCutaway(this.simState.roomsCutaway);
    this.updateTechDoorState();
  }

  public setCameraPreset(presetId: CameraPresetId) {
    const isTechRoomPreset =
      presetId === 'cabinet' ||
      presetId === 'protection' ||
      presetId === 'breakerPanel';

    this.stopBoatTour();
    this.stopCurrentFlowAnimation();
    this.techEntryActive = false;
    this.techFrontOpen = isTechRoomPreset;
    this.controls.minDistance = isTechRoomPreset ? 0.5 : 2.0;
    this.activeCamPreset = presetId;
    const preset = CAMERA_PRESETS[presetId];
    this.desiredCamPos.set(...preset.position);
    this.desiredCamTarget.set(...preset.target);
    this.cameraTransitionActive = true;

    const autoCutaway =
      presetId === 'roomCold' ||
      presetId === 'roomDorms' ||
      presetId === 'roomComms';
    this.updateRoofCutaway(this.simState.roomsCutaway || autoCutaway);
    this.updateTechDoorState();
  }

  public setSelectedHotspot(hotspotId: string | null) {
    const changed = this.selectedHotspotId !== hotspotId;
    this.selectedHotspotId = hotspotId;
    this.updateTechDoorState();
    if (!hotspotId) {
      this.selectionBeaconGroup.visible = false;
      this.selectionSpring = 0;
      return;
    }
    const targetProxy = this.clickableProxies.find(
      (obj) =>
        obj.userData.hotspotId === hotspotId &&
        obj.geometry instanceof THREE.BoxGeometry,
    );
    if (!targetProxy) {
      this.selectionBeaconGroup.visible = false;
      this.selectionSpring = 0;
      return;
    }
    const params = (targetProxy.geometry as THREE.BoxGeometry).parameters;
    this.selectionBeaconGroup.visible = true;
    this.selectionBasePos.copy(targetProxy.position);
    this.selectionBeaconGroup.position.copy(targetProxy.position);
    if (changed) {
      this.selectionSpring = 0;
    }
    if (this.selectionWireMesh) {
      this.selectionWireMesh.scale.set(
        params.width + 0.28,
        params.height + 0.22,
        params.depth + 0.28,
      );
    }
    if (this.selectionPadMesh) {
      this.selectionPadMesh.scale.set(
        params.width + 0.34,
        1,
        params.depth + 0.34,
      );
      this.selectionPadMesh.position.set(0, -params.height * 0.5 + 0.04, 0);
    }
    if (this.selectionRingMesh) {
      const r = Math.max(params.width, params.depth) * 0.58;
      this.selectionRingMesh.scale.setScalar(r);
      this.selectionRingMesh.position.set(0, -params.height * 0.5 + 0.06, 0);
    }
  }

  private updateTechDoorState() {
    const insideOrSelected =
      this.simState.roomsCutaway ||
      this.activeCamPreset === 'cabinet' ||
      this.activeCamPreset === 'protection' ||
      this.activeCamPreset === 'breakerPanel' ||
      this.selectedHotspotId === 'cabinet' ||
      this.selectedHotspotId === 'protection' ||
      this.selectedHotspotId === 'breakerPanel' ||
      this.techEntryActive ||
      this.techFrontOpen;

    this.techDoorTarget = insideOrSelected ? -1.96 : 0;

    const showUnobstructed =
      this.simState.roomsCutaway ||
      this.techFrontOpen ||
      this.selectedHotspotId === 'cabinet' ||
      this.selectedHotspotId === 'protection' ||
      this.selectedHotspotId === 'breakerPanel';

    if (this.techShellCutawayGroup) {
      this.techShellCutawayGroup.visible = !showUnobstructed;
    }
    if (this.techDoorPivot) {
      this.techDoorPivot.visible = !showUnobstructed;
    }
    if (this.techInspectionLight) {
      this.techInspectionLight.intensity = insideOrSelected ? 1.35 : 0;
    }
  }

  private updateRoofCutaway(openCutaway: boolean) {
    if (!this.houseRoofMesh || !this.houseRoofMat) return;
    this.houseRoofGroup.visible = !openCutaway;
    this.houseRoofMat.opacity = openCutaway ? 0.14 : 1.0;

    // Make Casa UDO outer walls architectural X-ray semi-transparent when inspecting interior or flows
    // so conduits, breakers, fridge, pump, beds & comms desk are never hidden behind solid walls!
    if (this.houseWallMat) {
      this.houseWallMat.transparent = openCutaway;
      this.houseWallMat.opacity = openCutaway ? 0.24 : 1.0;
      this.houseWallMat.depthWrite = !openCutaway;
      this.houseWallMat.needsUpdate = true;
    }
    if (this.houseBreezeMat) {
      this.houseBreezeMat.transparent = openCutaway;
      this.houseBreezeMat.opacity = openCutaway ? 0.22 : 1.0;
      this.houseBreezeMat.depthWrite = !openCutaway;
      this.houseBreezeMat.needsUpdate = true;
    }
    if (this.housePartitionMat) {
      this.housePartitionMat.transparent = openCutaway;
      this.housePartitionMat.opacity = openCutaway ? 0.42 : 1.0;
      this.housePartitionMat.depthWrite = !openCutaway;
      this.housePartitionMat.needsUpdate = true;
    }
  }

  public applySimulationState(next: SceneSimulationState) {
    this.simState = { ...next };

    // Rebuild solar pergola panels if scalability preview changed count
    if (next.panelCountPreview !== this.currentRenderedPanels) {
      this.rebuildSolarArray(next.panelCountPreview);
    }

    // Presentation mode: Real Cubagua vs Digital Maquette
    const isMaquette = next.presentationMode === 'maquette';
    this.naturalBackdropGroup.visible = !isMaquette;
    this.maquettePlinthGroup.visible = isMaquette;
    this.flowGroup.visible = next.showEnergyFlow || this.flowTourActive;
    this.hologramGroup.visible = next.showHolograms;
    if (!this.tourActive && !this.flowTourActive) {
      this.updateRoofCutaway(next.roomsCutaway);
    }
    this.updateTechDoorState();

    // Solar position & atmospheric mood by hourOfDay (strictly 06:00-18:00 daytime)
    const h = next.hourOfDay;
    const isDay = h >= 6.0 && h < 18.0;
    const dayPhase = isDay ? (h - 6.0) / 12.0 : 0; // 0 dawn -> 0.5 noon -> 1 sunset
    const sunElev = isDay ? Math.sin(dayPhase * Math.PI) : -0.25;
    const sunAzimuth = (dayPhase - 0.5) * Math.PI * 0.9;

    if (!isDay || next.solarGenerationW <= 20) {
      this.solarSunGroup.visible = false;
      for (const rPath of this.solarRayPaths) {
        rPath.tube.visible = false;
        rPath.tubeMat.opacity = 0;
      }
      if (this.solarPanelGlowMat) {
        this.solarPanelGlowMat.opacity = 0;
      }
    }

    if (isMaquette) {
      this.scene.background = this.maquetteSkyColor;
      this.scene.fog = new THREE.FogExp2('#DCE0DA', 0.0022);
      this.scene.environmentIntensity = 0.28;
      this.sunLight.position.set(16, 22, 14);
      this.sunLight.color.set('#FFF5E4');
      this.sunLight.intensity = 1.65;
      this.hemiLight.intensity = 0.48;
      this.fillLight.intensity = 0.24;
    } else {
      const sunDist = 28;
      this.sunLight.position.set(
        Math.sin(sunAzimuth) * sunDist,
        Math.max(6.8, sunElev * 24),
        Math.cos(sunAzimuth) * 14,
      );

      if (!isDay) {
        this.skyColor.set('#0B1A2B');
        this.sunLight.color.set('#6B93C4');
        this.sunLight.intensity = 0.38;
        this.hemiLight.intensity = 0.24;
        this.fillLight.intensity = 0.14;
        this.scene.environmentIntensity = 0.14;
        if (this.skyDomeMat) this.skyDomeMat.color.set('#1C314E');
      } else if (sunElev < 0.34) {
        this.skyColor.set('#365273');
        this.sunLight.color.set('#FFBA7A');
        this.sunLight.intensity = 1.35;
        this.hemiLight.intensity = 0.36;
        this.fillLight.intensity = 0.18;
        this.scene.environmentIntensity = 0.22;
        if (this.skyDomeMat) this.skyDomeMat.color.set('#D4966C');
      } else {
        this.skyColor.set('#68B4DC');
        this.sunLight.color.set('#FFF2D6');
        this.sunLight.intensity = 1.75;
        this.hemiLight.intensity = 0.42;
        this.fillLight.intensity = 0.22;
        this.scene.environmentIntensity = 0.24;
        if (this.skyDomeMat) this.skyDomeMat.color.set('#D8E6F2');
      }
      this.scene.background = this.skyColor;
      this.scene.fog = new THREE.FogExp2(this.skyColor.getHex(), 0.0018);
    }

    // LED lights (Fase 1 · Circuit 3) glow warmly inside rooms, tech room louvers & full L-pier without white glare
    const ledOn = next.activeCircuits.C3 && (!isDay || h >= 17.0 || h <= 6.8);
    const ledPower = ledOn ? 1.45 : next.activeCircuits.C3 ? 0.32 : 0;
    for (const pt of this.ledLights) {
      pt.intensity = ledOn ? 0.78 : next.activeCircuits.C3 ? 0.12 : 0;
    }
    for (const bulb of this.ledBulbs) {
      (bulb.material as THREE.MeshStandardMaterial).emissiveIntensity =
        ledPower;
    }

    // Room appliances visual status (Fridge C1, Comms/VHF C4)
    if (this.fridgeGlowMat) {
      this.fridgeGlowMat.emissiveIntensity = next.activeCircuits.C1 ? 0.95 : 0.05;
    }
    if (this.commsGlowMat) {
      this.commsGlowMat.emissiveIntensity = next.activeCircuits.C4 ? 0.95 : 0.05;
    }
    if (this.vhfLedMat) {
      this.vhfLedMat.emissiveIntensity = next.activeCircuits.C4 ? 1.15 : 0.05;
    }

    // Update 4-Circuit AC Breaker LEDs & Physical 3D DIN Toggle Levers
    (['C1', 'C2', 'C3', 'C4'] as CircuitId[]).forEach((cid) => {
      const active = next.activeCircuits[cid];
      const toggle = this.breakerToggles[cid];
      if (toggle) {
        toggle.rotation.x = active ? -0.45 : 0.45;
      }
      const led = this.breakerLeds[cid];
      if (!led) return;
      const mat = led.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = active ? 1.1 : 0.05;
      mat.color.set(
        active
          ? cid === 'C1'
            ? '#06B6D4'
            : cid === 'C2'
              ? '#2563EB'
              : cid === 'C3'
                ? '#F59E0B'
                : '#D97706'
          : '#334155',
      );
    });

    // Reflect active/isolated phase state on 3D conduit tubes (when guided flow tour isn't overriding)
    if (!this.flowTourActive) {
      for (const path of this.flowPaths) {
        let active = true;
        if (path.category === 'pv') {
          active = next.solarGenerationW > 20;
        } else if (path.category === 'pe') {
          active = next.solarGenerationW > 20 || next.instantLoadW > 10;
        } else if (path.category === 'bat') {
          active = next.solarGenerationW > 20 || next.instantLoadW > 40;
        } else if (path.category === 'acMain') {
          active =
            next.activeCircuits.C1 ||
            next.activeCircuits.C2 ||
            next.activeCircuits.C3 ||
            next.activeCircuits.C4;
        } else {
          active = next.activeCircuits[path.category];
        }
        path.tubeMat.opacity = active ? 0.85 : 0.16;
        path.tubeMat.emissiveIntensity = active ? 0.3 : 0.02;
      }
    }

    // Update Battery SoC Bar scale & color (2-tier rack 0.84 m tall)
    const socFrac = Math.max(0.12, next.batterySocPct / 100);
    this.batterySocBar.scale.y = socFrac;
    this.batterySocBar.position.y = 0.2 + socFrac * 0.42;
    if (next.batterySocPct > 55) {
      this.batterySocMat.color.set('#10B981');
      this.batterySocMat.emissive.set('#10B981');
    } else if (next.batterySocPct > 30) {
      this.batterySocMat.color.set('#F59E0B');
      this.batterySocMat.emissive.set('#F59E0B');
    } else {
      this.batterySocMat.color.set('#EF4444');
      this.batterySocMat.emissive.set('#EF4444');
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  public setPaused(paused: boolean) {
    if (this.disposed || this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
    } else if (!this.contextLost) {
      this.clock.getDelta();
      this.tick();
    }
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private handleContextRestored = () => {
    this.contextLost = false;
    if (!this.disposed && !this.paused) {
      this.clock.getDelta();
      this.tick();
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
    ) {
      return;
    }
    this.pressedKeys.add(e.key.toLowerCase());
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.pressedKeys.delete(e.key.toLowerCase());
  };

  private handleWindowBlur = () => {
    this.pressedKeys.clear();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent) => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return; // Ignore orbit drags

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableProxies, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.hotspotId as string;
      if (id && this.onHotspotSelect) {
        this.onHotspotSelect(id);
      }
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - this.lastHoverCheck < 65) return;
    this.lastHoverCheck = now;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.clickableProxies, false);
    this.renderer.domElement.style.cursor =
      hits.length > 0 ? 'pointer' : 'grab';

    const hitId =
      hits.length > 0 ? (hits[0].object.userData.hotspotId as string) : null;
    this.hoveredHotspotId = hitId;

    if (this.hoverRingMesh) {
      if (hitId && hitId !== this.selectedHotspotId) {
        const proxy = this.clickableProxies.find(
          (obj) =>
            obj.userData.hotspotId === hitId &&
            obj.geometry instanceof THREE.BoxGeometry,
        );
        if (proxy) {
          const params = (proxy.geometry as THREE.BoxGeometry).parameters;
          const r = Math.max(params.width, params.depth) * 0.56;
          this.hoverRingMesh.visible = true;
          this.hoverRingMesh.position.set(
            proxy.position.x,
            proxy.position.y - params.height * 0.5 + 0.07,
            proxy.position.z,
          );
          this.hoverRingMesh.scale.setScalar(r);
        } else {
          this.hoverRingMesh.visible = false;
        }
      } else {
        this.hoverRingMesh.visible = false;
      }
    }
  };

  private tick = () => {
    if (this.disposed || this.paused || this.contextLost) return;

    const delta = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.getElapsedTime();

    // 1. Guided 6-Act Satellite -> Clouds -> Boat -> System -> Rooms Tour
    if (this.tourActive) {
      this.tourProgress = Math.min(1, this.tourProgress + delta / 16.0);
      const p = this.tourProgress;

      // Boat moves along Caribbean bay approach during Acts 2 & 3 (p: 0.22 -> 0.66), then stays docked
      const boatT = p < 0.2 ? 0 : Math.min(1, (p - 0.2) / 0.46);
      const easedBoatT = 1 - Math.pow(1 - boatT, 2.0);
      this.tourCurve.getPointAt(easedBoatT, _boatPos);
      this.tourCurve.getPointAt(Math.min(1, easedBoatT + 0.015), _boatNext);
      this.tourBoatGroup.position.set(
        _boatPos.x,
        0.08 + Math.sin(elapsed * 2.1) * 0.045,
        _boatPos.z,
      );
      const yaw = Math.atan2(
        -(_boatNext.z - _boatPos.z),
        _boatNext.x - _boatPos.x,
      );
      if (boatT < 0.99) {
        this.tourBoatGroup.rotation.y = yaw;
      }
      this.tourBoatGroup.rotation.z = Math.sin(elapsed * 2.4) * 0.025;
      (this.tourWakeMesh.material as THREE.MeshBasicMaterial).opacity =
        boatT > 0.02 && boatT < 0.96 ? 0.55 * (1 - boatT * 0.45) : 0;

      // Subtle cloud drift
      this.cloudsGroup.rotation.y = elapsed * 0.008;

      let stage = 0;
      if (p < 0.16) {
        // Act 0: HD Satellite Orbit matching satellite photo framing -> diving toward clouds & bay
        stage = 0;
        const t = p / 0.16;
        _tourCamGoal.set(
          THREE.MathUtils.lerp(-2.0, -34, t),
          THREE.MathUtils.lerp(64, 34, t),
          THREE.MathUtils.lerp(4.5, 16, t),
        );
        _tourLookGoal.set(
          THREE.MathUtils.lerp(0.6, -15, t),
          0.4,
          THREE.MathUtils.lerp(-2.2, 5, t),
        );
        this.techDoorTarget = 0;
        this.updateRoofCutaway(this.simState.roomsCutaway);
      } else if (p < 0.32) {
        // Act 1: Plunging from clouds down to sea level behind approaching boat
        stage = 1;
        const t = (p - 0.16) / 0.16;
        const ease = 1 - Math.pow(1 - t, 2.2);
        _tourCamGoal.set(
          THREE.MathUtils.lerp(-34, _boatPos.x - 7.5, ease),
          THREE.MathUtils.lerp(34, 3.1, ease),
          THREE.MathUtils.lerp(16, _boatPos.z + 4.8, ease),
        );
        _tourLookGoal.set(
          THREE.MathUtils.lerp(-15, _boatPos.x + 12.0, ease),
          THREE.MathUtils.lerp(0.4, 1.3, ease),
          THREE.MathUtils.lerp(5, _boatPos.z - 2.0, ease),
        );
      } else if (p < 0.5) {
        // Act 2: Riding the Tourist Boat across turquoise Cubagua bay past 5 seaweed plots
        stage = 2;
        const t = (p - 0.32) / 0.18;
        _tourCamGoal.set(
          _boatPos.x - 6.6,
          2.8 + t * 1.1,
          _boatPos.z + 4.4,
        );
        _tourLookGoal.set(_boatPos.x + 12.5, 1.4, _boatPos.z - 2.2);
      } else if (p < 0.68) {
        // Act 3: Sweeping past L-Dock & USB Station straight into the real Ground Photo Front Veranda!
        stage = 3;
        const t = (p - 0.5) / 0.18;
        _tourCamGoal.set(
          THREE.MathUtils.lerp(-12.0, 0.2, t),
          THREE.MathUtils.lerp(4.2, 1.75, t),
          THREE.MathUtils.lerp(8.2, -1.65, t),
        );
        _tourLookGoal.set(
          THREE.MathUtils.lerp(-3.5, 6.2, t),
          THREE.MathUtils.lerp(1.1, 1.85, t),
          THREE.MathUtils.lerp(1.2, -2.1, t),
        );
      } else if (p < 0.84) {
        // Act 4: Renovated Galvalume Roof 2S2P Array -> Approach Door -> Open & Walk Inside Technical Room!
        stage = 4;
        this.techDoorTarget = -1.96;
        const t = (p - 0.68) / 0.16;
        const yCab = groundHeightAt(9.2, 3.6);
        if (t < 0.42) {
          this.techFrontOpen = false;
          const sub = t / 0.42;
          _tourCamGoal.set(
            THREE.MathUtils.lerp(-1.2, 9.22, sub),
            THREE.MathUtils.lerp(5.8, yCab + 1.54, sub),
            THREE.MathUtils.lerp(3.2, 7.2, sub),
          );
          _tourLookGoal.set(
            THREE.MathUtils.lerp(7.5, 9.22, sub),
            THREE.MathUtils.lerp(2.9, yCab + 1.38, sub),
            THREE.MathUtils.lerp(-2.1, 3.6, sub),
          );
        } else {
          const sub = (t - 0.42) / 0.58;
          this.techFrontOpen = sub > 0.45;
          _tourCamGoal.set(
            9.22,
            THREE.MathUtils.lerp(yCab + 1.54, yCab + 1.48, sub),
            THREE.MathUtils.lerp(7.2, 4.75, sub),
          );
          _tourLookGoal.set(9.22, yCab + 1.28, 3.35);
        }
        this.updateTechDoorState();
      } else {
        // Act 5: Cutaway flyover into UDO Station Rooms (Cold Room, Dorms & Comms/VHF)
        stage = 5;
        this.techFrontOpen = true;
        this.updateTechDoorState();
        this.updateRoofCutaway(true);
        const t = (p - 0.84) / 0.16;
        _tourCamGoal.set(
          THREE.MathUtils.lerp(3.5, 1.8, t),
          THREE.MathUtils.lerp(4.2, 5.4, t),
          THREE.MathUtils.lerp(6.2, 1.6, t),
        );
        _tourLookGoal.set(
          THREE.MathUtils.lerp(6.5, 7.6, t),
          1.15,
          THREE.MathUtils.lerp(-3.5, -1.2, t),
        );
      }

      if (stage !== this.lastTourStage) {
        this.lastTourStage = stage;
        this.onTourStateChange?.(true, stage);
      }

      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        _tourCamGoal.x,
        3.8,
        delta,
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        _tourCamGoal.y,
        3.8,
        delta,
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        _tourCamGoal.z,
        3.8,
        delta,
      );
      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        _tourLookGoal.x,
        4.2,
        delta,
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        _tourLookGoal.y,
        4.2,
        delta,
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        _tourLookGoal.z,
        4.2,
        delta,
      );

      if (p >= 1) {
        this.stopBoatTour();
      }
    } else {
      // Gentle mooring bob beside the angled L-pier when not touring
      this.tourBoatGroup.position.set(
        -15.8,
        0.08 + Math.sin(elapsed * 1.8) * 0.04,
        2.0,
      );
      this.tourBoatGroup.rotation.z = Math.sin(elapsed * 1.5) * 0.022;
      this.cloudsGroup.rotation.y = elapsed * 0.004;

      if (this.techEntryActive) {
        // 3-Stage Walk-In Animation: Approach Door -> Swing Door Open & Step Inside -> Reveal All Equipment Freely
        this.techEntryProgress = Math.min(1, this.techEntryProgress + delta / 1.7);
        const p = this.techEntryProgress;
        const yCab = groundHeightAt(9.2, 3.6);
        const isBreaker = this.techEntryTargetPreset === 'breakerPanel';
        const isProtection = this.techEntryTargetPreset === 'protection';

        if (p < 0.34) {
          // Stage 1: Approach closed/opening marine steel door squarely
          this.techFrontOpen = false;
          this.techDoorTarget = -1.96;
          _tourCamGoal.set(9.22, yCab + 1.54, 7.35);
          _tourLookGoal.set(9.22, yCab + 1.38, 3.6);
        } else if (p < 0.72) {
          // Stage 2: Walk straight forward through the open doorway into the Technical Room
          const t = (p - 0.34) / 0.38;
          const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          this.techFrontOpen = t > 0.78;
          _tourCamGoal.set(
            9.22,
            THREE.MathUtils.lerp(yCab + 1.54, yCab + 1.44, ease),
            THREE.MathUtils.lerp(7.35, 4.55, ease),
          );
          _tourLookGoal.set(
            isBreaker
              ? THREE.MathUtils.lerp(9.22, 10.06, ease)
              : isProtection
                ? THREE.MathUtils.lerp(9.22, 9.46, ease)
                : 9.22,
            THREE.MathUtils.lerp(
              yCab + 1.38,
              isBreaker ? yCab + 1.66 : isProtection ? yCab + 1.45 : yCab + 1.28,
              ease,
            ),
            3.33,
          );
        } else {
          // Stage 3: Settle into wide unobstructed interior orbit view showing every component freely
          const t = (p - 0.72) / 0.28;
          const ease = 1 - Math.pow(1 - t, 2.2);
          this.techFrontOpen = true;
          const endPos = isBreaker
            ? [10.06, yCab + 1.66, 4.92]
            : isProtection
              ? [9.42, yCab + 1.58, 5.24]
              : [9.22, yCab + 1.58, 6.18];
          const endLook = isBreaker
            ? [10.06, yCab + 1.66, 3.33]
            : isProtection
              ? [9.46, yCab + 1.42, 3.28]
              : [9.22, yCab + 1.24, 3.42];
          _tourCamGoal.set(
            THREE.MathUtils.lerp(9.22, endPos[0], ease),
            THREE.MathUtils.lerp(yCab + 1.44, endPos[1], ease),
            THREE.MathUtils.lerp(4.55, endPos[2], ease),
          );
          _tourLookGoal.set(
            endLook[0],
            THREE.MathUtils.lerp(yCab + 1.28, endLook[1], ease),
            endLook[2],
          );
        }
        this.updateTechDoorState();

        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          _tourCamGoal.x,
          5.2,
          delta,
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          _tourCamGoal.y,
          5.2,
          delta,
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          _tourCamGoal.z,
          5.2,
          delta,
        );
        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          _tourLookGoal.x,
          5.6,
          delta,
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          _tourLookGoal.y,
          5.6,
          delta,
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          _tourLookGoal.z,
          5.6,
          delta,
        );

        if (p >= 1) {
          this.techEntryActive = false;
        }
      } else if (this.flowTourActive) {
        // 7-Stage Harmonic & Controllable Current Travel Choreography
        if (!this.flowTourPaused) {
          this.flowTourProgress =
            this.flowTourProgress + (delta * this.flowSpeedMultiplier) / 18.0;
          if (this.flowTourProgress >= 1) {
            if (this.flowLoop) {
              this.flowTourProgress = 0;
              this.lastFlowTourStage = -1;
            } else {
              this.flowTourProgress = 1;
            }
          }
        }
        const p = Math.min(1, this.flowTourProgress);
        const starts = CubaguaSceneEngine.FLOW_STAGE_STARTS;
        const flowStage = this.getFlowStageForProgress(p);
        const stageSpan = Math.max(0.05, starts[flowStage + 1] - starts[flowStage]);
        const rawT = THREE.MathUtils.clamp((p - starts[flowStage]) / stageSpan, 0, 1);
        // Smooth cubic ease for velvety camera glide
        const t =
          rawT < 0.5
            ? 4 * rawT * rawT * rawT
            : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
        const yCab = groundHeightAt(9.2, 3.6);

        if (flowStage === 0) {
          this.techFrontOpen = false;
          this.updateRoofCutaway(false);
          _tourCamGoal.set(
            THREE.MathUtils.lerp(-8.8, -6.4, t),
            THREE.MathUtils.lerp(6.4, 5.8, t),
            THREE.MathUtils.lerp(7.6, 5.6, t),
          );
          _tourLookGoal.set(
            THREE.MathUtils.lerp(4.6, 6.4, t),
            THREE.MathUtils.lerp(5.1, 4.1, t),
            -1.4,
          );
        } else if (flowStage === 1) {
          this.techFrontOpen = false;
          this.updateRoofCutaway(false);
          _tourCamGoal.set(
            THREE.MathUtils.lerp(4.2, 11.4, t),
            THREE.MathUtils.lerp(4.8, 3.6, t),
            THREE.MathUtils.lerp(3.8, 6.2, t),
          );
          _tourLookGoal.set(
            THREE.MathUtils.lerp(8.2, 8.8, t),
            THREE.MathUtils.lerp(2.5, 1.5, t),
            THREE.MathUtils.lerp(-0.4, 2.4, t),
          );
        } else if (flowStage === 2) {
          this.techFrontOpen = true;
          this.updateRoofCutaway(false);
          _tourCamGoal.set(
            THREE.MathUtils.lerp(9.6, 9.42, t),
            THREE.MathUtils.lerp(yCab + 1.85, yCab + 1.66, t),
            THREE.MathUtils.lerp(6.4, 5.15, t),
          );
          _tourLookGoal.set(
            THREE.MathUtils.lerp(9.1, 9.28, t),
            yCab + 1.65,
            3.33,
          );
        } else if (flowStage === 3) {
          this.techFrontOpen = true;
          this.updateRoofCutaway(false);
          _tourCamGoal.set(
            THREE.MathUtils.lerp(9.42, 8.78, t),
            yCab + 1.54,
            THREE.MathUtils.lerp(5.25, 5.38, t),
          );
          _tourLookGoal.set(
            THREE.MathUtils.lerp(9.15, 8.48, t),
            THREE.MathUtils.lerp(yCab + 0.92, yCab + 1.48, t),
            3.42,
          );
        } else if (flowStage === 4) {
          this.techFrontOpen = true;
          this.updateRoofCutaway(false);
          _tourCamGoal.set(
            THREE.MathUtils.lerp(8.95, 9.96, t),
            yCab + 1.66,
            THREE.MathUtils.lerp(5.28, 5.02, t),
          );
          _tourLookGoal.set(
            THREE.MathUtils.lerp(9.2, 10.04, t),
            yCab + 1.66,
            3.33,
          );
        } else if (flowStage === 5) {
          this.techFrontOpen = true;
          this.updateRoofCutaway(true);
          _tourCamGoal.set(
            THREE.MathUtils.lerp(2.4, -6.2, t),
            THREE.MathUtils.lerp(6.8, 6.2, t),
            THREE.MathUtils.lerp(9.4, 8.8, t),
          );
          _tourLookGoal.set(
            THREE.MathUtils.lerp(7.2, 3.8, t),
            1.25,
            THREE.MathUtils.lerp(-1.5, -1.2, t),
          );
        } else {
          this.techFrontOpen = false;
          this.updateRoofCutaway(false);
          _tourCamGoal.set(-10.2, 5.8, 7.9);
          _tourLookGoal.set(5.2, 1.95, -1.2);
        }

        this.updateTechDoorState();

        const stageChanged = flowStage !== this.lastFlowTourStage;
        if (stageChanged || elapsed - this.lastFlowNotifyTime >= 0.12) {
          this.lastFlowTourStage = flowStage;
          this.lastFlowNotifyTime = elapsed;
          this.emitFlowState();
        }

        if (this.flowCameraFollow) {
          this.camera.position.x = THREE.MathUtils.damp(
            this.camera.position.x,
            _tourCamGoal.x,
            2.9,
            delta,
          );
          this.camera.position.y = THREE.MathUtils.damp(
            this.camera.position.y,
            _tourCamGoal.y,
            2.9,
            delta,
          );
          this.camera.position.z = THREE.MathUtils.damp(
            this.camera.position.z,
            _tourCamGoal.z,
            2.9,
            delta,
          );
          this.controls.target.x = THREE.MathUtils.damp(
            this.controls.target.x,
            _tourLookGoal.x,
            3.3,
            delta,
          );
          this.controls.target.y = THREE.MathUtils.damp(
            this.controls.target.y,
            _tourLookGoal.y,
            3.3,
            delta,
          );
          this.controls.target.z = THREE.MathUtils.damp(
            this.controls.target.z,
            _tourLookGoal.z,
            3.3,
            delta,
          );
        }

        if (p >= 1 && !this.flowLoop) {
          this.flowTourProgress = 0.999;
          this.flowTourPaused = true;
          this.emitFlowState();
        }
      } else if (this.cameraTransitionActive) {
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.desiredCamPos.x,
          9.5,
          delta,
        );
        this.camera.position.y = THREE.MathUtils.damp(
          this.camera.position.y,
          this.desiredCamPos.y,
          9.5,
          delta,
        );
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.desiredCamPos.z,
          9.5,
          delta,
        );
        this.controls.target.x = THREE.MathUtils.damp(
          this.controls.target.x,
          this.desiredCamTarget.x,
          10.0,
          delta,
        );
        this.controls.target.y = THREE.MathUtils.damp(
          this.controls.target.y,
          this.desiredCamTarget.y,
          10.0,
          delta,
        );
        this.controls.target.z = THREE.MathUtils.damp(
          this.controls.target.z,
          this.desiredCamTarget.z,
          10.0,
          delta,
        );

        _targetPos.copy(this.camera.position);
        _targetLook.copy(this.controls.target);
        if (
          _targetPos.distanceTo(this.desiredCamPos) < 0.04 &&
          _targetLook.distanceTo(this.desiredCamTarget) < 0.04
        ) {
          this.cameraTransitionActive = false;
        }
      }
    }

    // Video-game WASD / Arrow Keys free-roam exploration
    if (!this.tourActive && this.pressedKeys.size > 0) {
      let fwd = 0;
      let right = 0;
      let vert = 0;
      if (this.pressedKeys.has('w') || this.pressedKeys.has('arrowup')) fwd += 1;
      if (this.pressedKeys.has('s') || this.pressedKeys.has('arrowdown')) fwd -= 1;
      if (this.pressedKeys.has('d') || this.pressedKeys.has('arrowright')) right += 1;
      if (this.pressedKeys.has('a') || this.pressedKeys.has('arrowleft')) right -= 1;
      if (this.pressedKeys.has('e')) vert += 1;
      if (this.pressedKeys.has('q')) vert -= 1;

      if (fwd !== 0 || right !== 0 || vert !== 0) {
        this.cameraTransitionActive = false;
        this.techEntryActive = false;
        if (this.flowTourActive && this.flowCameraFollow) {
          this.flowCameraFollow = false;
          this.emitFlowState();
        }
        const speed = (this.pressedKeys.has('shift') ? 19.0 : 9.2) * delta;
        this.camera.getWorldDirection(_moveForward);
        _moveForward.y = 0;
        if (_moveForward.lengthSq() > 0.0001) {
          _moveForward.normalize();
        } else {
          _moveForward.set(0, 0, -1);
        }
        _moveRight.crossVectors(_moveForward, _up).normalize();

        _moveDelta.set(0, 0, 0);
        if (fwd !== 0) _moveDelta.addScaledVector(_moveForward, fwd);
        if (right !== 0) _moveDelta.addScaledVector(_moveRight, right);
        if (_moveDelta.lengthSq() > 0.0001) _moveDelta.normalize();
        _moveDelta.multiplyScalar(speed);
        _moveDelta.y = vert * speed * 0.72;

        this.camera.position.add(_moveDelta);
        this.controls.target.add(_moveDelta);

        this.camera.position.x = THREE.MathUtils.clamp(this.camera.position.x, -85, 85);
        this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z, -85, 85);
        const minCamY = Math.max(
          0.55,
          groundHeightAt(this.camera.position.x, this.camera.position.z) + 0.45,
        );
        if (this.camera.position.y < minCamY) {
          const lift = minCamY - this.camera.position.y;
          this.camera.position.y = minCamY;
          this.controls.target.y += lift;
        }
      }
    }

    this.controls.update();

    // 2. Subtle Caribbean sea gentle wave ripples, shoreline surf foam, seabirds & golden motes
    if (this.waterNormalTex) {
      this.waterNormalTex.offset.x = (elapsed * 0.018) % 1;
      this.waterNormalTex.offset.y = (elapsed * 0.012) % 1;
    }
    if (this.waterCausticsTex) {
      this.waterCausticsTex.offset.x = (-elapsed * 0.014) % 1;
      this.waterCausticsTex.offset.y = (elapsed * 0.016) % 1;
    }
    if (this.waterBaseY) {
      const posAttr = this.waterMesh.geometry.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vz = posAttr.getZ(i);
        const wave =
          Math.sin(vx * 0.45 + elapsed * 1.4) * 0.055 +
          Math.cos(vz * 0.38 + elapsed * 1.1) * 0.04;
        posAttr.setY(i, this.waterBaseY[i] + wave);
      }
      posAttr.needsUpdate = true;
    }
    if (this.surfFoamMesh && this.surfFoamBaseX) {
      const fAttr = this.surfFoamMesh.geometry.attributes.position;
      for (let i = 0; i < fAttr.count; i++) {
        const fz = fAttr.getZ(i);
        const wash = Math.sin(elapsed * 1.35 + fz * 0.22) * 0.24;
        fAttr.setX(i, this.surfFoamBaseX[i] + wash);
      }
      fAttr.needsUpdate = true;
    }
    for (const gull of this.gulls) {
      const ang = elapsed * gull.speed + gull.phase;
      const gx = gull.centerX + Math.cos(ang) * gull.radius;
      const gz = gull.centerZ + Math.sin(ang) * gull.radius;
      gull.root.position.set(
        gx,
        gull.height + Math.sin(elapsed * 1.3 + gull.phase) * 0.35,
        gz,
      );
      gull.root.rotation.y = -ang + Math.PI;
      const flap = Math.sin(elapsed * 5.2 + gull.phase) * 0.32;
      gull.leftWing.rotation.z = flap;
      gull.rightWing.rotation.z = -flap;
    }
    if (this.motesPoints && this.motesBasePos) {
      const mAttr = this.motesPoints.geometry.attributes.position;
      for (let i = 0; i < mAttr.count; i++) {
        const bx = this.motesBasePos[i * 3];
        const by = this.motesBasePos[i * 3 + 1];
        const bz = this.motesBasePos[i * 3 + 2];
        mAttr.setXYZ(
          i,
          bx + Math.sin(elapsed * 0.45 + i * 0.7) * 0.35,
          by + Math.sin(elapsed * 0.72 + i * 1.1) * 0.22,
          bz + Math.cos(elapsed * 0.4 + i * 0.9) * 0.35,
        );
      }
      mAttr.needsUpdate = true;
    }

    // 3. Spin fans when Fase 1 · Circuit 4 (Tomas, Ventilación y Cargadores) is active
    if (this.simState.activeCircuits.C4) {
      for (const blades of this.fanBlades) {
        blades.rotation.z += delta * 14.0;
      }
    }

    // 4. Spin 1/2 HP water pump rotor when Fase 3 · Circuit 2 (Bomba) is active
    if (this.simState.activeCircuits.C2 && this.pumpRotor) {
      this.pumpRotor.rotation.x += delta * 11.0;
    }

    // 4b. Smoothly swing open/close enclosed technical room steel door + spin exhaust vent fan
    if (this.techDoorPivot) {
      this.techDoorAngle +=
        (this.techDoorTarget - this.techDoorAngle) * Math.min(1, delta * 5.5);
      this.techDoorPivot.rotation.y = this.techDoorAngle;
    }
    if (this.techExhaustRotor) {
      this.techExhaustRotor.rotation.x += delta * 6.5;
    }

    // 5. Animate harmonic energy flow orbs + 3D Sun Photon Rays & progressive current wavefront
    if ((this.simState.showEnergyFlow || this.flowTourActive) && this.flowOrbs) {
      if (!this.flowTourActive || !this.flowTourPaused) {
        this.flowPhaseClock += delta * this.flowSpeedMultiplier;
      }

      let flowStage = -1;
      let stageLocalT = 1;
      if (this.flowTourActive) {
        const starts = CubaguaSceneEngine.FLOW_STAGE_STARTS;
        const p = this.flowTourProgress;
        flowStage = this.getFlowStageForProgress(p);
        const span = Math.max(0.05, starts[flowStage + 1] - starts[flowStage]);
        stageLocalT = THREE.MathUtils.clamp((p - starts[flowStage]) / span, 0, 1);
      }

      // 5a. Sun emitter, harmonic corona flare rings, photon streams & panel shimmer
      const hasSunlight = this.simState.solarGenerationW > 20;
      const sunFilterOk =
        this.flowFilter === 'all' || this.flowFilter === 'solar_dc';
      const sunActive = sunFilterOk && hasSunlight;
      const solarIntensityFrac = hasSunlight
        ? Math.min(1, Math.max(0.28, this.simState.solarGenerationW / 1800))
        : 0;
      this.solarSunGroup.visible = sunActive;
      if (sunActive) {
        this.solarFlareRing1.rotation.z += delta * 0.65 * this.flowSpeedMultiplier;
        this.solarFlareRing2.rotation.z -= delta * 0.45 * this.flowSpeedMultiplier;
        const sunBreath = 1 + Math.sin(this.flowPhaseClock * 2.2) * 0.035;
        this.solarSunGroup.scale.setScalar(sunBreath);

        const sunPulse =
          (0.24 + Math.sin(this.flowPhaseClock * 2.4) * 0.07) *
          (0.6 + 0.4 * solarIntensityFrac);
        const sunSpotlight = this.flowTourActive && flowStage === 0;
        this.solarCoronaMat.opacity = THREE.MathUtils.damp(
          this.solarCoronaMat.opacity,
          sunSpotlight ? 0.54 : sunPulse,
          6.0,
          delta,
        );

        const photonReach = sunSpotlight
          ? Math.min(1, stageLocalT * 1.35)
          : 1.0;

        let pIdx = 0;
        for (const rPath of this.solarRayPaths) {
          rPath.tube.visible = true;
          const targetRayOpacity =
            (sunSpotlight ? 0.58 : this.flowTourActive ? 0.3 : 0.2) *
            (0.55 + 0.45 * solarIntensityFrac);
          rPath.tubeMat.opacity = THREE.MathUtils.damp(
            rPath.tubeMat.opacity,
            targetRayOpacity,
            6.0,
            delta,
          );

          for (let i = 0; i < rPath.count; i++) {
            const rawT =
              (this.flowPhaseClock *
                (sunSpotlight ? 0.45 : 0.22 + solarIntensityFrac * 0.14) +
                i / rPath.count +
                rPath.phaseOffset) %
              1;
            if (rawT > photonReach) {
              _dummy.scale.setScalar(0.0001);
              _dummy.position.set(0, -50, 0);
            } else {
              const edgeFade = Math.min(1, rawT * 9.0, (1 - rawT) * 9.0);
              const tipFade =
                photonReach < 0.995
                  ? THREE.MathUtils.clamp((photonReach - rawT) * 12, 0, 1)
                  : 1;
              const pScale =
                (sunSpotlight ? 1.2 : 0.85) * edgeFade * tipFade;
              rPath.curve.getPointAt(rawT, _v3);
              _dummy.position.copy(_v3);
              _dummy.rotation.set(
                this.flowPhaseClock * 1.9,
                this.flowPhaseClock * 1.4,
                0,
              );
              _dummy.scale.setScalar(Math.max(0.0001, pScale));
            }
            _dummy.updateMatrix();
            this.solarPhotonOrbs.setMatrixAt(pIdx, _dummy.matrix);
            _color.set(sunSpotlight ? '#FEF08A' : '#FBBF24');
            this.solarPhotonOrbs.setColorAt(pIdx, _color);
            pIdx++;
          }
        }
        this.solarPhotonOrbs.instanceMatrix.needsUpdate = true;
        if (this.solarPhotonOrbs.instanceColor) {
          this.solarPhotonOrbs.instanceColor.needsUpdate = true;
        }
      } else {
        for (const rPath of this.solarRayPaths) {
          rPath.tube.visible = false;
          rPath.tubeMat.opacity = 0;
        }
        if (this.solarPhotonOrbs) {
          for (let i = 0; i < this.totalSolarPhotons; i++) {
            _dummy.scale.setScalar(0.0001);
            _dummy.position.set(0, -50, 0);
            _dummy.updateMatrix();
            this.solarPhotonOrbs.setMatrixAt(i, _dummy.matrix);
          }
          this.solarPhotonOrbs.instanceMatrix.needsUpdate = true;
        }
      }

      if (this.solarPanelGlowMat && this.solarPanelGlowMesh) {
        let targetPanelGlow = 0;
        if (hasSunlight) {
          if (this.flowTourActive && flowStage === 0) {
            const hitFrac = Math.max(0, (stageLocalT - 0.3) / 0.7);
            targetPanelGlow =
              hitFrac * (0.24 + Math.sin(this.flowPhaseClock * 5.2) * 0.05);
            this.solarPanelGlowMat.color.set('#FDE047');
          } else if (this.flowTourActive && flowStage === 1) {
            targetPanelGlow = 0.18 + Math.sin(this.flowPhaseClock * 4.5) * 0.04;
            this.solarPanelGlowMat.color.set('#FB7185');
          } else if (sunActive) {
            targetPanelGlow = 0.06 * solarIntensityFrac;
            this.solarPanelGlowMat.color.set('#FCD34D');
          }
        }
        this.solarPanelGlowMat.opacity = THREE.MathUtils.damp(
          this.solarPanelGlowMat.opacity,
          targetPanelGlow,
          6.0,
          delta,
        );
      }

      // 5b. Harmonic Conduit Paths & Smooth Wave-Scaled Traveling Current Pulses
      let idx = 0;
      const pvRate = Math.min(1.6, this.simState.solarGenerationW / 1800);
      let headPlaced = false;

      for (const path of this.flowPaths) {
        let active = true;
        let speed = 0.25;
        let hex = '#10B981';
        let maxCurveReach = 1.0;
        let orbScale = 1.0;
        let isSpotlightPath = false;

        if (path.category === 'pv') {
          active = hasSunlight && (!this.flowTourActive || flowStage >= 1);
          speed = 0.15 + pvRate * 0.22;
          hex = '#FF6B6B';
          if (this.flowTourActive) {
            isSpotlightPath = flowStage === 1 && hasSunlight;
            if (flowStage === 1) {
              maxCurveReach = Math.min(1, stageLocalT * 1.35);
              speed = 0.32;
            }
          }
        } else if (path.category === 'pe') {
          active = this.flowTourActive
            ? flowStage >= 6
            : hasSunlight || this.simState.instantLoadW > 10;
          speed = 0.23;
          hex = '#22C55E';
          if (this.flowTourActive) {
            isSpotlightPath = flowStage === 6;
            if (flowStage === 6) {
              maxCurveReach = Math.min(1, stageLocalT * 1.38);
              speed = 0.32;
            }
          }
        } else if (path.category === 'bat') {
          active = this.flowTourActive
            ? flowStage >= 2
            : this.simState.solarGenerationW > 20 ||
              this.simState.instantLoadW > 40;
          speed = 0.28;
          hex = '#C084FC';
          if (this.flowTourActive) {
            isSpotlightPath = flowStage === 2 || flowStage === 3;
            if (flowStage === 2) {
              maxCurveReach = Math.min(0.42, stageLocalT * 0.65);
            } else if (flowStage === 3) {
              maxCurveReach = THREE.MathUtils.lerp(
                0.42,
                1.0,
                Math.min(1, stageLocalT * 1.35),
              );
              speed = 0.34;
            }
          }
        } else if (path.category === 'acMain') {
          active = this.flowTourActive
            ? flowStage >= 4
            : this.simState.activeCircuits.C1 ||
              this.simState.activeCircuits.C2 ||
              this.simState.activeCircuits.C3 ||
              this.simState.activeCircuits.C4;
          speed = 0.32;
          hex = '#7DD3FC';
          if (this.flowTourActive) {
            isSpotlightPath = flowStage === 4;
            if (flowStage === 4) {
              maxCurveReach = Math.min(1, stageLocalT * 1.4);
              speed = 0.36;
            }
          }
        } else {
          active = this.flowTourActive
            ? flowStage >= 5 && this.simState.activeCircuits[path.category]
            : this.simState.activeCircuits[path.category];
          speed = 0.3;
          hex =
            path.category === 'C1'
              ? '#22D3EE'
              : path.category === 'C2'
                ? '#3B82F6'
                : path.category === 'C3'
                  ? '#FBBF24'
                  : '#F59E0B';
          if (this.flowTourActive) {
            isSpotlightPath = flowStage === 5;
            if (flowStage === 5) {
              maxCurveReach = Math.min(1, stageLocalT * 1.35);
              speed = 0.36;
            }
          }
        }

        // Apply interactive Flow Subsystem Filter ('all' | 'solar_dc' | 'ac_loads' | 'ground')
        const matchesFilter =
          this.flowFilter === 'all' ||
          (this.flowFilter === 'solar_dc' &&
            (path.category === 'pv' || path.category === 'bat')) ||
          (this.flowFilter === 'ac_loads' &&
            (path.category === 'acMain' ||
              path.category === 'C1' ||
              path.category === 'C2' ||
              path.category === 'C3' ||
              path.category === 'C4')) ||
          (this.flowFilter === 'ground' && path.category === 'pe');

        if (!matchesFilter) {
          active = false;
        }

        // Harmonic smoothed tube opacity & breathing emissive glow
        const waveGlow =
          0.11 * Math.sin(this.flowPhaseClock * 2.8 - path.phaseOffset * 5.2);
        let targetOpacity = active ? 0.86 : 0.14;
        let targetEmissive = active ? 0.34 + waveGlow : 0.02;

        if (this.flowTourActive) {
          if (!active) {
            targetOpacity = 0.06;
            targetEmissive = 0.01;
          } else if (isSpotlightPath) {
            targetOpacity = 1.0;
            targetEmissive = 0.95 + waveGlow * 1.5;
            orbScale = 1.32;
          } else {
            targetOpacity = 0.28;
            targetEmissive = 0.14 + waveGlow * 0.4;
            orbScale = 0.68;
          }

          if (active && isSpotlightPath && !headPlaced && maxCurveReach < 0.995) {
            path.curve.getPointAt(Math.max(0.01, maxCurveReach), _v3);
            this.flowHeadOrbMesh.position.copy(_v3);
            this.flowHeadOrbMat.color.set(hex);
            const pulseS = 0.92 + 0.16 * Math.sin(this.flowPhaseClock * 6.0);
            this.flowHeadOrbMesh.scale.setScalar(pulseS);
            this.flowHeadOrbMesh.visible = true;
            headPlaced = true;
          }
        } else {
          orbScale = active ? 1.0 : 0.0001;
        }

        path.tubeMat.opacity = THREE.MathUtils.damp(
          path.tubeMat.opacity,
          targetOpacity,
          6.0,
          delta,
        );
        path.tubeMat.emissiveIntensity = THREE.MathUtils.damp(
          path.tubeMat.emissiveIntensity,
          targetEmissive,
          6.0,
          delta,
        );

        _color.set(hex);

        for (let i = 0; i < path.count; i++) {
          if (!active) {
            _dummy.scale.setScalar(0.0001);
            _dummy.position.set(0, -50, 0);
          } else {
            const rawT =
              (this.flowPhaseClock * speed + i / path.count + path.phaseOffset) %
              1;
            if (rawT > maxCurveReach) {
              _dummy.scale.setScalar(0.0001);
              _dummy.position.set(0, -50, 0);
            } else {
              // Smooth entry/exit fade & harmonic traveling pulse
              const edgeFade = Math.min(1, rawT * 11.0, (1 - rawT) * 11.0);
              const tipFade =
                maxCurveReach < 0.995
                  ? THREE.MathUtils.clamp((maxCurveReach - rawT) * 14, 0, 1)
                  : 1;
              const harmonicPulse =
                0.94 +
                0.11 * Math.sin(this.flowPhaseClock * 3.6 + rawT * 6.283);
              const finalScale = Math.max(
                0.0001,
                orbScale * edgeFade * tipFade * harmonicPulse,
              );
              path.curve.getPointAt(rawT, _v3);
              _dummy.position.copy(_v3);
              _dummy.quaternion.identity();
              _dummy.scale.setScalar(finalScale);
            }
          }
          _dummy.updateMatrix();
          this.flowOrbs.setMatrixAt(idx, _dummy.matrix);
          this.flowOrbs.setColorAt(idx, _color);
          idx++;
        }
      }

      if (!headPlaced) {
        this.flowHeadOrbMesh.visible = false;
      }

      this.flowOrbs.instanceMatrix.needsUpdate = true;
      if (this.flowOrbs.instanceColor) {
        this.flowOrbs.instanceColor.needsUpdate = true;
      }
    }

    // 6. Keep 3D holographic telemetry plaques razor-sharp & animate volumetric emitter rings
    if (this.simState.showHolograms && this.hologramPlaques.length > 0) {
      for (const plaque of this.hologramPlaques) {
        plaque.quaternion.copy(this.camera.quaternion);
        const baseY = plaque.userData.baseY as number | undefined;
        const phase = (plaque.userData.phase as number | undefined) ?? 0;
        const isSelected =
          this.selectedHotspotId !== null &&
          plaque.userData.hotspotId === this.selectedHotspotId;
        const isHovered =
          !isSelected &&
          this.hoveredHotspotId !== null &&
          plaque.userData.hotspotId === this.hoveredHotspotId;
        const targetScale = isSelected
          ? 1.15
          : isHovered
            ? 1.06
            : this.selectedHotspotId
              ? 0.94
              : 1.0;
        plaque.scale.lerp(_v3.set(targetScale, targetScale, 1), 0.16);
        const mat = plaque.material as THREE.MeshBasicMaterial;
        mat.opacity = isSelected
          ? 1.0
          : isHovered
            ? 0.99
            : this.selectedHotspotId
              ? 0.85
              : 0.98;
        if (baseY !== undefined) {
          const reliefLift = isSelected ? 0.22 : isHovered ? 0.08 : 0;
          plaque.position.y =
            baseY + Math.sin(elapsed * 1.45 + phase) * 0.045 + reliefLift;
        }
      }
      for (let i = 0; i < this.hologramSpinRings.length; i++) {
        this.hologramSpinRings[i].rotation.y +=
          delta * (i % 2 === 0 ? 0.95 : -1.35);
      }
      for (let i = 0; i < this.hologramBeams.length; i++) {
        const b = this.hologramBeams[i];
        const bMat = b.material as THREE.MeshBasicMaterial;
        const ph = (b.userData.phase as number | undefined) ?? 0;
        bMat.opacity = 0.2 + Math.sin(elapsed * 2.6 + ph) * 0.05;
      }
    }

    // 7. Physical 3D relief lift when solar pergola is selected + springy selection beacon
    if (this.pergolaArrayGroup) {
      const pergolaSelected = this.selectedHotspotId === 'pergola';
      const pergolaHovered =
        !pergolaSelected && this.hoveredHotspotId === 'pergola';
      const targetPergolaY =
        3.04 + (pergolaSelected ? 0.15 : pergolaHovered ? 0.05 : 0);
      const targetPergolaScale = pergolaSelected ? 1.028 : pergolaHovered ? 1.01 : 1.0;
      this.pergolaArrayGroup.position.y = THREE.MathUtils.damp(
        this.pergolaArrayGroup.position.y,
        targetPergolaY,
        9.0,
        delta,
      );
      const nextScale = THREE.MathUtils.damp(
        this.pergolaArrayGroup.scale.x,
        targetPergolaScale,
        9.0,
        delta,
      );
      this.pergolaArrayGroup.scale.setScalar(nextScale);
    }

    if (this.selectionBeaconGroup.visible) {
      this.selectionSpring = THREE.MathUtils.damp(
        this.selectionSpring,
        1,
        10.0,
        delta,
      );
      const popScale = THREE.MathUtils.lerp(0.93, 1.015, this.selectionSpring);
      const reliefFloat =
        this.selectionSpring * 0.08 + Math.sin(elapsed * 2.4) * 0.022;
      this.selectionBeaconGroup.scale.setScalar(popScale);
      this.selectionBeaconGroup.position.set(
        this.selectionBasePos.x,
        this.selectionBasePos.y + reliefFloat,
        this.selectionBasePos.z,
      );
      if (this.selectionRingMesh) {
        const pulse = 0.6 + Math.sin(elapsed * 3.4) * 0.22;
        (this.selectionRingMesh.material as THREE.MeshBasicMaterial).opacity =
          pulse * this.selectionSpring;
      }
      if (this.selectionPadMesh) {
        (this.selectionPadMesh.material as THREE.MeshBasicMaterial).opacity =
          (0.14 + Math.sin(elapsed * 2.8) * 0.04) * this.selectionSpring;
      }
    }

    if (this.hoverRingMesh && this.hoverRingMesh.visible) {
      (this.hoverRingMesh.material as THREE.MeshBasicMaterial).opacity =
        0.34 + Math.sin(elapsed * 4.2) * 0.12;
    }

    const gl = this.renderer.getContext();
    if (gl.isContextLost()) {
      this.contextLost = true;
      return;
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (this.disposed || this.paused || this.contextLost || gl.isContextLost()) {
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed || this.paused || this.contextLost || gl.isContextLost()) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.controls.dispose();

    for (const g of this.disposableGeometries) g.dispose();
    for (const m of this.disposableMaterials) m.dispose();
    for (const t of this.disposableTextures) t.dispose();

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}

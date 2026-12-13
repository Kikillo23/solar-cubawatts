import { useEffect, useRef, useState } from 'react';
import {
  BatteryCharging,
  ChevronDown,
  ChevronUp,
  Compass,
  DoorOpen,
  Eye,
  Layers,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Settings2,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  Sun,
  Users,
  Video,
  X,
  Zap,
} from 'lucide-react';
import {
  PHASE_ORDER,
  PHASES_META,
  SCENE_HOTSPOTS,
} from '../data/cubawattsBaseline';
import { CubaguaSceneEngine } from '../scene/CubaguaSceneEngine';
import {
  CameraPresetId,
  CircuitId,
  OperationalPhaseId,
  ScenePresentationMode,
  SizingSummary,
} from '../types/solar';

interface Viewport3DProps {
  sizing: SizingSummary;
  hourOfDay: number;
  onChangeHour: (h: number) => void;
  presentationMode: ScenePresentationMode;
  onTogglePresentationMode?: () => void;
  showEnergyFlow: boolean;
  onToggleEnergyFlow: () => void;
  supplyDayMode: boolean;
  onToggleSupplyDay: () => void;
  activeCircuits: Record<CircuitId, boolean>;
  activePhases: Record<OperationalPhaseId, boolean>;
  onTogglePhase: (pid: OperationalPhaseId) => void;
  panelCountPreview: number;
  onOpenBudget: () => void;
  embedded?: boolean;
}

// Concise, jury-ready camera presets aligned with the narrative flow
const CAMERA_LABELS: Array<{
  id: CameraPresetId;
  label: string;
  hotspotId?: string;
}> = [
  { id: 'overview', label: 'Vista General' },
  { id: 'pergola', label: 'Techo Solar', hotspotId: 'pergola' },
  { id: 'cabinet', label: 'Sala Técnica', hotspotId: 'cabinet' },
  { id: 'breakerPanel', label: 'Tablero 3C', hotspotId: 'breakerPanel' },
  { id: 'roomCold', label: 'Interior Casa', hotspotId: 'roomCold' },
  { id: 'dock', label: 'Muelle y Algas', hotspotId: 'dock' },
  { id: 'satellite', label: 'Satélite' },
];

const BOAT_TOUR_NARRATIVES = [
  {
    chapter: '01 / 06 · Emplazamiento Satelital',
    title: 'Isla de Cubagua · Zona Protegida ABRAE',
    description:
      'Estación Casa UDO y granja de algas aisladas de la red continental: autogeneración limpia sin vaciados de concreto.',
  },
  {
    chapter: '02 / 06 · Aproximación Costera',
    title: 'Acceso Marítimo desde Isla de Margarita',
    description:
      'La energía solar elimina comprar gasolina/diésel a $0,50/L en Margarita y cruzar bidones en lancha cada mes.',
  },
  {
    chapter: '03 / 06 · Granja Kappaphycus alvarezii',
    title: '5 Parcelas de Kappaphycus (Ciclo 45 días)',
    description:
      'Electricidad 24/7 habilita condiciones óptimas para que más personas permanezcan y multipliquen la cosecha de carragenina.',
  },
  {
    chapter: '04 / 06 · Impacto Social en Puerto',
    title: 'Muelle en L · Balizas LED + Estación USB 10p',
    description:
      'Circuito 1 alimenta seguridad nocturna y carga gratuita para pescadores artesanales y cultivadores de algas.',
  },
  {
    chapter: '05 / 06 · Núcleo Fotovoltaico',
    title: 'Techo Galvalume 6×529 W (3S2P) + Sala Técnica 5 kW',
    description:
      '6 paneles 700 W STC en 3S2P (15,87 kWh/día a 5 HSP), inversor 5 kW (req. 4,99 kW) y 2 baterías LiFePO4 48 V / 200 Ah (36 h).',
  },
  {
    chapter: '06 / 06 · Selectividad en 3 Circuitos',
    title: 'Cto. 1 Lum/Tomas · Cto. 2 Nevera 24 h · Cto. 3 Bomba',
    description:
      'Nevera 24 h y bomba 1/2 HP operan en breakers independientes con 36 h de respaldo para cadena de frío, agua y descanso.',
  },
];

const CURRENT_FLOW_NARRATIVES = [
  {
    shortLabel: '01 Sol',
    colorHex: '#FBBF24',
    chapter: 'Etapa 01 / 07 · Recurso Solar (5 HSP Cubagua)',
    title: 'Sol → 6 Paneles 700 W STC en 3S2P (529 W NOCT)',
    description:
      'Cosecha de 15,87 kWh/día (155% de la demanda de 10,24 kWh/d) sobre techo Galvalume en matriz 3×2 (3S2P) con AISI 316.',
  },
  {
    shortLabel: '02 DC PV',
    colorHex: '#EF4444',
    chapter: 'Etapa 02 / 07 · Corriente Continua 3S2P (113,4 Vmp / 136,2 Voc)',
    title: 'Arreglo 3S2P (4,20 kWp) → Combinadora IP65 (gPV 20 A + SPD DC 1000 V)',
    description:
      '28,0 A Imp / 29,82 A Isc por cable solar H1Z2Z2-K 6 mm² hacia fusibles gPV 20 A, seccionador 40 A y SPD DC Tipo II.',
  },
  {
    shortLabel: '03 MPPT',
    colorHex: '#F43F5E',
    chapter: 'Etapa 03 / 07 · Breaker DC 63 A + SPD DC 150 V → MPPT 100 A',
    title: 'Protección DC + MPPT 100 A / 150 V (Cap. 18 paneles · 0 sobrantes)',
    description:
      'Entra al gabinete DC (breaker 63 A + SPD DC 150 V) y al MPPT 100 A (6 arreglos × 3 strings = 18 máx., 12 libres · 0 ext.).',
  },
  {
    shortLabel: '04 Bat 48V',
    colorHex: '#A855F7',
    chapter: 'Etapa 04 / 07 · Breaker 125 A + MCCB 125 A ↔ Rack Doble 48 V',
    title: '2 × Baterías Rack LiFePO4 48 V / 200 Ah (19,20 kWh · 36 h)',
    description:
      '15,36 kWh útiles (80% DoD · 36 h de respaldo para nevera 24 h) en paralelo 1S2P con MCCB 125 A en cable AWG 2/0.',
  },
  {
    shortLabel: '05 Inversor',
    colorHex: '#38BDF8',
    chapter: 'Etapa 05 / 07 · Inversión DC → Tablero AC (Main 50 A + SPD AC II)',
    title: 'Inversor SPI 5 kW → Main 50 A + GFCI 30 mA + SPD AC 120 V',
    description:
      'Absorbe 3.495 W pico (×4, holgura 4,29× sobre 15 kW) hacia el tablero AC con Main 50 A, diferencial GFCI y SPD AC Tipo II.',
  },
  {
    shortLabel: '06 3 Ctos.',
    colorHex: '#06B6D4',
    chapter: 'Etapa 06 / 07 · Vista Interior Transparente · 3 Circuitos Claros',
    title: 'Cto. 2 Nevera · Cto. 3 Bomba 1/2 HP · Cto. 1 Casa y Muelle USB',
    description:
      'Paredes en corte transparente: Turquesa directo a la Nevera, Azul al Guardamotor/Bomba, Ámbar a LEDs y Naranja a Comms/Vent/USB.',
  },
  {
    shortLabel: '07 Tierra',
    colorHex: '#22C55E',
    chapter: 'Etapa 07 / 07 · Seguridad COVENIN 200 (< 5 Ω)',
    title: 'Puesta a Tierra Copperweld enlazando los 3 SPDs y Equipos',
    description:
      'Red verde AWG 6 conecta marcos solares, SPD PV 1000 V, SPD DC 150 V y SPD AC 120 V con las barras Copperweld.',
  },
];

function formatHour(h: number): string {
  const hrs = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  const hh = String(hrs).padStart(2, '0');
  const mm = String(mins === 60 ? 0 : mins).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function Viewport3D({
  sizing,
  hourOfDay,
  onChangeHour,
  presentationMode,
  onTogglePresentationMode,
  showEnergyFlow,
  onToggleEnergyFlow,
  supplyDayMode,
  onToggleSupplyDay,
  activeCircuits,
  activePhases,
  onTogglePhase,
  panelCountPreview,
  onOpenBudget: _onOpenBudget,
  embedded = false,
}: Viewport3DProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CubaguaSceneEngine | null>(null);
  const [shouldInit3D, setShouldInit3D] = useState(!embedded);
  const [isVisible, setIsVisible] = useState(!embedded);

  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [phasesTrayOpen, setPhasesTrayOpen] = useState(false);
  const [optionsTrayOpen, setOptionsTrayOpen] = useState(false);
  const [roomsCutaway, setRoomsCutaway] = useState(false);
  const [techRoomOpen, setTechRoomOpen] = useState(false);
  const [showHolograms, setShowHolograms] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(
    null,
  );
  const [tourActive, setTourActive] = useState(false);
  const [tourStage, setTourStage] = useState(0);
  const [flowActive, setFlowActive] = useState(false);
  const [flowPaused, setFlowPaused] = useState(false);
  const [flowStage, setFlowStage] = useState(0);
  const [flowProgress, setFlowProgress] = useState(0);
  const [flowCameraFollow, setFlowCameraFollow] = useState(true);
  const [flowSpeed, setFlowSpeed] = useState<number>(1.0);
  const [flowLoop, setFlowLoop] = useState(false);
  const [flowFilter, setFlowFilter] = useState<
    'all' | 'solar_dc' | 'ac_loads' | 'ground'
  >('all');
  const [webglError, setWebglError] = useState(false);

  // Defer WebGL initialization until the 3D section approaches viewport and pause when off-screen
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldInit3D(true);
      setIsVisible(true);
      return;
    }

    const initObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldInit3D(true);
          initObserver.disconnect();
        }
      },
      { rootMargin: '700px 0px' },
    );
    initObserver.observe(el);

    const visibilityObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsVisible(entry.isIntersecting);
        }
      },
      { rootMargin: '120px 0px' },
    );
    visibilityObserver.observe(el);

    return () => {
      initObserver.disconnect();
      visibilityObserver.disconnect();
    };
  }, []);

  // Initialize Three.js engine once inside isolated mountRef when needed
  useEffect(() => {
    if (!shouldInit3D) return;
    const container = mountRef.current;
    if (!container) return;

    try {
      const engine = new CubaguaSceneEngine(
        container,
        {
          hourOfDay,
          presentationMode,
          showEnergyFlow,
          showHolograms,
          roomsCutaway,
          solarGenerationW: sizing.instantSolarGenerationW,
          instantLoadW: sizing.instantLoadW,
          batterySocPct: sizing.estimatedSocPct,
          activeCircuits,
          panelCountPreview,
        },
        (hotspotId) => {
          setSelectedHotspotId(hotspotId);
          const hs = SCENE_HOTSPOTS[hotspotId];
          if (hs) {
            setActivePreset(hs.cameraPreset);
            if (
              hs.cameraPreset === 'cabinet' ||
              hs.cameraPreset === 'protection' ||
              hs.cameraPreset === 'breakerPanel'
            ) {
              setTechRoomOpen(true);
            }
          }
        },
        (active, stageIdx) => {
          setTourActive(active);
          if (stageIdx >= 0) {
            setTourStage(stageIdx);
          }
        },
        (active, paused, stageIdx, progress, camFollow) => {
          setFlowActive(active);
          setFlowPaused(paused);
          setFlowProgress(progress);
          setFlowCameraFollow(camFollow);
          if (stageIdx >= 0) {
            setFlowStage(stageIdx);
          }
        },
      );
      engine.setPaused(!isVisible || document.hidden);
      engineRef.current = engine;
    } catch {
      setWebglError(true);
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldInit3D]);

  // Pause 3D render loop when scrolled off-screen or browser tab is hidden
  useEffect(() => {
    const syncPaused = () => {
      engineRef.current?.setPaused(!isVisible || document.hidden);
    };
    syncPaused();
    document.addEventListener('visibilitychange', syncPaused);
    return () => document.removeEventListener('visibilitychange', syncPaused);
  }, [isVisible]);

  // Push reactive simulation changes into the live WebGL scene without remounting
  useEffect(() => {
    engineRef.current?.applySimulationState({
      hourOfDay,
      presentationMode,
      showEnergyFlow,
      showHolograms,
      roomsCutaway,
      solarGenerationW: sizing.instantSolarGenerationW,
      instantLoadW: sizing.instantLoadW,
      batterySocPct: sizing.estimatedSocPct,
      activeCircuits,
      panelCountPreview,
    });
  }, [
    hourOfDay,
    presentationMode,
    showEnergyFlow,
    showHolograms,
    roomsCutaway,
    sizing.instantSolarGenerationW,
    sizing.instantLoadW,
    sizing.estimatedSocPct,
    activeCircuits,
    panelCountPreview,
  ]);

  // Highlight active element inside the 3D maqueta whenever selection changes
  useEffect(() => {
    engineRef.current?.setSelectedHotspot(selectedHotspotId);
  }, [selectedHotspotId]);

  // Keyboard shortcut 'H' for Zen / Collapse Dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'h' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectCamera = (
    preset: CameraPresetId,
    hotspotId?: string,
  ) => {
    setActivePreset(preset);
    setSelectedHotspotId(hotspotId ?? null);
    setPhasesTrayOpen(false);
    setOptionsTrayOpen(false);
    if (
      preset === 'roomCold' ||
      preset === 'roomDorms' ||
      preset === 'roomComms'
    ) {
      setRoomsCutaway(true);
    } else if (preset === 'overview' || preset === 'pergola' || preset === 'dock') {
      setRoomsCutaway(false);
    }
    if (
      preset === 'cabinet' ||
      preset === 'protection' ||
      preset === 'breakerPanel'
    ) {
      setTechRoomOpen(true);
    }
    engineRef.current?.setCameraPreset(preset);
  };

  const handleToggleBoatTour = () => {
    setPhasesTrayOpen(false);
    setOptionsTrayOpen(false);
    if (tourActive) {
      engineRef.current?.stopBoatTour();
    } else {
      setSelectedHotspotId(null);
      engineRef.current?.startBoatTour();
    }
  };

  const handleToggleTechRoom = () => {
    const next = !techRoomOpen;
    setTechRoomOpen(next);
    if (
      !next &&
      (selectedHotspotId === 'cabinet' ||
        selectedHotspotId === 'protection' ||
        selectedHotspotId === 'breakerPanel')
    ) {
      setSelectedHotspotId(null);
    }
    engineRef.current?.setTechRoomOpen(next);
  };

  const ensureDayFlowReady = () => {
    if (hourOfDay < 7.0 || hourOfDay > 17.0) {
      onChangeHour(13.0);
    }
    if (!showEnergyFlow) {
      onToggleEnergyFlow();
    }
  };

  const handlePlayOrPauseCurrentFlow = () => {
    setPhasesTrayOpen(false);
    setOptionsTrayOpen(false);
    if (flowActive) {
      if (flowProgress >= 0.99) {
        engineRef.current?.startCurrentFlowAnimation(0);
      } else {
        engineRef.current?.togglePauseCurrentFlow();
      }
      return;
    }
    setSelectedHotspotId(null);
    ensureDayFlowReady();
    engineRef.current?.startCurrentFlowAnimation(0);
  };

  const handleStopCurrentFlow = () => {
    engineRef.current?.stopCurrentFlowAnimation();
  };

  const handleJumpFlowStage = (stageIdx: number) => {
    ensureDayFlowReady();
    engineRef.current?.jumpToFlowStage(stageIdx);
  };

  const handleStepFlowStage = (dir: -1 | 1) => {
    ensureDayFlowReady();
    engineRef.current?.stepFlowStage(dir);
  };

  const handleScrubFlowProgress = (p: number) => {
    ensureDayFlowReady();
    engineRef.current?.setFlowProgress(p);
  };

  const handleChangeFlowSpeed = (spd: number) => {
    setFlowSpeed(spd);
    engineRef.current?.setFlowSpeed(spd);
  };

  const handleToggleFlowCameraFollow = () => {
    const next = !flowCameraFollow;
    setFlowCameraFollow(next);
    engineRef.current?.setFlowCameraFollow(next);
  };

  const handleToggleFlowLoop = () => {
    const next = !flowLoop;
    setFlowLoop(next);
    engineRef.current?.setFlowLoop(next);
  };

  const handleChangeFlowFilter = (
    nextFilter: 'all' | 'solar_dc' | 'ac_loads' | 'ground',
  ) => {
    setFlowFilter(nextFilter);
    engineRef.current?.setFlowFilter(nextFilter);
  };

  const selectedHotspot = selectedHotspotId
    ? SCENE_HOTSPOTS[selectedHotspotId]
    : null;

  const activeNarrative =
    BOAT_TOUR_NARRATIVES[tourStage] ?? BOAT_TOUR_NARRATIVES[0];
  const activeFlowNarrative =
    CURRENT_FLOW_NARRATIVES[flowStage] ?? CURRENT_FLOW_NARRATIVES[0];

  const activePhasesCount = PHASE_ORDER.filter((pid) => activePhases[pid]).length;
  const isGuidedMode = flowActive || tourActive;

  return (
    <div
      ref={rootRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 w-screen h-screen flex flex-col lg:flex-row overflow-hidden bg-[#071A2C]'
          : embedded
            ? 'w-full h-[calc(100vh-148px)] min-h-[480px] max-h-[820px] flex flex-col lg:flex-row overflow-hidden bg-[#071A2C] rounded-xl border border-[#38BDF8]/25 shadow-xl'
            : 'w-full h-[calc(100vh-64px)] flex flex-col lg:flex-row overflow-hidden bg-[#071A2C]'
      }
    >
      {/* Unobstructed 3D Maqueta Canvas + Streamlined Presentation HUD */}
      <div className="relative flex-1 min-w-0 min-h-[240px] overflow-hidden bg-[#DCE8EC]">
        <div ref={mountRef} className="w-full h-full" />

        {webglError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#F5EFE4] p-6">
            <div className="max-w-md bg-[#FFFDF9] border border-[#0284C7]/20 rounded-xl p-6 text-center shadow-sm">
              <h2 className="font-display text-2xl font-semibold text-[#0B2239] mb-2">
                Vista 3D no disponible en este dispositivo
              </h2>
              <p className="text-sm text-[#3D566E]">
                El contexto WebGL no pudo inicializarse. Puede navegar por todos
                los ejes técnicos, de impacto y ROI en las secciones superiores.
              </p>
            </div>
          </div>
        )}

        {/* Top Single-Line Telemetry Pill + Fullscreen / Maqueta Switch */}
        <div className="absolute top-2.5 left-2.5 right-2.5 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 bg-[#071A2C]/92 backdrop-blur-xs border border-[#EED9B7]/20 rounded-lg px-3 py-1.5 shadow-md pointer-events-auto text-[#FAF7F2]">
            <span className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#EED9B7]">
              Cubagua 3D
            </span>
            <span className="text-white/20" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-xs font-mono-data tabular-nums">
              {sizing.instantSolarGenerationW > 0 ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#FBBF24]" />
                  <span>{sizing.instantSolarGenerationW} W</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#93C5FD]" />
                  <span className="text-[#BAE6FD]">0 W · Noche</span>
                </>
              )}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-mono-data tabular-nums">
              <Zap className="w-3.5 h-3.5 text-[#38BDF8]" />
              {sizing.instantLoadW} W
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-mono-data tabular-nums">
              <BatteryCharging className="w-3.5 h-3.5 text-[#8AD4B7]" />
              {sizing.estimatedSocPct}%
            </span>
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            {onTogglePresentationMode && (
              <button
                type="button"
                onClick={onTogglePresentationMode}
                className="px-2.5 py-1.5 text-[11px] font-medium rounded-lg bg-[#071A2C]/92 border border-[#EED9B7]/20 text-[#FAF7F2] hover:bg-[#0D273F] shadow-md cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                {presentationMode === 'maquette' ? 'Entorno Cubagua' : 'Modo Maqueta'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              title={
                isFullscreen
                  ? 'Salir de pantalla completa'
                  : 'Expandir maqueta a pantalla completa'
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg bg-[#071A2C]/92 border border-[#EED9B7]/20 text-[#EED9B7] hover:text-[#FAF7F2] hover:bg-[#0D273F] shadow-md cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Reducir</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Pantalla completa</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Guided 6-Stage Coastal Tour Console (Bottom-anchored so 3D center is 100% open) */}
        {tourActive && (
          <div className="animate-panel-relief absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(620px,94%)] bg-[#071A2C]/95 backdrop-blur-sm border border-[#38BDF8]/35 rounded-xl px-4 py-3 text-[#FAF7F2]">
            <div className="flex items-start justify-between gap-3">
              <div key={tourStage} className="animate-text-stack min-w-0">
                <div className="text-[10px] font-mono-data font-semibold uppercase tracking-[0.12em] text-[#7DD3FC]">
                  {activeNarrative.chapter}
                </div>
                <h3 className="font-display text-lg font-semibold text-[#FAF7F2] leading-snug mt-0.5">
                  {activeNarrative.title}
                </h3>
                <p className="text-xs text-[#CBD5DD] mt-0.5 leading-relaxed">
                  {activeNarrative.description}
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleBoatTour}
                className="px-2.5 py-1 text-xs font-medium rounded-md border border-[#DED1BE]/30 text-[#EED9B7] hover:text-[#FAF7F2] shrink-0 cursor-pointer"
              >
                Salir
              </button>
            </div>
            <div className="mt-2.5 pt-2 border-t border-[#DED1BE]/15 flex items-center gap-1.5">
              {BOAT_TOUR_NARRATIVES.map((item, idx) => (
                <div
                  key={item.chapter}
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    idx === tourStage
                      ? 'bg-[#EED9B7]'
                      : idx < tourStage
                        ? 'bg-[#38BDF8]'
                        : 'bg-white/15'
                  }`}
                />
              ))}
            </div>
          </div>
        )}

        {/* Guided 7-Stage Electrical Flow Console (Bottom-anchored, sleek, replaces dock during playback) */}
        {flowActive && !tourActive && (
          <div className="animate-panel-relief absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(740px,95%)] bg-[#071A2C]/95 backdrop-blur-sm border border-[#F59E0B]/45 rounded-xl px-4 py-3 text-[#FAF7F2]">
            <div className="flex items-start justify-between gap-3">
              <div key={flowStage} className="min-w-0 animate-text-stack">
                <div className="flex items-center gap-2 text-[10px] font-mono-data font-semibold uppercase tracking-[0.12em] text-[#FDE047]">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                    style={{ backgroundColor: activeFlowNarrative.colorHex }}
                  />
                  <span className="truncate">{activeFlowNarrative.chapter}</span>
                </div>
                <h3 className="font-display text-base sm:text-lg font-semibold text-[#FAF7F2] leading-snug mt-0.5">
                  {activeFlowNarrative.title}
                </h3>
                <p className="text-xs text-[#CBD5DD] mt-0.5 leading-relaxed">
                  {activeFlowNarrative.description}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleStepFlowStage(-1)}
                  title="Etapa anterior"
                  aria-label="Etapa anterior"
                  className="p-1.5 rounded-md bg-[#0D273F] border border-[#EED9B7]/20 text-[#EED9B7] hover:text-white cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handlePlayOrPauseCurrentFlow}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md bg-[#F59E0B] text-[#071A2C] hover:bg-[#FBBF24] cursor-pointer"
                >
                  {flowPaused ? (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      {flowProgress >= 0.99 ? 'Repetir' : 'Reanudar'}
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      Pausar
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleStepFlowStage(1)}
                  title="Siguiente etapa"
                  aria-label="Siguiente etapa"
                  className="p-1.5 rounded-md bg-[#0D273F] border border-[#EED9B7]/20 text-[#EED9B7] hover:text-white cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleJumpFlowStage(0)}
                  title="Reiniciar desde el Sol"
                  aria-label="Reiniciar recorrido"
                  className="p-1.5 rounded-md bg-[#0D273F] border border-[#EED9B7]/20 text-[#CBD5DD] hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleStopCurrentFlow}
                  aria-label="Salir del flujo eléctrico"
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md border border-[#DED1BE]/30 text-[#D9C8B0] hover:text-[#FAF7F2] cursor-pointer"
                >
                  <Square className="w-3 h-3" />
                  Salir
                </button>
              </div>
            </div>

            {/* Clean Stage Pills + Scrubber + Speed/Cam/Loop */}
            <div className="mt-2.5 grid grid-cols-7 gap-1">
              {CURRENT_FLOW_NARRATIVES.map((item, idx) => {
                const isCurrent = idx === flowStage;
                const isPast = idx < flowStage;
                return (
                  <button
                    key={item.shortLabel}
                    type="button"
                    onClick={() => handleJumpFlowStage(idx)}
                    className={`tactile-tab-dark px-1 py-1 rounded text-[10px] font-mono-data font-medium text-center truncate cursor-pointer ${
                      isCurrent
                        ? 'tactile-selected-dark bg-[#EED9B7] text-[#071A2C] font-semibold'
                        : isPast
                          ? 'bg-[#0D273F] text-[#7DD3FC] border border-[#38BDF8]/30'
                          : 'bg-[#0D273F]/60 text-[#9FB0BC] hover:text-[#FAF7F2]'
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 pt-2 border-t border-[#DED1BE]/15 flex flex-wrap items-center gap-2">
              <div className="flex-1 min-w-[140px] flex items-center gap-2">
                <input
                  type="range"
                  aria-label="Progreso del flujo eléctrico"
                  min={0}
                  max={0.995}
                  step={0.004}
                  value={Math.min(0.995, flowProgress)}
                  onChange={(e) =>
                    handleScrubFlowProgress(parseFloat(e.target.value))
                  }
                  className="w-full accent-[#F59E0B] cursor-pointer"
                />
                <span className="font-mono-data tabular-nums text-[10px] text-[#EED9B7] w-8 text-right shrink-0">
                  {Math.round(flowProgress * 100)}%
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {[0.5, 1, 1.5].map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => handleChangeFlowSpeed(spd)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono-data cursor-pointer border ${
                      Math.abs(flowSpeed - spd) < 0.05
                        ? 'bg-[#EED9B7] text-[#071A2C] border-[#EED9B7] font-semibold'
                        : 'bg-[#0D273F] text-[#CBD5DD] border-[#EED9B7]/20 hover:text-white'
                    }`}
                  >
                    {spd}×
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleToggleFlowCameraFollow}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border cursor-pointer ${
                  flowCameraFollow
                    ? 'bg-[#0284C7] border-[#38BDF8]/60 text-white'
                    : 'bg-[#0D273F] border-[#EED9B7]/25 text-[#EED9B7]'
                }`}
              >
                <Video className="w-3 h-3" />
                {flowCameraFollow ? 'Cámara Guiada' : 'Libre'}
              </button>

              <button
                type="button"
                onClick={handleToggleFlowLoop}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border cursor-pointer ${
                  flowLoop
                    ? 'bg-[#10B981]/25 border-[#10B981]/60 text-[#6EE7B7]'
                    : 'bg-[#0D273F] border-[#EED9B7]/20 text-[#9FB0BC]'
                }`}
              >
                <Repeat className="w-3 h-3" />
                Bucle
              </button>
            </div>
          </div>
        )}

        {/* Free-Exploration Compact Bottom Dock (Hidden automatically during Guided Flow / Tour for clarity) */}
        {!isGuidedMode &&
          (dockCollapsed ? (
            <button
              type="button"
              onClick={() => setDockCollapsed(false)}
              className="absolute bottom-2.5 left-2.5 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#071A2C]/95 border border-[#EED9B7]/25 rounded-lg text-xs font-medium text-[#FAF7F2] hover:bg-[#0D273F] shadow-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <ChevronUp className="w-3.5 h-3.5 text-[#EED9B7]" />
              Controles 3D
            </button>
          ) : (
            <div className="absolute bottom-2.5 left-2.5 right-2.5 z-20 flex flex-col items-center pointer-events-none">
              <div className="w-full max-w-[880px] flex flex-col gap-1.5 pointer-events-auto">
                {/* Expandable 3-Circuits Isolation Tray */}
                {phasesTrayOpen && (
                  <div className="bg-[#071A2C]/95 border border-[#EED9B7]/25 rounded-lg px-3 py-2 shadow-lg flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] text-[#B8C4CC] mr-1">
                        Aislar Circuitos AC:
                      </span>
                      {PHASE_ORDER.map((pid) => {
                        const pMeta = PHASES_META[pid];
                        const on = activePhases[pid];
                        return (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => onTogglePhase(pid)}
                            title={pMeta.isolationRule}
                            className={`tactile-tab-dark inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer ${
                              on
                                ? 'tactile-selected-dark bg-[#EED9B7] text-[#071A2C] border-[#EED9B7]'
                                : 'bg-[#0D273F] text-[#9FB0BC] border-[#EED9B7]/20 hover:text-[#FAF7F2]'
                            }`}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0 border border-black/20"
                              style={{
                                backgroundColor: on ? pMeta.colorHex : '#64748B',
                              }}
                            />
                            {pMeta.code} · {pMeta.shortTitle}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Expandable Secondary Options & Flow Legend Tray */}
                {optionsTrayOpen && (
                  <div className="bg-[#071A2C]/95 border border-[#38BDF8]/30 rounded-lg px-3 py-2 shadow-lg flex flex-col gap-2 text-[11px] text-[#E2EEF7]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={onToggleEnergyFlow}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
                            showEnergyFlow
                              ? 'bg-[#122B35] border-[#38BDF8]/50 text-[#BAE6FD]'
                              : 'bg-[#0D273F] border-[#EED9B7]/20 text-[#9FB0BC]'
                          }`}
                        >
                          <Eye className="w-3 h-3" />
                          Tuberías Flujo: {showEnergyFlow ? 'ON' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowHolograms((v) => !v)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
                            showHolograms
                              ? 'bg-[#1D2834] border-[#EED9B7]/55 text-[#EED9B7]'
                              : 'bg-[#0D273F] border-[#EED9B7]/20 text-[#9FB0BC]'
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                          Hologramas: {showHolograms ? 'ON' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={onToggleSupplyDay}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded border cursor-pointer ${
                            supplyDayMode
                              ? 'bg-[#2C2418] border-[#E2B986]/55 text-[#E2B986]'
                              : 'bg-[#0D273F] border-[#EED9B7]/20 text-[#CBD5DD]'
                          }`}
                        >
                          <Users className="w-3 h-3" />
                          Ocupación: {supplyDayMode ? '8 pers. (Cosecha)' : '4 pers. (Fijos)'}
                        </button>
                      </div>

                      <div className="flex items-center gap-1 bg-[#0D273F] p-0.5 rounded border border-[#EED9B7]/15 font-mono-data text-[10px]">
                        {(
                          [
                            { id: 'all', label: 'Todo' },
                            { id: 'solar_dc', label: 'Sol + DC' },
                            { id: 'ac_loads', label: 'AC Ctos.' },
                            { id: 'ground', label: 'Tierra' },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => handleChangeFlowFilter(f.id)}
                            className={`px-2 py-0.5 rounded cursor-pointer transition-colors ${
                              flowFilter === f.id
                                ? 'bg-[#38BDF8] text-[#071A2C] font-semibold'
                                : 'text-[#CBD5DD] hover:text-white'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1.5 border-t border-white/10 text-[10px] font-mono-data text-[#CBD5E1]">
                      <span className="inline-flex items-center gap-1"><span className="w-2.5 h-1 rounded-full bg-[#EF4444]" />DC Solar</span>
                      <span className="inline-flex items-center gap-1"><span className="w-2.5 h-1 rounded-full bg-[#A855F7]" />DC 48V</span>
                      <span className="inline-flex items-center gap-1"><span className="w-2.5 h-1 rounded-full bg-[#38BDF8]" />AC 120V</span>
                      <span className="inline-flex items-center gap-1"><span className="w-2.5 h-1 rounded-full bg-[#F59E0B]" />Cto.1 Lum/USB</span>
                      <span className="inline-flex items-center gap-1"><span className="w-2.5 h-1 rounded-full bg-[#06B6D4]" />Cto.2 Neveras</span>
                      <span className="inline-flex items-center gap-1"><span className="w-2.5 h-1 rounded-full bg-[#2563EB]" />Cto.3 Bomba</span>
                      <span className="inline-flex items-center gap-1"><span className="w-2.5 h-1 rounded-full bg-[#16A34A]" />Tierra PE</span>
                    </div>
                  </div>
                )}

                {/* Concise 2-Row Presentation Control Dock */}
                <div className="bg-[#071A2C]/94 backdrop-blur-sm text-[#FAF7F2] border border-[#EED9B7]/22 rounded-xl p-2 shadow-xl flex flex-col gap-1.5">
                  {/* Row 1: 7 Narrative Camera Views + Collapse */}
                  <div className="flex items-center gap-1.5">
                    <div className="flex-1 min-w-0 flex items-center gap-1 bg-[#0D273F] p-0.5 rounded-lg overflow-x-auto border border-[#EED9B7]/12">
                      {CAMERA_LABELS.map((cam) => {
                        const active = activePreset === cam.id;
                        return (
                          <button
                            key={cam.id}
                            type="button"
                            onClick={() =>
                              handleSelectCamera(cam.id, cam.hotspotId)
                            }
                            className={`tactile-tab-dark px-2.5 py-1 text-[11px] font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                              active
                                ? 'tactile-selected-dark bg-[#EED9B7] text-[#071A2C] font-semibold'
                                : 'text-[#B8C4CC] hover:text-[#FAF7F2]'
                            }`}
                          >
                            {cam.label}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => setDockCollapsed(true)}
                      title="Ocultar barra de controles (Tecla H)"
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg bg-[#0D273F] border border-[#EED9B7]/20 text-[#EED9B7] hover:text-[#FAF7F2] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Ocultar</span>
                    </button>
                  </div>

                  {/* Row 2: Essential Presentation Actions + Day/Night Slider */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <button
                      type="button"
                      onClick={handlePlayOrPauseCurrentFlow}
                      title="Animar paso a paso el flujo eléctrico desde el Sol hasta los 3 circuitos"
                      className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold rounded-md border bg-[#D97706] border-[#FBBF24]/60 text-white hover:bg-[#B45309] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Play Flujo Solar
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleBoatTour}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md border bg-[#0284C7] border-[#38BDF8]/40 text-white hover:bg-[#0369A1] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      <Compass className="w-3.5 h-3.5" />
                      Recorrido 3D
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleTechRoom}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        techRoomOpen
                          ? 'bg-[#EED9B7] border-[#EED9B7] text-[#071A2C] font-semibold'
                          : 'bg-[#0D273F] border-[#EED9B7]/20 text-[#EED9B7] hover:text-[#FAF7F2]'
                      }`}
                    >
                      <DoorOpen className="w-3.5 h-3.5" />
                      {techRoomOpen ? 'Cerrar Sala' : 'Sala Técnica'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const next = !roomsCutaway;
                        setRoomsCutaway(next);
                        setTechRoomOpen(next);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        roomsCutaway
                          ? 'bg-[#EED9B7] border-[#EED9B7] text-[#071A2C] font-semibold'
                          : 'bg-[#0D273F] border-[#EED9B7]/20 text-[#CBD5DD] hover:text-[#FAF7F2]'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      {roomsCutaway ? 'Cerrar Techo' : 'Ver Interior'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPhasesTrayOpen((v) => !v);
                        setOptionsTrayOpen(false);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        phasesTrayOpen
                          ? 'bg-[#EED9B7] border-[#EED9B7] text-[#071A2C] font-semibold'
                          : 'bg-[#0D273F] border-[#EED9B7]/20 text-[#EED9B7] hover:text-[#FAF7F2]'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span className="tabular-nums">
                        Circuitos ({activePhasesCount}/3)
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setOptionsTrayOpen((v) => !v);
                        setPhasesTrayOpen(false);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        optionsTrayOpen
                          ? 'bg-[#38BDF8] border-[#38BDF8] text-[#071A2C] font-semibold'
                          : 'bg-[#0D273F] border-[#EED9B7]/20 text-[#CBD5DD] hover:text-[#FAF7F2]'
                      }`}
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                      Opciones
                    </button>

                    <div className="flex items-center gap-1.5 pl-1.5 ml-auto border-l border-[#EED9B7]/15 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onChangeHour(
                            hourOfDay >= 6.0 && hourOfDay < 18.0 ? 20.0 : 12.5,
                          )
                        }
                        title="Alternar entre Día Solar (12:30) y Noche (20:00)"
                        className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border whitespace-nowrap cursor-pointer transition-colors ${
                          hourOfDay < 6.0 || hourOfDay >= 18.0
                            ? 'bg-[#172C46] border-[#7DD3FC]/45 text-[#BAE6FD]'
                            : 'bg-[#2C2418] border-[#E2B986]/55 text-[#FDE68A]'
                        }`}
                      >
                        {hourOfDay < 6.0 || hourOfDay >= 18.0 ? (
                          <>
                            <Moon className="w-3 h-3" />
                            <span className="hidden sm:inline">Noche</span>
                          </>
                        ) : (
                          <>
                            <Sun className="w-3 h-3" />
                            <span className="hidden sm:inline">Día</span>
                          </>
                        )}
                      </button>

                      <input
                        id="cubagua-hour"
                        aria-label="Hora solar"
                        type="range"
                        min={0}
                        max={23.75}
                        step={0.25}
                        value={hourOfDay}
                        onChange={(e) => onChangeHour(parseFloat(e.target.value))}
                        className="w-14 sm:w-16 accent-[#EED9B7] cursor-pointer rounded shrink-0"
                      />
                      <span className="font-mono-data tabular-nums text-[11px] font-semibold text-[#FAF7F2] w-11 text-right shrink-0">
                        {formatHour(hourOfDay)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}

        {/* Compact Non-Blocking Corner Characteristics Card */}
        {selectedHotspot && !isGuidedMode && (
          <aside
            key={selectedHotspot.id}
            aria-label="Características del elemento seleccionado"
            className="animate-panel-relief absolute top-12 right-2.5 z-20 w-[min(285px,calc(100%-1.25rem))] bg-[#071A2C]/94 backdrop-blur-sm text-[#FAF7F2] border border-[#38BDF8]/40 rounded-xl overflow-hidden pointer-events-auto"
          >
            <div className="px-3 py-2 border-b border-[#EED9B7]/15 bg-[#0D273F]/95 flex items-start justify-between gap-2">
              <div className="min-w-0 animate-text-stack">
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7DD3FC] truncate">
                  Ficha 3D · {selectedHotspot.phaseLabel}
                </div>
                <h3 className="font-display text-sm sm:text-base font-semibold text-[#FAF7F2] leading-snug">
                  {selectedHotspot.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHotspotId(null)}
                aria-label="Cerrar características"
                className="p-1 rounded-md border border-[#EED9B7]/20 text-[#CBD5DD] hover:text-[#FAF7F2] hover:bg-[#162534] shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            {selectedHotspot.previewImageUrl && (
              <div className="h-24 w-full overflow-hidden border-b border-[#EED9B7]/15 bg-[#0B2239]">
                <img
                  src={selectedHotspot.previewImageUrl}
                  alt={selectedHotspot.title}
                  width={320}
                  height={140}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="px-3 py-2.5 divide-y divide-[#EED9B7]/10 max-h-[260px] overflow-y-auto stagger-spec-rows">
              {selectedHotspot.specs.map((spec) => (
                <div
                  key={spec.label}
                  className="py-1.5 flex items-start justify-between gap-2 text-[11px]"
                >
                  <span className="text-[#9FB0BC] shrink-0">{spec.label}</span>
                  <span className="font-mono-data tabular-nums font-medium text-[#FAF7F2] text-right">
                    {spec.value}
                  </span>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

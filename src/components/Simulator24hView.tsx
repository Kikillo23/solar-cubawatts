import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BatteryCharging,
  CheckCircle2,
  FileCode2,
  Pause,
  Play,
  Sliders,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import {
  BASELINE_EQUIPMENT,
  PROJECT_METADATA,
  SWING_PANEL_CATALOG,
} from '../data/cubawattsBaseline';
import {
  AppSection,
  LoadItem,
  SizingSummary,
  SwingEquipmentSpec,
} from '../types/solar';
import {
  buildHourlySystemProfile,
  HourlyProfilePoint,
} from '../utils/solarCalculations';

interface Simulator24hViewProps {
  loads: LoadItem[];
  equipment: SwingEquipmentSpec;
  sizing: SizingSummary;
  hspCubagua: number;
  hourOfDay: number;
  onChangeHour: (h: number) => void;
  supplyDayMode: boolean;
  onUpdateEquipment: (patch: Partial<SwingEquipmentSpec>) => void;
  onNavigate: (section: AppSection) => void;
  onOpenUnifilar?: () => void;
}

const HOUR_PRESETS = [
  { hour: 3, label: '03h Madrugada' },
  { hour: 7, label: '07h Amanecer' },
  { hour: 12, label: '12h Mediodía' },
  { hour: 15, label: '15h Tarde' },
  { hour: 19, label: '19h Noche' },
  { hour: 22, label: '22h Cierre' },
];

export function Simulator24hView({
  loads,
  equipment,
  sizing,
  hspCubagua,
  hourOfDay,
  onChangeHour,
  supplyDayMode,
  onUpdateEquipment,
  onNavigate,
  onOpenUnifilar,
}: Simulator24hViewProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [irradiancePct, setIrradiancePct] = useState(100);
  const [peakTestActive, setPeakTestActive] = useState(false);

  const selectedHourInt = Math.max(0, Math.min(23, Math.floor(hourOfDay)));

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      onChangeHour((Math.floor(hourOfDay) + 1) % 24);
    }, 650);
    return () => window.clearInterval(timer);
  }, [isPlaying, hourOfDay, onChangeHour]);

  const hourlyProfile = useMemo(
    () =>
      buildHourlySystemProfile(
        loads,
        equipment,
        hspCubagua,
        supplyDayMode,
        irradiancePct,
      ),
    [loads, equipment, hspCubagua, supplyDayMode, irradiancePct],
  );

  const selectedPanel =
    SWING_PANEL_CATALOG.find((p) => p.id === equipment.selectedPanelId) ??
    SWING_PANEL_CATALOG[0];

  const activePoint: HourlyProfilePoint =
    hourlyProfile[selectedHourInt] ?? hourlyProfile[12];

  const totalPvGenKwh = Number(
    (
      hourlyProfile.reduce((acc, p) => acc + p.solarW, 0) / 1000
    ).toFixed(2),
  );
  const totalLoadKwh = Number(
    (
      hourlyProfile.reduce((acc, p) => acc + p.loadW, 0) / 1000
    ).toFixed(2),
  );
  const netDailyBalanceKwh = Number((totalPvGenKwh - totalLoadKwh).toFixed(2));
  const effectiveHsp = Number((hspCubagua * (irradiancePct / 100)).toFixed(2));

  const minSocDay = Math.min(...hourlyProfile.map((p) => p.socPct));
  const maxSocDay = Math.max(...hourlyProfile.map((p) => p.socPct));
  const batteryUsableKwh = sizing.batteryUsableKwh;
  const batteryNominalKwh = sizing.batteryNominalKwh;
  const estimatedAutonomyHours =
    totalLoadKwh > 0 ? (batteryUsableKwh / totalLoadKwh) * 24 : 24;

  const mpptCount = Math.max(1, Math.round(equipment.mpptMaxAmps / 100));
  const inverterCount = Math.max(
    1,
    Math.round(equipment.inverterNominalW / 5000),
  );

  // Electrical verification rules (COVENIN 200 / CEN)
  const coldVocFactor = 1.12;
  const hotVmpFactor = 0.86;
  const coldVocV = Number((sizing.arrayVocV * coldVocFactor).toFixed(1));
  const hotVmpV = Number((sizing.arrayVmpV * hotVmpFactor).toFixed(1));
  const vocStatus =
    coldVocV > equipment.mpptMaxVoc
      ? 'falla'
      : coldVocV > equipment.mpptMaxVoc * 0.9
        ? 'advertencia'
        : 'nominal';
  const vmpStatus = hotVmpV < 60 ? 'falla' : 'nominal';
  const mpptCurrentStatus =
    sizing.mpptSafetyAmps > equipment.mpptMaxAmps
      ? 'falla'
      : sizing.mpptSafetyAmps > equipment.mpptMaxAmps * 0.85
        ? 'advertencia'
        : 'nominal';
  const inverterContStatus =
    sizing.totalNominalW > equipment.inverterNominalW
      ? 'falla'
      : sizing.totalNominalW > equipment.inverterNominalW * 0.85
        ? 'advertencia'
        : 'nominal';
  const inverterSurgeStatus =
    sizing.totalPeakW > equipment.inverterSurgeW ? 'falla' : 'nominal';
  const socFloorStatus = minSocDay < 20 ? 'advertencia' : 'nominal';

  const handleAutoCorrectTopology = () => {
    setIrradiancePct(100);
    setPeakTestActive(false);
    onUpdateEquipment({ ...BASELINE_EQUIPMENT });
  };

  // --- Shared 24h SVG Geometry ---
  const wSvg = 880;
  const hChart1 = 230;
  const hChart2 = 200;
  const hChart3 = 200;
  const pad = { top: 20, right: 24, bottom: 30, left: 54 };
  const plotW = wSvg - pad.left - pad.right;

  const xAtHour = (hr: number) => pad.left + (hr / 23) * plotW;
  const slotW = plotW / 24;

  // Chart 1 scales
  const pPlotH1 = hChart1 - pad.top - pad.bottom;
  const maxW1 = Math.max(
    equipment.inverterNominalW * 1.08,
    peakTestActive ? sizing.totalPeakW * 1.12 : 0,
    ...hourlyProfile.map((p) => Math.max(p.solarW, p.loadW) * 1.15),
  );
  const yAtW1 = (w: number) =>
    pad.top + pPlotH1 - Math.min(1, Math.max(0, w / maxW1)) * pPlotH1;

  const solarPath1 = hourlyProfile
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${xAtHour(p.hour).toFixed(1)} ${yAtW1(p.solarW).toFixed(1)}`,
    )
    .join(' ');
  const solarArea1 = `${solarPath1} L ${xAtHour(23).toFixed(1)} ${(pad.top + pPlotH1).toFixed(1)} L ${xAtHour(0).toFixed(1)} ${(pad.top + pPlotH1).toFixed(1)} Z`;

  const loadPath1 = hourlyProfile
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${xAtHour(p.hour).toFixed(1)} ${yAtW1(p.loadW).toFixed(1)}`,
    )
    .join(' ');

  const invLimitY = yAtW1(equipment.inverterNominalW);

  // Chart 2 scales (SoC %)
  const pPlotH2 = hChart2 - pad.top - pad.bottom;
  const yAtSoc2 = (soc: number) =>
    pad.top + pPlotH2 - Math.min(1, Math.max(0, soc / 100)) * pPlotH2;
  const socPath2 = hourlyProfile
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${xAtHour(p.hour).toFixed(1)} ${yAtSoc2(p.socPct).toFixed(1)}`,
    )
    .join(' ');
  const socArea2 = `${socPath2} L ${xAtHour(23).toFixed(1)} ${(pad.top + pPlotH2).toFixed(1)} L ${xAtHour(0).toFixed(1)} ${(pad.top + pPlotH2).toFixed(1)} Z`;
  const dodFloorY = yAtSoc2(20);

  // Chart 3 scales (Net Battery Flow +Charge / -Discharge)
  const pPlotH3 = hChart3 - pad.top - pad.bottom;
  const zeroY3 = pad.top + pPlotH3 / 2;
  const maxAbsFlow = Math.max(
    600,
    ...hourlyProfile.map((p) => Math.abs(p.netFlowW) * 1.15),
  );
  const barHalfH = pPlotH3 / 2;

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-12 space-y-6">
      {/* Header & Quick Navigation */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/90 pb-6">
        <div>
          <p className="text-xs text-slate-600">
            {PROJECT_METADATA.stationName} · {equipment.panelCount} paneles{' '}
            {selectedPanel.powerW} W ({equipment.seriesCount}S
            {equipment.parallelStrings}P · {sizing.pvArrayKwp.toFixed(2)} kWp)
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B2239] mt-1">
            Simulador Horario y Gráficas de Carga y Descarga (24 Horas)
          </h2>
          <p className="text-xs text-slate-600 mt-1.5">
            Explore hora a hora cómo responde el banco LiFePO4 48 V ({batteryNominalKwh.toFixed(2)} kWh) y el inversor SPI {(equipment.inverterNominalW / 1000).toFixed(0)} kW frente a la curva solar de Cubagua y las cargas de la Tabla 2.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAutoCorrectTopology}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100 cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Auto-Corregir Topología
          </button>
          <button
            type="button"
            onClick={() => onNavigate('scene')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-white border border-slate-200/90 text-[#0B2239] hover:bg-[#F5EFE4] cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Ir a Maqueta 3D
          </button>
          <button
            type="button"
            onClick={() => (onOpenUnifilar ? onOpenUnifilar() : onNavigate('tecnica'))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0284C7] text-white hover:bg-[#0369A1] cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            Ver Unifilar / COVENIN 200
          </button>
        </div>
      </div>

      {/* Playback, Hour Scrubber & Climate Controls */}
      <section className="surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                isPlaying
                  ? 'bg-[#0B2239] text-white'
                  : 'bg-[#0284C7] text-white hover:bg-[#0369A1]'
              }`}
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  Pausar Ciclo 24h
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  Reproducir Día Completo
                </>
              )}
            </button>

            <div className="text-xs font-mono-data">
              <span className="text-slate-500">Hora activa: </span>
              <span className="font-bold text-[#0B2239] text-sm">
                {activePoint.label}
              </span>
              <span
                className={`ml-2.5 font-sans font-semibold ${
                  activePoint.operationMode === 'Carga Solar'
                    ? 'text-emerald-700'
                    : activePoint.operationMode === 'Modo Mixto Sol+Bat'
                      ? 'text-amber-700'
                      : 'text-[#0284C7]'
                }`}
              >
                {activePoint.operationMode === 'Carga Solar'
                  ? 'Sol Cubre Carga + Cargando Baterías'
                  : activePoint.operationMode === 'Modo Mixto Sol+Bat'
                    ? 'Modo Mixto: Solar + Apoyo Baterías'
                    : 'Respaldo Nocturno con Baterías LiFePO4'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPeakTestActive((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
              peakTestActive
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-[#F5EFE4] border-slate-200 text-[#0B2239] hover:bg-slate-100'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-amber-600" />
            {peakTestActive
              ? `Pico ×4 Activo (${sizing.totalPeakW.toLocaleString('es-VE')} W / ${equipment.inverterSurgeW.toLocaleString('es-VE')} W)`
              : 'Probar Pico Arranque (×4)'}
          </button>
        </div>

        {/* Preset Hour Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {HOUR_PRESETS.map((preset) => {
            const active = selectedHourInt === preset.hour;
            return (
              <button
                key={preset.hour}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  onChangeHour(preset.hour);
                }}
                className={`px-3 py-2 text-xs font-mono-data font-medium rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0B2239] text-white border-[#0B2239]'
                    : 'bg-[#F5EFE4] text-slate-700 border-slate-200 hover:border-[#0284C7]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
          <div>
            <div className="flex justify-between text-xs font-mono-data mb-1.5">
              <span className="text-slate-600 font-sans font-medium">
                Deslizador Horario (00:00 – 23:00)
              </span>
              <span className="font-semibold text-[#0B2239]">
                {activePoint.label}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={23}
              step={1}
              value={selectedHourInt}
              onChange={(e) => {
                setIsPlaying(false);
                onChangeHour(Number(e.target.value));
              }}
              className="w-full accent-[#0284C7] cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-mono-data mb-1.5">
              <span className="text-slate-600 font-sans font-medium">
                Irradiancia / Clima Cubagua
              </span>
              <span className="font-semibold text-amber-700">
                {irradiancePct}% ({effectiveHsp.toFixed(2).replace('.', ',')} HSP)
              </span>
            </div>
            <input
              type="range"
              min={40}
              max={110}
              step={1}
              value={irradiancePct}
              onChange={(e) => setIrradiancePct(Number(e.target.value))}
              className="w-full accent-amber-600 cursor-pointer"
            />
          </div>
        </div>
      </section>

      {/* 5 Live Hourly Telemetry Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 stagger-cards">
        <div className="surface-card p-4">
          <div className="text-xs text-slate-500">
            Generación PV ({activePoint.label})
          </div>
          <div className="mt-1 font-mono-data text-2xl font-bold text-amber-700">
            {activePoint.solarW.toLocaleString('es-VE')} W
          </div>
          <div className="mt-1 text-[11px] font-mono-data text-slate-500">
            Pico inst: {sizing.pvArrayWatts.toLocaleString('es-VE')} Wp
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="text-xs text-slate-500">
            Demanda Sitio ({activePoint.label})
          </div>
          <div className="mt-1 font-mono-data text-2xl font-bold text-[#0B2239]">
            {(peakTestActive
              ? sizing.totalPeakW
              : activePoint.loadW
            ).toLocaleString('es-VE')}{' '}
            W
          </div>
          <div className="mt-1 text-[11px] font-mono-data text-slate-500">
            Inversor: {equipment.inverterNominalW.toLocaleString('es-VE')} W nom.
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="text-xs text-slate-500">
            Flujo Batería ({activePoint.label})
          </div>
          <div
            className={`mt-1 font-mono-data text-2xl font-bold ${
              activePoint.netFlowW >= 0 ? 'text-emerald-700' : 'text-sky-700'
            }`}
          >
            {activePoint.netFlowW >= 0 ? '+' : ''}
            {activePoint.netFlowW.toLocaleString('es-VE')} W
          </div>
          <div className="mt-1 text-[11px] font-mono-data text-slate-500">
            {activePoint.batteryAmps48V >= 0 ? '+' : ''}
            {activePoint.batteryAmps48V.toFixed(1)} A @ 48 V
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="text-xs text-slate-500">Carga / Banco SoC</div>
          <div className="mt-1 font-mono-data text-2xl font-bold text-[#0284C7]">
            {activePoint.socPct}%
          </div>
          <div className="mt-1 text-[11px] font-mono-data text-slate-500">
            {activePoint.batteryKwh.toFixed(1)} / {batteryNominalKwh.toFixed(2)} kWh
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="text-xs text-slate-500">Autonomía Estimada</div>
          <div
            className={`mt-1 font-mono-data text-2xl font-bold ${
              estimatedAutonomyHours >= 24 ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {estimatedAutonomyHours.toFixed(1).replace('.', ',')} h
          </div>
          <div className="mt-1 text-[11px] font-mono-data text-slate-500">
            {minSocDay >= 20 ? 'Piso DoD 80% seguro' : 'Revisar margen DoD'}
          </div>
        </div>
      </section>

      {/* Gráfica 1: Generación Solar PV vs Demanda de Carga (24h) */}
      <section className="surface-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0B2239]">
              Gráfica 1 · Generación Solar PV vs Demanda de Carga (24h)
            </h2>
            <p className="text-xs text-slate-500">
              Haz clic en cualquier hora del gráfico para mover el simulador a ese instante.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono-data">
            <span className="inline-flex items-center gap-1.5 text-amber-700">
              <span className="w-3 h-0.5 bg-[#D97706]" />
              PV (W)
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#0B2239]">
              <span className="w-3 h-0.5 bg-[#0284C7]" />
              Demanda (W)
            </span>
            <span className="inline-flex items-center gap-1.5 text-red-600">
              <span className="w-3 h-0.5 border-t border-dashed border-red-600" />
              Límite Inv. ({(equipment.inverterNominalW / 1000).toFixed(0)} kW)
            </span>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${wSvg} ${hChart1}`}
            className="w-full min-w-[600px] h-auto select-none"
            role="img"
            aria-label="Gráfica 1 Generación Solar PV vs Demanda de Carga 24 horas"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = pad.top + pPlotH1 - t * pPlotH1;
              const valW = Math.round(t * maxW1);
              return (
                <g key={t}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={wSvg - pad.right}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray={t === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={pad.left - 8}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="10"
                    fontFamily="monospace"
                    fill="#64748B"
                  >
                    {valW >= 1000 ? `${(valW / 1000).toFixed(1)}k` : `${valW}W`}
                  </text>
                </g>
              );
            })}

            {/* Inverter Nominal Limit */}
            <line
              x1={pad.left}
              y1={invLimitY}
              x2={wSvg - pad.right}
              y2={invLimitY}
              stroke="#DC2626"
              strokeWidth="1.2"
              strokeDasharray="5 4"
            />

            {/* PV Curve */}
            <path d={solarArea1} fill="#F59E0B" opacity="0.16" />
            <path
              d={solarPath1}
              fill="none"
              stroke="#D97706"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />

            {/* Load Curve */}
            <path
              d={loadPath1}
              fill="none"
              stroke="#0284C7"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />

            {/* Peak Surge Marker if tested */}
            {peakTestActive && (
              <line
                x1={pad.left}
                y1={yAtW1(sizing.totalPeakW)}
                x2={wSvg - pad.right}
                y2={yAtW1(sizing.totalPeakW)}
                stroke="#B45309"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
            )}

            {/* Selected Hour Vertical Guide */}
            <line
              x1={xAtHour(selectedHourInt)}
              y1={pad.top}
              x2={xAtHour(selectedHourInt)}
              y2={pad.top + pPlotH1}
              stroke="#0B2239"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />
            <circle
              cx={xAtHour(selectedHourInt)}
              cy={yAtW1(activePoint.solarW)}
              r={4.5}
              fill="#D97706"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
            <circle
              cx={xAtHour(selectedHourInt)}
              cy={yAtW1(activePoint.loadW)}
              r={4.5}
              fill="#0284C7"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />

            {hourlyProfile.map((pt) => (
              <g key={pt.hour}>
                {pt.hour % 2 === 0 && (
                  <text
                    x={xAtHour(pt.hour)}
                    y={hChart1 - 8}
                    textAnchor="middle"
                    fontSize="10"
                    fontFamily="monospace"
                    fill={pt.hour === selectedHourInt ? '#0B2239' : '#64748B'}
                    fontWeight={pt.hour === selectedHourInt ? '700' : '400'}
                  >
                    {String(pt.hour).padStart(2, '0')}h
                  </text>
                )}
                <rect
                  x={xAtHour(pt.hour) - slotW / 2}
                  y={pad.top}
                  width={slotW}
                  height={pPlotH1}
                  fill="transparent"
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setIsPlaying(false);
                    onChangeHour(pt.hour);
                  }}
                />
              </g>
            ))}
          </svg>
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-data">
          <span className="text-[#0B2239] font-semibold">
            Inspección: {activePoint.label}
          </span>
          <span className="text-amber-700">PV: {activePoint.solarW} W</span>
          <span className="text-[#0284C7]">Carga: {activePoint.loadW} W</span>
          <span
            className={
              activePoint.netFlowW >= 0
                ? 'text-emerald-700 font-semibold'
                : 'text-sky-700 font-semibold'
            }
          >
            Excedente/Déficit: {activePoint.netFlowW >= 0 ? '+' : ''}
            {activePoint.netFlowW} W
          </span>
        </div>
      </section>

      {/* Gráfica 2: Nivel de Carga del Banco LiFePO4 (SoC % 24h) */}
      <section className="surface-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0B2239]">
              Gráfica 2 · Nivel de Carga del Banco LiFePO4 (SoC % 24h)
            </h2>
            <p className="text-xs text-slate-500">
              Muestra la descarga nocturna, recarga solar diurna y margen mínimo DoD (20%).
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono-data">
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <span className="w-3 h-0.5 bg-[#059669]" />
              SoC (%)
            </span>
            <span className="inline-flex items-center gap-1.5 text-red-600">
              <span className="w-3 h-0.5 border-t border-dashed border-red-600" />
              Límite DoD (20%)
            </span>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${wSvg} ${hChart2}`}
            className="w-full min-w-[600px] h-auto select-none"
            role="img"
            aria-label="Gráfica 2 Estado de Carga del Banco LiFePO4 24 horas"
          >
            {[0, 20, 40, 60, 80, 100].map((soc) => {
              const y = yAtSoc2(soc);
              return (
                <g key={soc}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={wSvg - pad.right}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray={soc === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={pad.left - 8}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="10"
                    fontFamily="monospace"
                    fill="#64748B"
                  >
                    {soc}%
                  </text>
                </g>
              );
            })}

            <line
              x1={pad.left}
              y1={dodFloorY}
              x2={wSvg - pad.right}
              y2={dodFloorY}
              stroke="#DC2626"
              strokeWidth="1.4"
              strokeDasharray="5 4"
            />

            <path d={socArea2} fill="#10B981" opacity="0.14" />
            <path
              d={socPath2}
              fill="none"
              stroke="#059669"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />

            <line
              x1={xAtHour(selectedHourInt)}
              y1={pad.top}
              x2={xAtHour(selectedHourInt)}
              y2={pad.top + pPlotH2}
              stroke="#0B2239"
              strokeWidth="1.2"
              strokeDasharray="4 3"
            />
            <circle
              cx={xAtHour(selectedHourInt)}
              cy={yAtSoc2(activePoint.socPct)}
              r={4.5}
              fill="#059669"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />

            {hourlyProfile.map((pt) => (
              <g key={pt.hour}>
                {pt.hour % 2 === 0 && (
                  <text
                    x={xAtHour(pt.hour)}
                    y={hChart2 - 8}
                    textAnchor="middle"
                    fontSize="10"
                    fontFamily="monospace"
                    fill={pt.hour === selectedHourInt ? '#0B2239' : '#64748B'}
                    fontWeight={pt.hour === selectedHourInt ? '700' : '400'}
                  >
                    {String(pt.hour).padStart(2, '0')}h
                  </text>
                )}
                <rect
                  x={xAtHour(pt.hour) - slotW / 2}
                  y={pad.top}
                  width={slotW}
                  height={pPlotH2}
                  fill="transparent"
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setIsPlaying(false);
                    onChangeHour(pt.hour);
                  }}
                />
              </g>
            ))}
          </svg>
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-data">
          <span className="text-[#0B2239] font-semibold">
            Hora: {activePoint.label}
          </span>
          <span className="text-emerald-700 font-semibold">
            SoC: {activePoint.socPct}% (Rango: {minSocDay}% – {maxSocDay}%)
          </span>
          <span className="text-[#0284C7]">
            Energía disp.: {activePoint.batteryKwh.toFixed(1)} kWh
          </span>
          <span className="text-slate-500">Piso DoD: 20%</span>
        </div>
      </section>

      {/* Gráfica 3: Flujo Neto de Batería Hora a Hora (+Carga Solar / -Descarga) */}
      <section className="surface-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0B2239]">
              Gráfica 3 · Flujo Neto de Batería Hora a Hora (+Carga Solar / -Descarga)
            </h2>
            <p className="text-xs text-slate-500">
              Barras hacia arriba indican carga hacia el banco LiFePO4; hacia abajo, entrega de energía al inversor.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono-data">
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600" />
              Cargando (+W)
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-700">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
              Descargando (-W)
            </span>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${wSvg} ${hChart3}`}
            className="w-full min-w-[600px] h-auto select-none"
            role="img"
            aria-label="Gráfica 3 Flujo Neto de Carga y Descarga Hora a Hora"
          >
            {/* Positive, Zero, Negative Gridlines */}
            {[1, 0.5, 0, -0.5, -1].map((ratio) => {
              const y = zeroY3 - ratio * barHalfH;
              const labelW = Math.round(ratio * maxAbsFlow);
              return (
                <g key={ratio}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={wSvg - pad.right}
                    y2={y}
                    stroke={ratio === 0 ? '#64748B' : '#E2E8F0'}
                    strokeWidth={ratio === 0 ? 1.4 : 1}
                    strokeDasharray={ratio === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={pad.left - 8}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="10"
                    fontFamily="monospace"
                    fill="#64748B"
                  >
                    {labelW > 0 ? `+${labelW}` : labelW}
                  </text>
                </g>
              );
            })}

            {hourlyProfile.map((pt) => {
              const barW = Math.max(10, slotW * 0.56);
              const x = xAtHour(pt.hour) - barW / 2;
              const magH = Math.max(
                2,
                (Math.abs(pt.netFlowW) / maxAbsFlow) * barHalfH,
              );
              const isCharging = pt.netFlowW >= 0;
              const y = isCharging ? zeroY3 - magH : zeroY3;
              const selected = pt.hour === selectedHourInt;

              return (
                <g
                  key={pt.hour}
                  onClick={() => {
                    setIsPlaying(false);
                    onChangeHour(pt.hour);
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={magH}
                    rx={2.5}
                    fill={isCharging ? '#059669' : '#D97706'}
                    opacity={selected ? 1 : 0.72}
                    stroke={selected ? '#0B2239' : 'none'}
                    strokeWidth={selected ? 1.5 : 0}
                  />
                  {pt.hour % 2 === 0 && (
                    <text
                      x={xAtHour(pt.hour)}
                      y={hChart3 - 8}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="monospace"
                      fill={selected ? '#0B2239' : '#64748B'}
                      fontWeight={selected ? '700' : '400'}
                    >
                      {String(pt.hour).padStart(2, '0')}h
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Balance Diario de Energía (24h) + Ajuste Rápido de Topología en Vivo */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 surface-card p-5 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-[#0B2239]">
              Balance Diario de Energía (24h)
            </h3>
            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Generación Solar Estimada:</span>
                <span className="font-mono-data font-semibold text-amber-700">
                  {totalPvGenKwh.toFixed(2).replace('.', ',')} kWh/día
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Consumo Cargas Críticas (Tabla 2):</span>
                <span className="font-mono-data font-semibold text-[#0B2239]">
                  {totalLoadKwh.toFixed(2).replace('.', ',')} kWh/día
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                <span className="font-semibold text-[#0B2239]">Balance Diario Neto:</span>
                <span
                  className={`font-mono-data font-bold ${
                    netDailyBalanceKwh >= 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {netDailyBalanceKwh >= 0 ? '+' : ''}
                  {netDailyBalanceKwh.toFixed(2).replace('.', ',')} kWh/día
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-slate-600">HSP Efectiva (Cubagua 13°):</span>
                <span className="font-mono-data font-semibold text-[#0284C7]">
                  {effectiveHsp.toFixed(2).replace('.', ',')} h/día
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
            Cosecha calculada con eficiencia global del sistema {(PROJECT_METADATA.systemEfficiency * 100).toFixed(0)}% y factor climático {irradiancePct}%.
          </div>
        </div>

        {/* Ajuste Rápido de Topología en Vivo */}
        <div className="lg:col-span-7 surface-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#0284C7]" />
              <h3 className="font-display text-base font-semibold text-[#0B2239]">
                Ajuste Rápido de Topología en Vivo
              </h3>
            </div>
            <span className="font-mono-data text-xs text-[#0284C7] font-semibold">
              {equipment.panelCount} × {selectedPanel.powerW} W ({sizing.pvArrayKwp.toFixed(2)} kWp)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Inversor SPI (48 V → 120 V AC)
              </label>
              <select
                value={inverterCount}
                onChange={(e) => {
                  const count = Number(e.target.value);
                  onUpdateEquipment({
                    inverterNominalW: count * 5000,
                    inverterSurgeW: count * 15000,
                  });
                }}
                className="w-full bg-[#F5EFE4] border border-slate-200 rounded-lg px-3 py-2 font-mono-data text-xs"
              >
                <option value={1}>1× SPI 5 kW (48 V · 15 kW pico)</option>
                <option value={2}>2× SPI 5 kW Paralelo (10 kW · 30 kW pico)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Módulo Solar Swing Energy
              </label>
              <select
                value={equipment.selectedPanelId}
                onChange={(e) =>
                  onUpdateEquipment({ selectedPanelId: e.target.value })
                }
                className="w-full bg-[#F5EFE4] border border-slate-200 rounded-lg px-3 py-2 font-mono-data text-xs"
              >
                <option value="swing-700w">700 W STC / 529 W NOCT ($420)</option>
                <option value="swing-620w">620 W Monocristalino N-Type ($225)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Serie (Ns)
                </label>
                <input
                  type="number"
                  min={1}
                  max={4}
                  value={equipment.seriesCount}
                  onChange={(e) => {
                    const ns = Math.max(1, Math.min(4, Number(e.target.value) || 2));
                    onUpdateEquipment({
                      seriesCount: ns,
                      panelCount: ns * equipment.parallelStrings,
                    });
                  }}
                  className="w-full bg-[#F5EFE4] border border-slate-200 rounded-lg px-3 py-2 font-mono-data text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Paralelo (Np)
                </label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={equipment.parallelStrings}
                  onChange={(e) => {
                    const np = Math.max(1, Math.min(8, Number(e.target.value) || 2));
                    onUpdateEquipment({
                      parallelStrings: np,
                      panelCount: equipment.seriesCount * np,
                    });
                  }}
                  className="w-full bg-[#F5EFE4] border border-slate-200 rounded-lg px-3 py-2 font-mono-data text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Controladores MPPT
              </label>
              <select
                value={mpptCount}
                onChange={(e) => {
                  const cnt = Number(e.target.value);
                  onUpdateEquipment({ mpptMaxAmps: cnt * 100 });
                }}
                className="w-full bg-[#F5EFE4] border border-slate-200 rounded-lg px-3 py-2 font-mono-data text-xs"
              >
                <option value={1}>1 × MPPT 100 A (150 Voc máx.)</option>
                <option value={2}>2 × MPPT 100 A (200 A barra 48 V)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Banco Baterías LiFePO4 48 V / 200 Ah (9,60 kWh por unidad · 36 h respaldo base)
              </label>
              <select
                value={equipment.batteryCount}
                onChange={(e) =>
                  onUpdateEquipment({
                    batteryCount: Number(e.target.value),
                    batteryUnitVoltageV: 48,
                    batteryUnitAh: 200,
                  })
                }
                className="w-full bg-[#F5EFE4] border border-slate-200 rounded-lg px-3 py-2 font-mono-data text-xs"
              >
                <option value={1}>
                  1 × LiFePO4 48 V / 200 Ah (9,60 kWh nom · 7,68 kWh útiles · 18 h respaldo)
                </option>
                <option value={2}>
                  2 × LiFePO4 48 V / 200 Ah (19,20 kWh nom · 15,36 kWh útiles · 36 h respaldo)
                </option>
                <option value={3}>
                  3 × LiFePO4 48 V / 200 Ah (28,80 kWh nom · 23,04 kWh útiles · 54 h respaldo)
                </option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Registro Horario Detallado (00:00 - 23:00) */}
      <section className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-[#F5EFE4] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-[#0B2239]">
              Registro Horario Detallado (00:00 – 23:00)
            </h3>
            <p className="text-xs text-slate-500">
              Haz clic sobre cualquier fila para posicionar el simulador y la escena 3D en esa hora.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono-data text-[#0284C7] font-semibold">
            <BatteryCharging className="w-4 h-4" />
            Bus 48 V LiFePO4
          </span>
        </div>

        <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 z-10">
              <tr>
                <th className="py-2.5 px-4">Hora</th>
                <th className="py-2.5 px-3 text-right">PV (W)</th>
                <th className="py-2.5 px-3 text-right">Carga (W)</th>
                <th className="py-2.5 px-3 text-right">Batería (W / A)</th>
                <th className="py-2.5 px-3 text-right">SoC (%)</th>
                <th className="py-2.5 px-4 text-right">Operación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono-data">
              {hourlyProfile.map((pt) => {
                const isSelected = pt.hour === selectedHourInt;
                return (
                  <tr
                    key={pt.hour}
                    onClick={() => {
                      setIsPlaying(false);
                      onChangeHour(pt.hour);
                    }}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#0284C7]/10'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-semibold text-[#0B2239]">
                      {pt.label}
                    </td>
                    <td className="py-2.5 px-3 text-right text-amber-700">
                      {pt.solarW.toLocaleString('es-VE')}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#0B2239]">
                      {pt.loadW.toLocaleString('es-VE')}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-semibold ${
                        pt.netFlowW >= 0 ? 'text-emerald-700' : 'text-sky-700'
                      }`}
                    >
                      {pt.netFlowW >= 0 ? '+' : ''}
                      {pt.netFlowW} W ({pt.batteryAmps48V >= 0 ? '+' : ''}
                      {pt.batteryAmps48V.toFixed(1)} A)
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-[#0284C7]">
                      {pt.socPct}%
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-sans font-medium ${
                        pt.operationMode === 'Carga Solar'
                          ? 'text-emerald-700'
                          : pt.operationMode === 'Modo Mixto Sol+Bat'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {pt.operationMode}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Matriz de Verificación Eléctrica (Puntos Críticos CEN / COVENIN 200) */}
      <section className="surface-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-display text-base font-semibold text-[#0B2239]">
              Matriz de Verificación Eléctrica (Puntos Críticos COVENIN 200 / CEN)
            </h3>
            <p className="text-xs text-slate-500">
              Validación en tiempo real según la topología activa ({equipment.seriesCount}S{equipment.parallelStrings}P) y las cargas de la Tabla 2.
            </p>
          </div>
          <Sun className="w-4 h-4 text-amber-600" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs stagger-cards">
          {[
            {
              title: 'Tensión Máxima FV en Frío (Voc)',
              detail:
                'Margen térmico frente al límite de 150 V DC del MPPT.',
              metric: `${coldVocV} V DC (Límite ${equipment.mpptMaxVoc} V)`,
              status: vocStatus,
            },
            {
              title: 'Voltaje Mínimo de Arranque MPPT (Vmp en calor)',
              detail:
                'Tensión mínima en horas cálidas para sostener el MPPT sobre bus de 48 V.',
              metric: `${hotVmpV} V DC (Mín. 60 V)`,
              status: vmpStatus,
            },
            {
              title: 'Capacidad de Potencia y Corriente MPPT',
              detail:
                'Corriente fotovoltaica con factor de seguridad 1,25× NEC/COVENIN.',
              metric: `${sizing.mpptSafetyAmps.toFixed(1)} A / ${equipment.mpptMaxAmps} A (${mpptCount} ud.)`,
              status: mpptCurrentStatus,
            },
            {
              title: 'Capacidad Nominal Continua (Inversor SPI)',
              detail:
                'Carga continua activa frente a la capacidad nominal del inversor.',
              metric: `${sizing.totalNominalW.toLocaleString('es-VE')} W / ${equipment.inverterNominalW.toLocaleString('es-VE')} W`,
              status: inverterContStatus,
            },
            {
              title: 'Capacidad Pico de Arranque Inductivo (×4)',
              detail:
                'Soporte transitorio para arranque de nevera y bomba 1/2 HP.',
              metric: `${sizing.totalPeakW.toLocaleString('es-VE')} W / ${equipment.inverterSurgeW.toLocaleString('es-VE')} W`,
              status: inverterSurgeStatus,
            },
            {
              title: 'Profundidad de Descarga Banco LiFePO4 (80% DoD)',
              detail:
                'Verifica que el SoC nocturno no baje del piso del 20% en el ciclo 24h.',
              metric: `Mínimo 24h: ${minSocDay}% (Piso 20%)`,
              status: socFloorStatus,
            },
          ].map((check) => {
            const isOk = check.status === 'nominal';
            const isWarn = check.status === 'advertencia';
            return (
              <div
                key={check.title}
                className={`rounded-xl border p-4 flex items-start justify-between gap-3 card-lift ${
                  isOk
                    ? 'bg-[#F5EFE4] border-[#0284C7]/20'
                    : isWarn
                      ? 'bg-amber-50 border-amber-200'
                      : 'bg-red-50 border-red-200'
                }`}
              >
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 font-semibold text-[#0B2239]">
                    {isOk ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    ) : (
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 ${
                          isWarn ? 'text-amber-700' : 'text-red-700'
                        }`}
                      />
                    )}
                    {check.title}
                  </div>
                  <p className="text-[11px] text-slate-600">{check.detail}</p>
                  <div className="font-mono-data text-[11px] font-semibold text-[#0284C7]">
                    {check.metric}
                  </div>
                </div>
                <span
                  className={`font-mono-data text-[11px] font-semibold shrink-0 ${
                    isOk
                      ? 'text-emerald-700'
                      : isWarn
                        ? 'text-amber-800'
                        : 'text-red-700'
                  }`}
                >
                  {isOk ? 'Nominal' : isWarn ? 'Advertencia' : 'Excedido'}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

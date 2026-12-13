import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Plus,
  Power,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CIRCUITS_META,
  PHASE_ORDER,
  PHASES_META,
  PROJECT_METADATA,
  SWING_PANEL_CATALOG,
} from '../data/cubawattsBaseline';
import {
  CircuitId,
  LoadItem,
  OperationalPhaseId,
  SizingSummary,
  SwingEquipmentSpec,
} from '../types/solar';
import {
  buildHourlySystemProfile,
  buildMonthlyHspProfile,
  calculateSystemSizing,
  recommendSwingEquipment,
  SWING_BATTERY_CATALOG,
  SWING_INVERTER_CATALOG,
  SWING_MPPT_CATALOG,
} from '../utils/solarCalculations';
import { exportLoadsToExcel, importLoadsFromExcel } from '../utils/excelLoads';
import { SolarChartsPanel } from './SolarChartsPanel';

interface LoadCalculatorViewProps {
  loads: LoadItem[];
  equipment: SwingEquipmentSpec;
  sizing: SizingSummary;
  hspCubagua: number;
  onChangeHsp: (val: number) => void;
  hourOfDay: number;
  onChangeHour: (h: number) => void;
  supplyDayMode: boolean;
  onToggleSupplyDay: () => void;
  activePhases: Record<OperationalPhaseId, boolean>;
  onTogglePhase: (pid: OperationalPhaseId) => void;
  onToggleLoad: (id: string) => void;
  onUpdateLoad: (
    id: string,
    patch: Partial<
      Pick<
        LoadItem,
        | 'quantity'
        | 'unitPowerW'
        | 'demandFactor'
        | 'voltageAc'
        | 'hoursPerDay'
        | 'surgeFactor'
        | 'name'
      >
    >,
  ) => void;
  onAddLoad: (item: LoadItem) => void;
  onRemoveLoad: (id: string) => void;
  onReplaceLoads: (nextLoads: LoadItem[]) => void;
  onUpdateEquipment: (patch: Partial<SwingEquipmentSpec>) => void;
  onResetBaseline: () => void;
  onOpenSimulator?: () => void;
}

function getPhaseForCircuit(circuitId: CircuitId): OperationalPhaseId {
  if (circuitId === 'C1') return 'F2';
  if (circuitId === 'C2') return 'F3';
  return 'F1';
}

function NumericCellInput({
  value,
  min,
  max,
  step = 1,
  disabled = false,
  onCommit,
  className = '',
  ariaLabel,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  onCommit: (val: number) => void;
  className?: string;
  ariaLabel?: string;
}) {
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);
  const displayValue = focused ? draft : String(value);

  return (
    <input
      type="number"
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      aria-label={ariaLabel}
      value={displayValue}
      onFocus={(e) => {
        setFocused(true);
        setDraft(String(value));
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        const parsed = parseFloat(raw);
        if (Number.isFinite(parsed) && parsed > 0) {
          onCommit(Math.min(max, Math.max(min, parsed)));
        }
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = parseFloat(draft);
        if (!Number.isFinite(parsed) || parsed <= 0) {
          onCommit(value);
          setDraft(String(value));
        } else {
          const clamped = Math.min(max, Math.max(min, parsed));
          onCommit(clamped);
          setDraft(String(clamped));
        }
      }}
      className={className}
    />
  );
}

export function LoadCalculatorView({
  loads,
  equipment,
  sizing,
  hspCubagua,
  onChangeHsp,
  hourOfDay,
  onChangeHour,
  supplyDayMode,
  onToggleSupplyDay,
  activePhases,
  onTogglePhase,
  onToggleLoad,
  onUpdateLoad,
  onAddLoad,
  onRemoveLoad,
  onReplaceLoads,
  onUpdateEquipment,
  onResetBaseline,
  onOpenSimulator,
}: LoadCalculatorViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [excelFeedback, setExcelFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [autoApplyOnImport, setAutoApplyOnImport] = useState<boolean>(true);

  const hourlyProfile = useMemo(
    () =>
      buildHourlySystemProfile(
        loads,
        equipment,
        hspCubagua,
        supplyDayMode,
      ),
    [loads, equipment, hspCubagua, supplyDayMode],
  );

  const monthlyProfile = useMemo(
    () =>
      buildMonthlyHspProfile(
        sizing.pvArrayKwp,
        sizing.totalDailyKwh,
        hspCubagua,
      ),
    [sizing.pvArrayKwp, sizing.totalDailyKwh, hspCubagua],
  );

  const recommendation = useMemo(
    () =>
      recommendSwingEquipment(
        sizing,
        hspCubagua,
        equipment.selectedPanelId,
      ),
    [sizing, hspCubagua, equipment.selectedPanelId],
  );

  const applyRecommendation = (rec = recommendation) => {
    onUpdateEquipment({
      selectedPanelId: rec.panelId,
      panelCount: rec.panelCount,
      seriesCount: rec.seriesCount,
      parallelStrings: rec.parallelStrings,
      inverterModel: rec.inverterModel,
      inverterNominalW: rec.inverterNominalW,
      inverterSurgeW: rec.inverterSurgeW,
      inverterUnitPriceUsd: rec.inverterUnitPriceUsd,
      batteryModel: rec.batteryModel,
      batteryCount: rec.batteryCount,
      batteryUnitAh: rec.batteryUnitAh,
      batteryUnitPriceUsd: rec.batteryUnitPriceUsd,
      mpptModel: rec.mpptModel,
      mpptMaxAmps: rec.mpptMaxAmps,
      mpptUnitPriceUsd: rec.mpptUnitPriceUsd,
    });
  };

  const handleExportExcel = () => {
    try {
      exportLoadsToExcel(
        loads,
        sizing,
        equipment,
        recommendation,
        hspCubagua,
        supplyDayMode,
      );
      setExcelFeedback({
        type: 'success',
        message:
          'Hoja exportada: Solar_Cubawatts_Cuadro_Cargas.xlsx (incluye Cuadro de Cargas y Equipos Sugeridos Swing Energy).',
      });
    } catch {
      setExcelFeedback({
        type: 'error',
        message: 'No se pudo generar el archivo Excel en este navegador.',
      });
    }
  };

  const handleImportExcelFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const importedLoads = await importLoadsFromExcel(file);
      onReplaceLoads(importedLoads);
      if (autoApplyOnImport) {
        const nextSizing = calculateSystemSizing(
          importedLoads,
          equipment,
          hourOfDay,
          hspCubagua,
          supplyDayMode,
        );
        const nextRec = recommendSwingEquipment(
          nextSizing,
          hspCubagua,
          equipment.selectedPanelId,
        );
        const recPanelPower =
          SWING_PANEL_CATALOG.find((p) => p.id === nextRec.panelId)?.powerW ??
          700;
        applyRecommendation(nextRec);
        setExcelFeedback({
          type: 'success',
          message: `Importadas ${importedLoads.length} cargas desde "${file.name}". Equipamiento sugerido actualizado (${nextRec.panelCount}×${recPanelPower}W, ${nextRec.inverterModel}, ${nextRec.batteryCount} batería(s)).`,
        });
      } else {
        setExcelFeedback({
          type: 'success',
          message: `Importadas ${importedLoads.length} cargas desde "${file.name}". Revise el panel de sugerencia para aplicar equipos.`,
        });
      }
    } catch (err) {
      setExcelFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo leer la hoja de cálculo. Verifique columnas de Descripción, Potencia y Horas.',
      });
    }
  };

  const [newName, setNewName] = useState('');
  const [newCircuit, setNewCircuit] = useState<CircuitId>('C4');
  const [newQty, setNewQty] = useState(1);
  const [newWatts, setNewWatts] = useState(100);
  const [newDemandFactor, setNewDemandFactor] = useState(1);
  const [newHours, setNewHours] = useState(4);
  const [newSurge, setNewSurge] = useState(1);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddLoad({
      id: `custom-${Date.now()}`,
      circuitId: newCircuit,
      name: newName.trim(),
      quantity: Math.max(1, newQty),
      unitPowerW: Math.max(1, newWatts),
      demandFactor: Math.max(0.1, Math.min(1.5, newDemandFactor)),
      voltageAc: 120,
      surgeFactor: newSurge,
      hoursPerDay: Math.max(0.5, Math.min(24, newHours)),
      enabled: true,
      notes: 'Carga adicional agregada en cuadro de cargas.',
    });
    setNewName('');
  };

  // Compute live total branch AC current across enabled non-phantom rows
  const totalBranchCurrentA = loads.reduce((acc, item) => {
    if (!item.enabled || item.isPhantom) return acc;
    const df = item.demandFactor ?? 1;
    const v = item.voltageAc ?? 120;
    return acc + (item.quantity * item.unitPowerW * df) / v;
  }, 0);

  const totalPartialInstalledW = loads.reduce((acc, item) => {
    if (!item.enabled || item.isPhantom) return acc;
    return acc + item.quantity * item.unitPowerW;
  }, 0);

  const energyBalanceKwh = sizing.pvDailyGenerationKwh - sizing.totalDailyKwh;
  const inverterLoadPct =
    equipment.inverterNominalW > 0
      ? (sizing.totalNominalW / equipment.inverterNominalW) * 100
      : 0;
  const inverterSurgePct =
    equipment.inverterSurgeW > 0
      ? (sizing.totalPeakW / equipment.inverterSurgeW) * 100
      : 0;

  const activePanelCatalogItem =
    SWING_PANEL_CATALOG.find((p) => p.id === equipment.selectedPanelId) ??
    SWING_PANEL_CATALOG[0];
  const recommendedPanelPowerW =
    SWING_PANEL_CATALOG.find((p) => p.id === recommendation.panelId)?.powerW ??
    700;
  const selectedInverterItem =
    SWING_INVERTER_CATALOG.find(
      (i) =>
        i.label === equipment.inverterModel ||
        i.nominalW === equipment.inverterNominalW,
    ) ?? SWING_INVERTER_CATALOG[2];
  const selectedMpptItem =
    SWING_MPPT_CATALOG.find(
      (m) =>
        m.label === equipment.mpptModel || m.maxAmps === equipment.mpptMaxAmps,
    ) ?? SWING_MPPT_CATALOG[2];

  const activeInverterPrice =
    equipment.inverterUnitPriceUsd ?? selectedInverterItem.priceUsd;
  const activeBatteryPrice =
    equipment.batteryUnitPriceUsd ??
    SWING_BATTERY_CATALOG.find((b) => b.unitAh === equipment.batteryUnitAh)
      ?.unitPriceUsd ??
    840;
  const activeMpptPrice =
    equipment.mpptUnitPriceUsd ?? selectedMpptItem.priceUsd;
  const activeSwingCoreUsd =
    equipment.panelCount * activePanelCatalogItem.unitPriceUsd +
    activeInverterPrice +
    equipment.batteryCount * activeBatteryPrice +
    activeMpptPrice;

  const matchesSuggestion =
    equipment.panelCount === recommendation.panelCount &&
    equipment.selectedPanelId === recommendation.panelId &&
    equipment.inverterNominalW === recommendation.inverterNominalW &&
    equipment.batteryCount === recommendation.batteryCount &&
    equipment.batteryUnitAh === recommendation.batteryUnitAh &&
    equipment.mpptMaxAmps === recommendation.mpptMaxAmps;

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-12 space-y-8">
      {/* Header & Context */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#0284C7]/15 pb-6">
        <div>
          <p className="text-xs text-[#3D566E]">
            {PROJECT_METADATA.stationName} · {PROJECT_METADATA.residentsBaseline}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B2239] mt-1">
            Cuadro de Cargas AC 120 V por Circuitos Independientes
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onToggleSupplyDay}
            className={`px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
              supplyDayMode
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-[#FFFDF9] border-[#0284C7]/20 text-[#0B2239] hover:border-[#0284C7]/45'
            }`}
          >
            {supplyDayMode
              ? 'Escenario: Día de abastecimiento (8 pers.)'
              : 'Escenario: Operación semanal (4 pers.)'}
          </button>

          <button
            type="button"
            onClick={onResetBaseline}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#FFFDF9] border border-[#0284C7]/20 text-[#0B2239] hover:bg-[#EFE6D6] cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#0284C7]" />
            Restaurar base 10,24 kWh
          </button>
        </div>
      </div>

      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 stagger-cards">
        <div className="surface-card p-5">
          <div className="text-xs text-[#3D566E]">Potencia nominal AC (120 V)</div>
          <div className="mt-1.5 font-mono-data tabular-nums text-2xl font-semibold text-[#0B2239]">
            {sizing.totalNominalW.toLocaleString('es-VE')} W
          </div>
          <div className="mt-1 text-xs text-[#3D566E] font-mono-data tabular-nums">
            Inversor SPI 5.000 W ({((sizing.totalNominalW / 5000) * 100).toFixed(1)}% uso)
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="text-xs text-[#3D566E]">Pico de arranque (factor ×4)</div>
          <div className="mt-1.5 font-mono-data tabular-nums text-2xl font-semibold text-[#0B2239]">
            {sizing.totalPeakW.toLocaleString('es-VE')} W
          </div>
          <div className="mt-1 text-xs text-emerald-700 font-mono-data tabular-nums">
            Holgura SPI 15 kW: +{sizing.inverterSurgeHeadroomW.toLocaleString('es-VE')} W
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="text-xs text-[#3D566E]">Demanda diaria total</div>
          <div className="mt-1.5 font-mono-data tabular-nums text-2xl font-semibold text-[#0284C7]">
            {sizing.totalDailyKwh.toFixed(2).replace('.', ',')} kWh/día
          </div>
          <div className="mt-1 text-xs text-[#3D566E] font-mono-data tabular-nums">
            Incluye {sizing.phantomDailyWh.toLocaleString('es-VE')} Wh consumo fantasma
          </div>
        </div>

        <div className="surface-card p-5">
          <div className="text-xs text-[#3D566E]">Generación FV vs Banco 48 V</div>
          <div className="mt-1.5 font-mono-data tabular-nums text-2xl font-semibold text-[#0B2239]">
            {sizing.pvDailyGenerationKwh.toFixed(2).replace('.', ',')} kWh/día
          </div>
          <div className="mt-1 text-xs text-[#3D566E] font-mono-data tabular-nums">
            Útil banco (80% DoD): {sizing.batteryUsableKwh.toFixed(2).replace('.', ',')} kWh ({Math.round(sizing.backupHoursAvailable)} h · {sizing.autonomyDays.toFixed(2).replace('.', ',')} d)
          </div>
        </div>
      </div>

      {/* 3 Independent Operational Phases (Aislamiento Eléctrico y Operativo) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-semibold text-[#0B2239]">
              3 Circuitos Independientes (Aislamiento de Fallas y Ejecución Modular)
            </h3>
            <p className="text-xs text-[#3D566E] mt-0.5">
              Aísla o energiza cada circuito independientemente: cualquier corte en tomas o cargadores no afecta nunca la iluminación ni las neveras.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 stagger-cards">
          {PHASE_ORDER.map((pid) => {
            const pMeta = PHASES_META[pid];
            const isOn = activePhases[pid];
            const phaseNomW = pMeta.circuits.reduce(
              (acc, cid) => acc + sizing.circuitBreakdown[cid].nominalW,
              0,
            );
            const phasePeakW = pMeta.circuits.reduce(
              (acc, cid) => acc + sizing.circuitBreakdown[cid].peakW,
              0,
            );
            const phaseWh = pMeta.circuits.reduce(
              (acc, cid) => acc + sizing.circuitBreakdown[cid].dailyWh,
              0,
            );

            return (
              <div
                key={pid}
                className={`surface-card p-5 flex flex-col justify-between transition-all ${
                  isOn
                    ? ''
                    : 'opacity-75 bg-[#EFE6D6]/60'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: isOn ? pMeta.colorHex : '#94A3B8' }}
                      />
                      <span className="font-mono-data text-xs font-semibold text-[#0B2239]">
                        {pMeta.code} · {pMeta.circuits.join(' + ')}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onTogglePhase(pid)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        isOn
                          ? 'bg-[#0284C7] text-white border-[#0284C7] hover:bg-[#0369A1]'
                          : 'bg-[#FFFDF9] text-[#3D566E] border-[#0284C7]/25 hover:bg-[#EFE6D6]'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      {isOn ? 'Energizado' : 'Aislado'}
                    </button>
                  </div>

                  <h3 className="font-display text-base font-semibold text-[#0B2239] mt-2">
                    {pMeta.title}
                  </h3>
                  <p className="text-xs text-[#3D566E] mt-1.5 leading-relaxed">
                    {pMeta.isolationRule}
                  </p>
                  <div className="mt-2 text-[11px] font-mono-data text-[#3D566E]/80">
                    {pMeta.protectionSpec}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[#0284C7]/12 grid grid-cols-3 gap-2 text-xs font-mono-data">
                  <div>
                    <span className="block text-[11px] text-[#3D566E]/80">Nominal</span>
                    <span className="font-semibold text-[#0B2239]">{phaseNomW} W</span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#3D566E]/80">Pico</span>
                    <span className="font-semibold text-[#0B2239]">{phasePeakW} W</span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#3D566E]/80">Energía</span>
                    <span className="font-semibold text-[#0284C7]">{phaseWh} Wh</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Circuit-by-Circuit 4-Card Breakdown + HSP Control */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 stagger-cards">
        {(['C1', 'C2', 'C3', 'C4'] as CircuitId[]).map((cid) => {
          const meta = CIRCUITS_META[cid];
          const data = sizing.circuitBreakdown[cid];
          const pid = getPhaseForCircuit(cid);
          return (
            <div
              key={cid}
              className="surface-card p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[#3D566E]">
                  <span className="font-semibold text-[#0B2239]">
                    {meta.code} · {PHASES_META[pid].code}
                  </span>
                  <span className="font-mono-data">
                    Breaker {meta.breakerAmps} A · {meta.wireGaugeAwg}
                  </span>
                </div>
                <h3 className="font-display text-sm font-semibold text-[#0B2239] mt-1">
                  {meta.name}
                </h3>
                <p className="text-xs text-[#3D566E] mt-1 leading-relaxed">
                  {meta.description}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#0284C7]/12 grid grid-cols-3 gap-2 text-xs font-mono-data">
                <div>
                  <span className="block text-[11px] text-[#3D566E]/80">Nom.</span>
                  <span className="font-semibold text-[#0B2239]">{data.nominalW} W</span>
                </div>
                <div>
                  <span className="block text-[11px] text-[#3D566E]/80">Pico</span>
                  <span className="font-semibold text-[#0B2239]">{data.peakW} W</span>
                </div>
                <div>
                  <span className="block text-[11px] text-[#3D566E]/80">Energía</span>
                  <span className="font-semibold text-[#0284C7]">{data.dailyWh} Wh</span>
                </div>
              </div>
            </div>
          );
        })}

        {/* Solar Resource HSP Adjuster */}
        <div className="surface-card p-4 flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold text-[#0B2239]">
              Recurso Solar Cubagua
            </span>
            <p className="text-xs text-[#3D566E] mt-1">
              Ajusta las Horas Sol Pico (HSP) para evaluar días despejados o nubosidad estacional.
            </p>
          </div>
          <div className="mt-4">
            <div className="flex justify-between text-xs font-mono-data mb-1.5">
              <span className="text-[#3D566E]">HSP diario</span>
              <span className="font-semibold text-[#0284C7]">
                {hspCubagua.toFixed(1)} h/día
              </span>
            </div>
            <input
              type="range"
              min={4.2}
              max={6.5}
              step={0.1}
              value={hspCubagua}
              onChange={(e) => onChangeHsp(parseFloat(e.target.value))}
              className="w-full accent-[#0284C7] cursor-pointer"
            />
            <div className="mt-2 text-xs font-mono-data text-[#3D566E]">
              Cobertura PV: {(sizing.pvCoverageRatio * 100).toFixed(0)}% de demanda
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Editable Load Table (Tabla 2 Engineering Format) */}
      <div className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[#0284C7]/15 flex flex-wrap items-center justify-between gap-3 bg-[#F5EFE4]">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0B2239]">
              Tabla 2 · Cuadro de Carga de Energía — Tablero Principal Casa UDO (120 V AC)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Edite celdas o importe/exporte una hoja de cálculo de Excel (.xlsx, .xls, .csv) para recalcular cargas y sugerir equipos.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleImportExcelFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-[#0B2239] hover:border-[#0284C7] hover:text-[#0284C7] cursor-pointer transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              Importar Excel
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0B2239] text-white hover:bg-[#19333A] cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar Excel (.xlsx)
            </button>
          </div>
        </div>

        {excelFeedback && (
          <div
            className={`px-5 py-2.5 border-b text-xs flex items-center justify-between gap-3 ${
              excelFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {excelFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{excelFeedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setExcelFeedback(null)}
              className="text-[11px] font-semibold underline cursor-pointer shrink-0"
            >
              Cerrar
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-3">Activo</th>
                <th className="py-3 px-2.5">Circuito / Rama</th>
                <th className="py-3 px-2.5 text-center">Cant.</th>
                <th className="py-3 px-3">Descripción</th>
                <th className="py-3 px-2.5 text-right">Pot. Inst (W)</th>
                <th className="py-3 px-2.5 text-right">Pot. Inst Parcial (W)</th>
                <th className="py-3 px-2.5 text-right">Factor Demanda</th>
                <th className="py-3 px-2.5 text-right">Voltaje V (AC)</th>
                <th className="py-3 px-2.5 text-right">Corriente I (AC)</th>
                <th className="py-3 px-2.5 text-right">Dem. Max (W)</th>
                <th className="py-3 px-2.5 text-right">No. Horas Útil</th>
                <th className="py-3 px-3 text-right">Energía (kWh)</th>
                <th className="py-3 px-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loads.map((item) => {
                const demandFactor = item.demandFactor ?? 1;
                const voltageV = item.voltageAc ?? 120;
                const partialW = item.quantity * item.unitPowerW;
                const activePartialW = item.enabled ? partialW : 0;
                const effectiveNominalW = activePartialW * demandFactor;
                const currentAc = item.isPhantom ? null : effectiveNominalW / voltageV;
                const demMaxW = item.isPhantom
                  ? activePartialW * demandFactor
                  : effectiveNominalW * item.surgeFactor;
                const effectiveH =
                  supplyDayMode && item.id === 'estacion-usb-10'
                    ? Math.min(12, item.hoursPerDay + 2)
                    : item.hoursPerDay;
                const energyKwh = (effectiveNominalW * effectiveH) / 1000;
                const pid = getPhaseForCircuit(item.circuitId);

                return (
                  <tr
                    key={item.id}
                    className={item.enabled ? 'bg-white hover:bg-slate-50/60' : 'bg-slate-50/70 opacity-60'}
                  >
                    <td className="py-3 px-3">
                      <input
                        type="checkbox"
                        checked={item.enabled}
                        onChange={() => onToggleLoad(item.id)}
                        aria-label={`Activar ${item.name}`}
                        className="w-4 h-4 accent-[#0284C7] cursor-pointer"
                      />
                    </td>
                    <td className="py-3 px-2.5 font-mono-data whitespace-nowrap">
                      <div className="font-semibold text-[#0B2239]">
                        {PHASES_META[pid].code} · {item.circuitId}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {PHASES_META[pid].shortTitle}
                      </div>
                    </td>
                    <td className="py-3 px-2.5 text-center">
                      <NumericCellInput
                        value={item.quantity}
                        min={1}
                        max={50}
                        step={1}
                        disabled={Boolean(item.isPhantom)}
                        ariaLabel={`Cantidad ${item.name}`}
                        onCommit={(val) =>
                          onUpdateLoad(item.id, { quantity: Math.round(val) })
                        }
                        className="w-12 text-center font-mono-data text-xs border border-slate-200 rounded px-1.5 py-1 disabled:bg-slate-100 focus:border-[#0284C7] focus:outline-none"
                      />
                    </td>
                    <td className="py-3 px-3 min-w-[200px]">
                      <div className="font-semibold text-[#0B2239]">{item.name}</div>
                      {item.notes && (
                        <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          {item.notes}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-2.5 text-right">
                      <NumericCellInput
                        value={item.unitPowerW}
                        min={1}
                        max={10000}
                        step={1}
                        ariaLabel={`Potencia unitaria ${item.name}`}
                        onCommit={(val) =>
                          onUpdateLoad(item.id, { unitPowerW: Math.round(val) })
                        }
                        className="w-16 text-right font-mono-data text-xs border border-slate-200 rounded px-1.5 py-1 focus:border-[#0284C7] focus:outline-none"
                      />
                    </td>
                    <td className="py-3 px-2.5 text-right font-mono-data text-[#0B2239]">
                      {activePartialW.toLocaleString('es-VE')}
                    </td>
                    <td className="py-3 px-2.5 text-right">
                      <NumericCellInput
                        value={demandFactor}
                        min={0.1}
                        max={1.5}
                        step={0.05}
                        ariaLabel={`Factor de demanda ${item.name}`}
                        onCommit={(val) =>
                          onUpdateLoad(item.id, { demandFactor: val })
                        }
                        className="w-14 text-right font-mono-data text-xs border border-slate-200 rounded px-1.5 py-1 focus:border-[#0284C7] focus:outline-none"
                      />
                    </td>
                    <td className="py-3 px-2.5 text-right font-mono-data text-slate-600 whitespace-nowrap">
                      {item.isPhantom ? (
                        <span>48 DC / Vacío</span>
                      ) : (
                        <select
                          aria-label={`Voltaje ${item.name}`}
                          value={voltageV}
                          onChange={(e) =>
                            onUpdateLoad(item.id, {
                              voltageAc: Number(e.target.value),
                            })
                          }
                          className="font-mono-data text-xs bg-white border border-slate-200 rounded px-1.5 py-1 focus:border-[#0284C7] focus:outline-none cursor-pointer"
                        >
                          <option value={120}>120 V</option>
                          <option value={110}>110 V</option>
                          <option value={240}>240 V</option>
                          <option value={48}>48 V</option>
                        </select>
                      )}
                    </td>
                    <td className="py-3 px-2.5 text-right font-mono-data text-slate-700 whitespace-nowrap">
                      {currentAc === null
                        ? 'N/A'
                        : `${currentAc.toFixed(2).replace('.', ',')} A`}
                    </td>
                    <td className="py-3 px-2.5 text-right font-mono-data font-medium text-[#0B2239] whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <span>{Math.round(demMaxW).toLocaleString('es-VE')}</span>
                        {!item.isPhantom && (
                          <select
                            aria-label={`Factor arranque ${item.name}`}
                            value={item.surgeFactor}
                            onChange={(e) =>
                              onUpdateLoad(item.id, {
                                surgeFactor: Number(e.target.value),
                              })
                            }
                            className="text-[10px] font-semibold bg-slate-100 border border-slate-200 rounded px-1 py-0.5 text-amber-800 cursor-pointer"
                          >
                            <option value={1}>×1</option>
                            <option value={2}>×2</option>
                            <option value={3}>×3</option>
                            <option value={4}>×4</option>
                          </select>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-2.5 text-right">
                      <NumericCellInput
                        value={item.hoursPerDay}
                        min={0.5}
                        max={24}
                        step={0.5}
                        ariaLabel={`Horas útiles ${item.name}`}
                        onCommit={(val) =>
                          onUpdateLoad(item.id, { hoursPerDay: val })
                        }
                        className="w-14 text-right font-mono-data text-xs border border-slate-200 rounded px-1.5 py-1 focus:border-[#0284C7] focus:outline-none"
                      />
                    </td>
                    <td className="py-3 px-3 text-right font-mono-data font-semibold text-[#0284C7] whitespace-nowrap">
                      {item.enabled ? energyKwh.toFixed(3).replace('.', ',') : '0,000'}
                    </td>
                    <td className="py-3 px-2 text-right">
                      {item.id.startsWith('custom-') && (
                        <button
                          type="button"
                          onClick={() => onRemoveLoad(item.id)}
                          aria-label={`Eliminar ${item.name}`}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-[#F5EFE4] border-t-2 border-slate-300 text-xs font-mono-data">
              <tr>
                <td colSpan={5} className="py-2.5 px-4 text-right font-sans font-semibold text-[#0B2239]">
                  SUMA RESULTANTE DE ENERGÍA DIARIA A DIMENSIONAR (kWh/día)
                </td>
                <td className="py-2.5 px-2.5 text-right font-semibold text-[#0B2239]">
                  {totalPartialInstalledW.toLocaleString('es-VE')} W
                </td>
                <td className="py-2.5 px-2.5 text-right text-slate-500">—</td>
                <td className="py-2.5 px-2.5 text-right text-slate-500">120 V</td>
                <td className="py-2.5 px-2.5 text-right font-semibold text-[#0B2239]">
                  {totalBranchCurrentA.toFixed(2).replace('.', ',')} A
                </td>
                <td className="py-2.5 px-2.5 text-right font-semibold text-[#0B2239]">
                  {sizing.totalPeakW.toLocaleString('es-VE')} W
                </td>
                <td className="py-2.5 px-2.5 text-right text-slate-500">24 h ciclo</td>
                <td className="py-2.5 px-3 text-right text-sm font-bold text-[#0284C7]">
                  {sizing.totalDailyKwh.toFixed(3).replace('.', ',')} kWh
                </td>
                <td></td>
              </tr>
              <tr className="border-t border-slate-200">
                <td colSpan={9} className="py-2.5 px-4 text-right font-sans font-semibold text-[#0B2239]">
                  POTENCIA CONSUMIDA EN kW (Nominal AC / Pico Inductivo Arranque)
                </td>
                <td className="py-2.5 px-2.5 text-right font-bold text-[#0B2239]">
                  {(sizing.totalNominalW / 1000).toFixed(2).replace('.', ',')} kW nom.
                </td>
                <td colSpan={2} className="py-2.5 px-3 text-right font-semibold text-amber-800">
                  {(sizing.totalPeakW / 1000).toFixed(2).replace('.', ',')} kW pico
                </td>
                <td></td>
              </tr>
              <tr className="border-t border-slate-200 bg-white">
                <td colSpan={13} className="py-2.5 px-4 font-sans text-[11px] text-slate-600">
                  <strong className="text-[#0B2239]">Obs:</strong> Las cargas inductivas (nevera, bomba 1/2 HP, ventiladores) y circuitos con motor tienen un factor de multiplicación de <strong>×4</strong> en Dem. Max (W) para prever picos de arranque inicial sobre el inversor Swing SPI 5 kW (15.000 W pico). Incluye{' '}
                  <strong>
                    {(sizing.phantomDailyWh / 1000).toFixed(3).replace('.', ',')} kWh/día
                  </strong>{' '}
                  de consumo fantasma activo en reposo.
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Live Automatic System Diagnosis Based on Table Edits */}
        <div className="px-5 py-3.5 bg-slate-50/90 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-4 font-mono-data">
            <span className={energyBalanceKwh >= 0 ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
              Balance Solar ({equipment.panelCount} uds. · {hspCubagua.toFixed(1)} HSP):{' '}
              {energyBalanceKwh >= 0 ? '+' : ''}
              {energyBalanceKwh.toFixed(2).replace('.', ',')} kWh/día ({(sizing.pvCoverageRatio * 100).toFixed(0)}%)
            </span>
            <span className={sizing.autonomyDays >= 1 ? 'text-[#0B2239]' : 'text-amber-700 font-semibold'}>
              Autonomía LiFePO4 48 V: {sizing.autonomyDays.toFixed(2).replace('.', ',')} días ({Math.round(sizing.autonomyDays * 24)} h)
            </span>
            <span className={inverterLoadPct <= 100 && inverterSurgePct <= 100 ? 'text-[#0B2239]' : 'text-red-700 font-semibold'}>
              Uso SPI 5 kW: {inverterLoadPct.toFixed(1)}% cont. · {inverterSurgePct.toFixed(1)}% pico
            </span>
          </div>
          <div className="text-[11px] font-medium">
            {inverterLoadPct > 100 || inverterSurgePct > 100 ? (
              <span className="text-red-700">
                Alerta: la carga editada supera la capacidad del inversor SPI 5 kW (evaluar escalar inversor).
              </span>
            ) : energyBalanceKwh < 0 ? (
              <span className="text-amber-700">
                Déficit solar diurno: se requieren {Math.ceil(sizing.totalDailyKwh / (0.529 * hspCubagua))} paneles de 700 W STC (529 W NOCT) para cubrir el 100%.
              </span>
            ) : (
              <span className="text-emerald-700">
                Sistema 100% cubierto y dentro de márgenes seguros Swing Energy.
              </span>
            )}
          </div>
        </div>

        {/* Add Custom Load Row */}
        <form
          onSubmit={handleAdd}
          className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[180px]">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Agregar equipo de prueba
            </label>
            <input
              type="text"
              placeholder="Ej. Congelador adicional / Desalinizador"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Rama / Circuito
            </label>
            <select
              value={newCircuit}
              onChange={(e) => setNewCircuit(e.target.value as CircuitId)}
              className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs"
            >
              <option value="C1">Rama C1 · Circuito 2: Neveras</option>
              <option value="C2">Rama C2 · Circuito 3: Bomba 1/2 HP</option>
              <option value="C3">Rama C3 · Circuito 1: Luminarias LED</option>
              <option value="C4">Rama C4 · Circuito 1: Tomas, Vent. y USB</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Cant.
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={newQty}
              onChange={(e) => setNewQty(Math.max(1, Number(e.target.value) || 1))}
              className="w-14 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-mono-data text-center"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Potencia (W)
            </label>
            <input
              type="number"
              min={5}
              value={newWatts}
              onChange={(e) => setNewWatts(Math.max(1, Number(e.target.value) || 1))}
              className="w-20 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono-data"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              F. Demanda
            </label>
            <input
              type="number"
              min={0.1}
              max={1.5}
              step={0.05}
              value={newDemandFactor}
              onChange={(e) => setNewDemandFactor(Math.max(0.1, Number(e.target.value) || 1))}
              className="w-16 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-mono-data"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Horas/día
            </label>
            <input
              type="number"
              min={0.5}
              max={24}
              step={0.5}
              value={newHours}
              onChange={(e) => setNewHours(Math.min(24, Math.max(0.5, Number(e.target.value) || 0.5)))}
              className="w-16 bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs font-mono-data"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Tipo carga
            </label>
            <select
              value={newSurge}
              onChange={(e) => setNewSurge(Number(e.target.value))}
              className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs"
            >
              <option value={1}>Electrónica / LED (×1)</option>
              <option value={4}>Inductiva / Motor (×4)</option>
            </select>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#0284C7] text-white hover:bg-[#0369A1] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Añadir carga
          </button>
        </form>
      </div>

      {/* Equipamiento Sugerido a partir del Cuadro de Cargas (Totalmente Modificable) */}
      <section className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[#0284C7]/15 bg-[#F5EFE4] flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0284C7]" />
              <h2 className="font-display text-base font-semibold text-[#0B2239]">
                Equipamiento Sugerido a partir del Cuadro de Cargas (Modificable)
              </h2>
            </div>
            <p className="text-xs text-slate-600 mt-1 max-w-3xl">
              {recommendation.rationale}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={autoApplyOnImport}
                onChange={(e) => setAutoApplyOnImport(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#0284C7] cursor-pointer"
              />
              Auto-aplicar al importar Excel
            </label>
            <button
              type="button"
              onClick={() => applyRecommendation()}
              disabled={matchesSuggestion}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                matchesSuggestion
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default'
                  : 'bg-[#0284C7] text-white hover:bg-[#0369A1] cursor-pointer'
              }`}
            >
              {matchesSuggestion ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Sugerencia aplicada
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  Aplicar sugerencia óptima ($
                  {recommendation.estimatedSwingCoreUsd.toLocaleString('es-VE')})
                </>
              )}
            </button>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* 4 Editable Equipment Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 stagger-cards">
            {/* 1. Paneles Solares */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                  <span>1. CAMPO SOLAR PV</span>
                  <span className="font-mono-data text-[#0284C7]">
                    Sug: {recommendation.panelCount}×{recommendedPanelPowerW}W
                  </span>
                </div>
                <label className="block text-[11px] font-medium text-slate-600 mt-2 mb-1">
                  Módulo Swing Energy
                </label>
                <select
                  value={equipment.selectedPanelId}
                  onChange={(e) => {
                    const panel =
                      SWING_PANEL_CATALOG.find((p) => p.id === e.target.value) ??
                      SWING_PANEL_CATALOG[0];
                    onUpdateEquipment({
                      selectedPanelId: panel.id,
                    });
                  }}
                  className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#0B2239]"
                >
                  {SWING_PANEL_CATALOG.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.powerW} W — ${p.unitPriceUsd} c/u
                    </option>
                  ))}
                </select>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-600">Cantidad (uds.)</span>
                  <input
                    type="number"
                    min={2}
                    max={40}
                    step={2}
                    value={equipment.panelCount}
                    onChange={(e) => {
                      const raw = Math.max(
                        2,
                        Math.min(40, Math.round(Number(e.target.value) || 2)),
                      );
                      const parallel = Math.max(1, Math.round(raw / 2));
                      onUpdateEquipment({
                        panelCount: raw,
                        seriesCount: 2,
                        parallelStrings: parallel,
                      });
                    }}
                    className="w-20 bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-mono-data text-center"
                  />
                </div>
              </div>
              <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between text-xs font-mono-data">
                <span className="text-slate-600">
                  {equipment.seriesCount}S{equipment.parallelStrings}P ·{' '}
                  {sizing.pvArrayKwp.toFixed(2).replace('.', ',')} kWp
                </span>
                <span className="font-semibold text-[#0B2239]">
                  $
                  {(
                    equipment.panelCount * activePanelCatalogItem.unitPriceUsd
                  ).toLocaleString('es-VE')}
                </span>
              </div>
            </div>

            {/* 2. Inversor Off-Grid */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                  <span>2. INVERSOR OFF-GRID</span>
                  <span className="font-mono-data text-[#0284C7] truncate max-w-[140px]">
                    Sug: {recommendation.inverterId.toUpperCase()}
                  </span>
                </div>
                <label className="block text-[11px] font-medium text-slate-600 mt-2 mb-1">
                  Modelo Swing Energy
                </label>
                <select
                  value={selectedInverterItem.id}
                  onChange={(e) => {
                    const inv =
                      SWING_INVERTER_CATALOG.find(
                        (i) => i.id === e.target.value,
                      ) ?? SWING_INVERTER_CATALOG[2];
                    onUpdateEquipment({
                      inverterModel: inv.label,
                      inverterNominalW: inv.nominalW,
                      inverterSurgeW: inv.surgeW,
                      inverterUnitPriceUsd: inv.priceUsd,
                    });
                  }}
                  className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#0B2239]"
                >
                  {SWING_INVERTER_CATALOG.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.label} (${inv.priceUsd.toLocaleString('es-VE')})
                    </option>
                  ))}
                </select>
                <div className="mt-2.5 text-[11px] text-slate-600 font-mono-data">
                  Nominal: {equipment.inverterNominalW.toLocaleString('es-VE')} W · Pico:{' '}
                  {equipment.inverterSurgeW.toLocaleString('es-VE')} W
                </div>
              </div>
              <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between text-xs font-mono-data">
                <span className="text-slate-600">
                  Uso nom: {inverterLoadPct.toFixed(0)}% · Pico: {inverterSurgePct.toFixed(0)}%
                </span>
                <span className="font-semibold text-[#0B2239]">
                  ${activeInverterPrice.toLocaleString('es-VE')}
                </span>
              </div>
            </div>

            {/* 3. Banco de Baterías LiFePO4 */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                  <span>3. BATERÍAS LiFePO4 (48 V)</span>
                  <span className="font-mono-data text-[#0284C7]">
                    Sug: {recommendation.batteryCount}×{recommendation.batteryUnitAh}Ah
                  </span>
                </div>
                <label className="block text-[11px] font-medium text-slate-600 mt-2 mb-1">
                  Módulo LiFePO4 48 V / 12,8 V
                </label>
                <select
                  value={`${equipment.batteryUnitVoltageV}-${equipment.batteryUnitAh}`}
                  onChange={(e) => {
                    const [vStr, ahStr] = e.target.value.split('-');
                    const v = Number(vStr);
                    const ah = Number(ahStr);
                    const bat =
                      SWING_BATTERY_CATALOG.find(
                        (b) => b.unitVoltageV === v && b.unitAh === ah,
                      ) ?? SWING_BATTERY_CATALOG[0];
                    onUpdateEquipment({
                      batteryModel: bat.label,
                      batteryUnitVoltageV: bat.unitVoltageV,
                      batteryUnitAh: bat.unitAh,
                      batteryUnitPriceUsd: bat.unitPriceUsd,
                      batteryCount: bat.unitVoltageV >= 40 ? 1 : 4,
                    });
                  }}
                  className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#0B2239]"
                >
                  {SWING_BATTERY_CATALOG.map((bat) => (
                    <option key={bat.id} value={`${bat.unitVoltageV}-${bat.unitAh}`}>
                      {bat.unitVoltageV} V / {bat.unitAh} Ah — ${bat.unitPriceUsd} c/u
                    </option>
                  ))}
                </select>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-600">
                    {equipment.batteryUnitVoltageV >= 40 ? 'Unidades 48 V' : 'Bancos (múlt. 4)'}
                  </span>
                  <select
                    value={equipment.batteryCount}
                    onChange={(e) =>
                      onUpdateEquipment({
                        batteryCount: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-24 bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs font-mono-data"
                  >
                    {(equipment.batteryUnitVoltageV >= 40
                      ? [1, 2, 3, 4]
                      : [4, 8, 12, 16, 20]
                    ).map((cnt) => (
                      <option key={cnt} value={cnt}>
                        {cnt} {cnt === 1 ? 'ud.' : 'uds.'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between text-xs font-mono-data">
                <span className="text-slate-600">
                  {sizing.batteryUsableKwh.toFixed(2).replace('.', ',')} kWh útiles
                </span>
                <span className="font-semibold text-[#0B2239]">
                  $
                  {(equipment.batteryCount * activeBatteryPrice).toLocaleString(
                    'es-VE',
                  )}
                </span>
              </div>
            </div>

            {/* 4. Controlador MPPT */}
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                  <span>4. CONTROLADOR MPPT</span>
                  <span className="font-mono-data text-[#0284C7]">
                    Sug: {recommendation.mpptMaxAmps} A
                  </span>
                </div>
                <label className="block text-[11px] font-medium text-slate-600 mt-2 mb-1">
                  Controlador de carga 48 V
                </label>
                <select
                  value={selectedMpptItem.id}
                  onChange={(e) => {
                    const mppt =
                      SWING_MPPT_CATALOG.find(
                        (m) => m.id === e.target.value,
                      ) ?? SWING_MPPT_CATALOG[2];
                    onUpdateEquipment({
                      mpptModel: mppt.label,
                      mpptMaxAmps: mppt.maxAmps,
                      mpptUnitPriceUsd: mppt.priceUsd,
                    });
                  }}
                  className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#0B2239]"
                >
                  {SWING_MPPT_CATALOG.map((mppt) => (
                    <option key={mppt.id} value={mppt.id}>
                      {mppt.label} (${mppt.priceUsd.toLocaleString('es-VE')})
                    </option>
                  ))}
                </select>
                <div className="mt-2.5 text-[11px] text-slate-600 font-mono-data">
                  Corriente PV→48V (×1,25): {sizing.mpptSafetyAmps.toFixed(1)} A /{' '}
                  {equipment.mpptMaxAmps} A
                </div>
              </div>
              <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between text-xs font-mono-data">
                <span className="text-slate-600">
                  Margen: {(equipment.mpptMaxAmps - sizing.mpptSafetyAmps).toFixed(1)} A
                </span>
                <span className="font-semibold text-[#0B2239]">
                  ${activeMpptPrice.toLocaleString('es-VE')}
                </span>
              </div>
            </div>
          </div>

          {/* Live Compatibility & Budget Strip */}
          <div className="bg-[#F5EFE4] border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <div className="inline-flex items-center gap-1.5 text-slate-700">
                <Sliders className="w-3.5 h-3.5 text-[#0284C7]" />
                <span>
                  Cobertura solar:{' '}
                  <strong
                    className={
                      sizing.pvCoverageRatio >= 1
                        ? 'text-emerald-700 font-mono-data'
                        : 'text-amber-700 font-mono-data'
                    }
                  >
                    {(sizing.pvCoverageRatio * 100).toFixed(0)}%
                  </strong>
                </span>
              </div>
              <div className="text-slate-700">
                Autonomía útil:{' '}
                <strong
                  className={
                    sizing.autonomyDays >= 1
                      ? 'text-emerald-700 font-mono-data'
                      : 'text-rose-700 font-mono-data'
                  }
                >
                  {sizing.autonomyDays.toFixed(2).replace('.', ',')} días
                </strong>
              </div>
              <div className="text-slate-700">
                Inversor:{' '}
                <strong
                  className={
                    sizing.totalNominalW <= equipment.inverterNominalW &&
                    sizing.totalPeakW <= equipment.inverterSurgeW
                      ? 'text-emerald-700'
                      : 'text-rose-700'
                  }
                >
                  {sizing.totalNominalW <= equipment.inverterNominalW &&
                  sizing.totalPeakW <= equipment.inverterSurgeW
                    ? 'Dentro de rango'
                    : 'Sobrecarga — ampliar inversor'}
                </strong>
              </div>
              <div className="text-slate-700">
                MPPT:{' '}
                <strong
                  className={
                    sizing.mpptSafetyAmps <= equipment.mpptMaxAmps
                      ? 'text-emerald-700'
                      : 'text-rose-700'
                  }
                >
                  {sizing.mpptSafetyAmps <= equipment.mpptMaxAmps
                    ? 'Adecuado'
                    : 'Insuficiente — subir amperaje'}
                </strong>
              </div>
            </div>

            <div className="font-mono-data text-xs font-semibold text-[#0B2239]">
              Núcleo Swing activo:{' '}
              <span className="text-[#0284C7]">
                ${activeSwingCoreUsd.toLocaleString('es-VE')} USD
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Gráficas: Horas Solares Pico (HSP) y Acceso a Simulador Dedicado 24h */}
      <div className="space-y-3">
        {onOpenSimulator && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F5EFE4] border border-slate-200 rounded-xl px-5 py-3.5">
            <div className="text-xs text-slate-700">
              <strong className="text-[#0B2239]">
                ¿Desea analizar en detalle el comportamiento hora a hora (00:00 – 23:00)?
              </strong>{' '}
              Abra el simulador exclusivo de carga/descarga, flujo neto y verificación COVENIN 200.
            </div>
            <button
              type="button"
              onClick={onOpenSimulator}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0284C7] text-white hover:bg-[#0369A1] cursor-pointer whitespace-nowrap"
            >
              Abrir Apartado Gráfica 24h →
            </button>
          </div>
        )}
        <SolarChartsPanel
          hourlyProfile={hourlyProfile}
          monthlyProfile={monthlyProfile}
          hspCubagua={hspCubagua}
          dailyDemandKwh={sizing.totalDailyKwh}
          pvDailyGenerationKwh={sizing.pvDailyGenerationKwh}
          selectedHour={hourOfDay}
          onSelectHour={onChangeHour}
        />
      </div>

      {/* Tabla 3: Especificaciones Técnicas del Inversor Híbrido Swing SPI Series */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-[#F5EFE4] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0B2239]">
              Tabla 3 · Especificaciones Técnicas del Inversor Híbrido marca SWING (SPI Series 5 kW Off-Grid)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Parámetros eléctricos de batería (48 VDC) y modo AC verificados con el Catálogo Swing Energy 2026 ($1.565 USD).
            </p>
          </div>
          <span className="font-mono-data text-xs text-[#0284C7] font-semibold">
            5.000 W cont. · 15.000 W pico (20 ms)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4 w-44">Tipo de Parámetro</th>
                <th className="py-3 px-4 w-72">Descripción</th>
                <th className="py-3 px-4">Especificación (Configuración Cubagua 48 VDC / 120 VAC)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td rowSpan={7} className="py-3 px-4 font-semibold text-[#0B2239] bg-[#F5EFE4]/60 align-middle border-r border-slate-100">
                  BATERÍA (BANCO 48 V)
                </td>
                <td className="py-2.5 px-4 font-medium text-slate-700">Voltaje nominal</td>
                <td className="py-2.5 px-4 font-mono-data text-[#0B2239]">48 VDC ({equipment.batteryCount} × Batería LiFePO4 48 V / 200 Ah · {sizing.batteryNominalKwh.toFixed(2).replace('.', ',')} kWh · {Math.round(sizing.backupHoursAvailable)} h respaldo)</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">Voltaje mínimo de arranque</td>
                <td className="py-2.5 px-4 font-mono-data text-slate-700">Ajustable entre 38 V – 50 V + 0,5 V en modo 48 VDC</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">Corte por bajo voltaje de batería</td>
                <td className="py-2.5 px-4 font-mono-data text-slate-700">Ajustable 38 V – 50 V · Valor por defecto: 40 V (modo 48 VDC)</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">Alarma por bajo voltaje de batería</td>
                <td className="py-2.5 px-4 font-mono-data text-slate-700">Ajustable 38 V – 50 V · Valor por defecto: 42 V (+0,5 V respecto al corte)</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">Alarma por alto voltaje de batería</td>
                <td className="py-2.5 px-4 font-mono-data text-slate-700">64 V para modo 48 VDC</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">Recuperación por alto voltaje</td>
                <td className="py-2.5 px-4 font-mono-data text-slate-700">62 V para modo 48 VDC</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">Tipo de batería compatible</td>
                <td className="py-2.5 px-4 font-mono-data text-slate-700">Litio LiFePO4 (instalado), AGM, Plomo-Ácido, Litio Ternaria</td>
              </tr>

              <tr className="border-t-2 border-slate-200">
                <td rowSpan={7} className="py-3 px-4 font-semibold text-[#0B2239] bg-[#F5EFE4]/60 align-middle border-r border-slate-100">
                  MODO AC / INVERSIÓN
                </td>
                <td className="py-2.5 px-4 font-medium text-slate-700">Forma de onda</td>
                <td className="py-2.5 px-4 font-mono-data text-[#0284C7] font-semibold">Onda senoidal pura (5.000 W nominal / 15.000 W rango pico 20 ms)</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">Voltaje de salida / entrada AC</td>
                <td className="py-2.5 px-4 font-mono-data text-slate-700">110 / 120 VAC ±20% (Cubagua monofásico) · Soporta 220/230/240 VAC</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">Voltaje de entrada bajo</td>
                <td className="py-2.5 px-4 font-mono-data text-slate-700">110/120 VAC: 70–90 VAC (ajustable), 80 VAC por defecto</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">Voltaje de entrada máximo</td>
                <td className="py-2.5 px-4 font-mono-data text-slate-700">110/120 VAC: 130–145 VAC (ajustable), 137 VAC por defecto</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">Frecuencia de operación</td>
                <td className="py-2.5 px-4 font-mono-data text-slate-700">50 Hz / 60 Hz (detección automática · 60 Hz red estación UDO)</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">Eficiencia (modo AC / inversor)</td>
                <td className="py-2.5 px-4 font-mono-data text-slate-700">&gt; 95% (modo AC) · Transformador toroidal baja pérdida</td>
              </tr>
              <tr>
                <td className="py-2.5 px-4 font-medium text-slate-700">Tiempo de transferencia AC ↔ DC</td>
                <td className="py-2.5 px-4 font-mono-data text-slate-700">≤ 8 ms (conmutación ininterrumpida para enlace satelital y radio VHF)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

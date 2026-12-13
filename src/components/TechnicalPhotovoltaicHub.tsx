import {
  Activity,
  Box,
  Calculator,
  Cpu,
  SlidersHorizontal,
} from 'lucide-react';
import { HD_VISUAL_ASSETS } from '../data/cubawattsBaseline';
import {
  AppSection,
  CircuitId,
  LoadItem,
  OperationalPhaseId,
  SizingSummary,
  SwingEquipmentSpec,
  TechnicalTabId,
} from '../types/solar';
import { EquipmentUnifilarView } from './EquipmentUnifilarView';
import { LoadCalculatorView } from './LoadCalculatorView';
import { Simulator24hView } from './Simulator24hView';
import { TechnicalJustificationView } from './TechnicalJustificationView';

interface TechnicalPhotovoltaicHubProps {
  activeTab: TechnicalTabId;
  onChangeTab: (tab: TechnicalTabId) => void;
  loads: LoadItem[];
  equipment: SwingEquipmentSpec;
  sizing: SizingSummary;
  hspCubagua: number;
  onChangeHsp: (val: number) => void;
  hourOfDay: number;
  onChangeHour: (h: number) => void;
  supplyDayMode: boolean;
  onToggleSupplyDay: () => void;
  activeCircuits: Record<CircuitId, boolean>;
  activePhases: Record<OperationalPhaseId, boolean>;
  onToggleCircuit: (cid: CircuitId) => void;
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
  onSelectPanelId: (panelId: string) => void;
  onResetBaseline: () => void;
  onNavigate: (section: AppSection) => void;
}

const TECH_TABS: Array<{
  id: TechnicalTabId;
  label: string;
  shortHint: string;
  icon: typeof Calculator;
}> = [
  {
    id: 'dimensionamiento',
    label: '1. Dimensionamiento Exacto',
    shortHint: 'Hoja técnica 21 parámetros',
    icon: Calculator,
  },
  {
    id: 'cargas',
    label: '2. Cuadro de Carga',
    shortHint: '10,24 kWh/d · Nevera 24 h',
    icon: SlidersHorizontal,
  },
  {
    id: 'unifilar',
    label: '3. Equipos y Unifilar',
    shortHint: 'Diagrama interactivo AC/DC',
    icon: Cpu,
  },
  {
    id: 'simulador',
    label: '4. Simulación 24h',
    shortHint: 'Curva solar y SoC',
    icon: Activity,
  },
];

export function TechnicalPhotovoltaicHub({
  activeTab,
  onChangeTab,
  loads,
  equipment,
  sizing,
  hspCubagua,
  onChangeHsp,
  hourOfDay,
  onChangeHour,
  supplyDayMode,
  onToggleSupplyDay,
  activeCircuits,
  activePhases,
  onToggleCircuit,
  onTogglePhase,
  onToggleLoad,
  onUpdateLoad,
  onAddLoad,
  onRemoveLoad,
  onReplaceLoads,
  onUpdateEquipment,
  onSelectPanelId,
  onResetBaseline,
  onNavigate,
}: TechnicalPhotovoltaicHubProps) {
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-7">
      {/* Chapter Header Banner */}
      <header className="border-b border-[#0284C7]/20 pb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl space-y-2">
          <div className="text-xs font-semibold text-[#0284C7]">
            Capítulo 02 · Ingeniería y Técnica Fotovoltaica
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B2239] leading-tight">
            Diseño Fotovoltaico Off-Grid para Cubagua
          </h2>
          <p className="text-sm text-[#3D566E] leading-relaxed">
            Ingeniería técnica organizada en 4 módulos interactivos: memoria de
            cálculo NOCT, cuadro de cargas, diagrama unifilar en 3 circuitos y
            simulación 24 horas.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('scene')}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B2239] text-white hover:bg-[#133454] cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
        >
          <Box className="w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
          Ver flujo eléctrico en Maqueta 3D
        </button>
      </header>

      {/* Concise 5-KPI Technical Executive Strip (Exact Excel Baseline) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="surface-card p-3.5">
          <div className="text-[11px] text-[#3D566E]">Inversor Off-Grid</div>
          <div className="mt-0.5 font-mono-data tabular-nums text-lg font-bold text-[#0B2239]">
            1 × {(equipment.inverterNominalW / 1000).toFixed(0)} kW
          </div>
          <div className="text-[11px] font-mono-data text-[#0284C7]">
            Req. 4,99 kW · 48 V
          </div>
        </div>
        <div className="surface-card p-3.5">
          <div className="text-[11px] text-[#3D566E]">Arreglo PV (NOCT)</div>
          <div className="mt-0.5 font-mono-data tabular-nums text-lg font-bold text-[#0B2239]">
            {equipment.panelCount} × 529 W
          </div>
          <div className="text-[11px] font-mono-data text-[#3D566E]">
            700 W STC · {hspCubagua.toFixed(0)} HSP → {sizing.pvDailyGenerationKwh.toFixed(2).replace('.', ',')} kWh/d
          </div>
        </div>
        <div className="surface-card p-3.5">
          <div className="text-[11px] text-[#3D566E]">Banco LiFePO4</div>
          <div className="mt-0.5 font-mono-data tabular-nums text-lg font-bold text-[#0B2239]">
            {equipment.batteryCount} × {equipment.batteryUnitVoltageV}V/{equipment.batteryUnitAh}Ah
          </div>
          <div className="text-[11px] font-mono-data text-emerald-700">
            {sizing.batteryNominalKwh.toFixed(2).replace('.', ',')} kWh · {Math.round(sizing.backupHoursAvailable)} h respaldo
          </div>
        </div>
        <div className="surface-card p-3.5">
          <div className="text-[11px] text-[#3D566E]">MPPT 100 A / 150 V</div>
          <div className="mt-0.5 font-mono-data tabular-nums text-base xl:text-lg font-bold text-emerald-700 whitespace-nowrap">
            {sizing.mpptTotalPanelsSupported} máx. · {sizing.mpptSurplusPanels} sobr.
          </div>
          <div className="text-[11px] font-mono-data text-[#3D566E]">
            {sizing.mpptParallelArraysSupported} arreglos × {sizing.mpptStringsSupported} strings
          </div>
        </div>
        <div className="surface-card p-3.5 col-span-2 lg:col-span-1">
          <div className="text-[11px] text-[#3D566E]">Demanda / Pico ×4</div>
          <div className="mt-0.5 font-mono-data tabular-nums text-lg font-bold text-[#0284C7]">
            {sizing.totalDailyKwh.toFixed(2).replace('.', ',')} kWh/d
          </div>
          <div className="text-[11px] font-mono-data text-[#3D566E]">
            Pico {sizing.totalPeakW.toLocaleString('es-VE')} W · {Math.round(sizing.pvCoverageRatio * 100)}% cob.
          </div>
        </div>
      </div>

      {/* Focused 4-Tab Navigation Bar */}
      <div
        role="tablist"
        aria-label="Módulos de Ingeniería Fotovoltaica"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 p-1.5 bg-[#EFE6D6] border border-[#0284C7]/20 rounded-xl"
      >
        {TECH_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangeTab(tab.id)}
              className={`tactile-select text-left px-3.5 py-2.5 rounded-lg flex items-start gap-2.5 cursor-pointer transition-[transform,background-color,color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
                active
                  ? 'tactile-selected bg-[#0B2239] text-[#FAF7F2]'
                  : 'bg-[#FFFDF9]/80 text-[#0B2239] hover:bg-[#FFFDF9]'
              }`}
            >
              <Icon
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  active ? 'text-[#7DD3FC]' : 'text-[#0284C7]'
                }`}
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{tab.label}</div>
                <div
                  className={`text-[10px] truncate mt-0.5 ${
                    active ? 'text-[#CBD5E1]' : 'text-[#3D566E]'
                  }`}
                >
                  {tab.shortHint}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Technical Tab Content (Clean, Uncluttered Single Panel) */}
      <div className="animate-text-swap" key={activeTab}>
        {activeTab === 'dimensionamiento' && (
          <div className="space-y-6">
            {/* Compact 3-Card Photorealistic AI Technical Renders Strip */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <figure className="surface-card overflow-hidden flex flex-col">
                <div className="aspect-[16/10] bg-[#EFE6D6] overflow-hidden">
                  <img
                    src={HD_VISUAL_ASSETS.swingCatalogTechwall}
                    alt="Interior de sala técnica Swing Energy con inversor SPI 5 kW, MPPT 100 A y batería 48 V 200 Ah"
                    width={800}
                    height={500}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="p-3 text-xs">
                  <div className="font-semibold text-[#0B2239]">
                    Núcleo Swing Energy · Sala Técnica IP65
                  </div>
                  <div className="text-[11px] text-[#3D566E] mt-0.5">
                    SPI 5 kW + MPPT 100 A/150 V + 2× Rack LiFePO4 48 V / 200 Ah (36 h)
                  </div>
                </figcaption>
              </figure>

              <figure className="surface-card overflow-hidden flex flex-col">
                <div className="aspect-[16/10] bg-[#EFE6D6] overflow-hidden">
                  <img
                    src={HD_VISUAL_ASSETS.breaker3Phase}
                    alt="Tablero AC 120 V NEMA 4X con breakers de 3 circuitos, diferencial GFCI y SPD AC Tipo II"
                    width={800}
                    height={500}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="p-3 text-xs">
                  <div className="font-semibold text-[#0B2239]">
                    Tablero AC 120 V · Breakers + SPD + GFCI
                  </div>
                  <div className="text-[11px] text-[#3D566E] mt-0.5">
                    Main 50 A, SPD AC II, GFCI 30 mA y 3 circuitos aislados
                  </div>
                </figcaption>
              </figure>

              <figure className="surface-card overflow-hidden flex flex-col">
                <div className="aspect-[16/10] bg-[#EFE6D6] overflow-hidden">
                  <img
                    src={HD_VISUAL_ASSETS.coldPumpRoom}
                    alt="Cuarto 1 con nevera de conservación en Circuito 2 y bomba de agua 1/2 HP en Circuito 3"
                    width={800}
                    height={500}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="p-3 text-xs">
                  <div className="font-semibold text-[#0B2239]">
                    Cuarto 1 · Nevera (Cto. 2) y Bomba 1/2 HP (Cto. 3)
                  </div>
                  <div className="text-[11px] text-[#3D566E] mt-0.5">
                    Cargas inductivas (×4 arranque) separadas con breakers 20 A curva C
                  </div>
                </figcaption>
              </figure>
            </div>

            <div className="-mx-4 sm:-mx-6 -my-6">
              <TechnicalJustificationView
                equipment={equipment}
                sizing={sizing}
                hspCubagua={hspCubagua}
              />
            </div>
          </div>
        )}

        {activeTab === 'cargas' && (
          <div className="-mx-4 sm:-mx-6 -my-6">
            <LoadCalculatorView
              loads={loads}
              equipment={equipment}
              sizing={sizing}
              hspCubagua={hspCubagua}
              onChangeHsp={onChangeHsp}
              hourOfDay={hourOfDay}
              onChangeHour={onChangeHour}
              supplyDayMode={supplyDayMode}
              onToggleSupplyDay={onToggleSupplyDay}
              activePhases={activePhases}
              onTogglePhase={onTogglePhase}
              onToggleLoad={onToggleLoad}
              onUpdateLoad={onUpdateLoad}
              onAddLoad={onAddLoad}
              onRemoveLoad={onRemoveLoad}
              onReplaceLoads={onReplaceLoads}
              onUpdateEquipment={onUpdateEquipment}
              onResetBaseline={onResetBaseline}
              onOpenSimulator={() => onChangeTab('simulador')}
            />
          </div>
        )}

        {activeTab === 'unifilar' && (
          <div className="-mx-4 sm:-mx-6 -my-6">
            <EquipmentUnifilarView
              equipment={equipment}
              sizing={sizing}
              onSelectPanelId={onSelectPanelId}
              activeCircuits={activeCircuits}
              activePhases={activePhases}
              onToggleCircuit={onToggleCircuit}
              onTogglePhase={onTogglePhase}
              onOpenScene={() => onNavigate('scene')}
              onOpenJustification={() => onChangeTab('dimensionamiento')}
            />
          </div>
        )}

        {activeTab === 'simulador' && (
          <div className="-mx-4 sm:-mx-6 -my-6">
            <Simulator24hView
              loads={loads}
              equipment={equipment}
              sizing={sizing}
              hspCubagua={hspCubagua}
              hourOfDay={hourOfDay}
              onChangeHour={onChangeHour}
              supplyDayMode={supplyDayMode}
              onUpdateEquipment={onUpdateEquipment}
              onNavigate={onNavigate}
              onOpenUnifilar={() => onChangeTab('unifilar')}
            />
          </div>
        )}
      </div>
    </div>
  );
}

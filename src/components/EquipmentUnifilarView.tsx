import { useState } from 'react';
import { Box } from 'lucide-react';
import {
  CIRCUITS_META,
  ENERGY_FLOW_STAGES,
  PHASE_ORDER,
  PHASES_META,
  SWING_PANEL_CATALOG,
  UNIFILAR_CONDUCTORS,
} from '../data/cubawattsBaseline';
import {
  CircuitId,
  OperationalPhaseId,
  SizingSummary,
  SwingEquipmentSpec,
} from '../types/solar';

interface EquipmentUnifilarViewProps {
  equipment: SwingEquipmentSpec;
  sizing: SizingSummary;
  onSelectPanelId: (panelId: string) => void;
  activeCircuits: Record<CircuitId, boolean>;
  activePhases: Record<OperationalPhaseId, boolean>;
  onToggleCircuit: (cid: CircuitId) => void;
  onTogglePhase: (pid: OperationalPhaseId) => void;
  onOpenScene?: () => void;
  onOpenJustification?: () => void;
}

type TechnicalTab = 'conductors' | 'pipeline';

export function EquipmentUnifilarView({
  equipment,
  sizing,
  onSelectPanelId,
  activeCircuits,
  activePhases,
  onToggleCircuit,
  onTogglePhase,
  onOpenScene,
  onOpenJustification,
}: EquipmentUnifilarViewProps) {
  const [activeTab, setActiveTab] = useState<TechnicalTab>('conductors');

  const selectedPanel =
    SWING_PANEL_CATALOG.find((p) => p.id === equipment.selectedPanelId) ??
    SWING_PANEL_CATALOG[0];
  const panelNoctW =
    selectedPanel.noctPowerW ?? Math.round(selectedPanel.powerW * 0.7557);

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-12 space-y-8">
      {/* Header + 3D Cross-Link */}
      <div className="border-b border-[#0284C7]/15 pb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#3D566E]">
            Catálogo Swing Energy 2026 · Gabinetes IP65 · Cableado H1Z2Z2-K · COVENIN 200
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B2239] mt-1">
            Arquitectura Técnica y Diagrama Unifilar
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#EFE6D6] border border-[#0284C7]/18 rounded-lg">
            {SWING_PANEL_CATALOG.map((option) => {
              const selected = option.id === equipment.selectedPanelId;
              const totalCost = option.unitPriceUsd * equipment.panelCount;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onSelectPanelId(option.id)}
                  className={`tactile-select px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
                    selected
                      ? 'tactile-selected bg-[#0B2239] text-white'
                      : 'text-[#3D566E] hover:text-[#0B2239]'
                  }`}
                >
                  {option.powerW} W ({option.noctPowerW ?? Math.round(option.powerW * 0.756)} NOCT) · ${totalCost}
                </button>
              );
            })}
          </div>

          {onOpenJustification && (
            <button
              type="button"
              onClick={onOpenJustification}
              className="tactile-select inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#0B2239]/25 bg-[#F5EFE4] text-[#0B2239] hover:bg-[#0B2239] hover:text-white transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
            >
              Ver Justificación de Cálculo
            </button>
          )}

          {onOpenScene && (
            <button
              type="button"
              onClick={onOpenScene}
              className="tactile-select inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#0284C7]/30 bg-[#FFFDF9] text-[#0284C7] hover:bg-[#0284C7] hover:text-white transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
            >
              <Box className="w-3.5 h-3.5" />
              Ver equipos en Maqueta 3D
            </button>
          )}
        </div>
      </div>

      {/* Compact 4-Metric Spec Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-0 sm:divide-x divide-[#0284C7]/15 surface-card px-5 py-4">
        <div className="sm:pr-5">
          <div className="text-xs text-[#3D566E]">Arreglo Solar {equipment.seriesCount}S{equipment.parallelStrings}P</div>
          <div className="mt-1 font-mono-data tabular-nums text-lg font-semibold text-[#0B2239]">
            {equipment.panelCount} × {selectedPanel.powerW} W ({panelNoctW} W NOCT)
          </div>
          <div className="mt-0.5 text-[11px] font-mono-data tabular-nums text-[#0284C7]">
            {sizing.arrayVmpV.toFixed(1)} Vmp / {sizing.arrayVocV.toFixed(1)} Voc · {sizing.pvNoctKw.toFixed(2)} kW NOCT
          </div>
        </div>

        <div className="sm:px-5">
          <div className="text-xs text-[#3D566E]">Inversor Off-Grid 110/120 V</div>
          <div className="mt-1 font-mono-data tabular-nums text-lg font-semibold text-[#0B2239]">
            1 × SPI 5.000 W (48 V)
          </div>
          <div className="mt-0.5 text-[11px] font-mono-data tabular-nums text-[#3D566E]">
            Req. 4,99 kW · Pico 15.000 W (Carga {sizing.totalPeakW.toLocaleString('es-VE')} W)
          </div>
        </div>

        <div className="sm:px-5">
          <div className="text-xs text-[#3D566E]">Banco LiFePO4 ({Math.round(sizing.backupHoursAvailable)} h Respaldo)</div>
          <div className="mt-1 font-mono-data tabular-nums text-lg font-semibold text-[#0B2239]">
            {equipment.batteryCount} × {equipment.batteryUnitVoltageV} V / {equipment.batteryUnitAh} Ah
          </div>
          <div className="mt-0.5 text-[11px] font-mono-data tabular-nums text-[#3D566E]">
            {sizing.batteryNominalKwh.toFixed(2).replace('.', ',')} kWh nom. · {sizing.batteryUsableKwh.toFixed(2).replace('.', ',')} kWh útiles (80% DoD)
          </div>
        </div>

        <div className="sm:pl-5">
          <div className="text-xs text-[#3D566E]">MPPT Interno 100 A / 150 V</div>
          <div className="mt-1 font-mono-data tabular-nums text-lg font-semibold text-[#0B2239]">
            {sizing.mpptParallelArraysSupported} arreglos × {sizing.mpptStringsSupported} strings = {sizing.mpptTotalPanelsSupported} máx.
          </div>
          <div className="mt-0.5 text-[11px] font-mono-data tabular-nums text-emerald-700 font-medium">
            {equipment.panelCount} instalados · {sizing.mpptSurplusPanels} sobrantes
          </div>
        </div>
      </div>

      {/* Primary Anchor: Interactive SVG Diagrama Unifilar */}
      <div className="surface-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#0B2239]">
              Diagrama Unifilar Interactivo · 3 Circuitos Independientes
            </h3>
            <p className="text-xs text-[#3D566E] mt-0.5">
              Aísla cualquier circuito o rama C1–C4 para comprobar su selectividad y reflejo en tiempo real sobre el tablero de la maqueta 3D.
            </p>
          </div>
          <div className="text-xs font-mono-data text-[#3D566E]">
            IP65 · Inox 316 · Tierra &lt; 5 Ω
          </div>
        </div>

        {/* 3-Circuit Quick Isolation Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {PHASE_ORDER.map((pid) => {
            const pMeta = PHASES_META[pid];
            const isOn = activePhases[pid];
            const phaseNomW = pMeta.circuits.reduce(
              (acc, cid) => acc + sizing.circuitBreakdown[cid].nominalW,
              0,
            );
            return (
              <button
                key={pid}
                type="button"
                onClick={() => onTogglePhase(pid)}
                className={`tactile-select text-left px-4 py-3 rounded-xl border cursor-pointer flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
                  isOn
                    ? 'tactile-selected bg-[#F5EFE4] border-[#0284C7]/45'
                    : 'bg-slate-100 border-slate-200 opacity-75'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-mono-data font-semibold text-[#0B2239] truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: isOn ? pMeta.colorHex : '#94A3B8' }}
                    />
                    {pMeta.code} · {pMeta.shortTitle}
                  </div>
                  <div className="text-[11px] text-[#3D566E] mt-0.5 truncate">
                    {pMeta.protectionSpec}
                  </div>
                </div>
                <div className="text-right font-mono-data tabular-nums shrink-0">
                  <div className="text-xs font-semibold text-[#0B2239]">
                    {isOn ? `${phaseNomW} W` : 'Aislado'}
                  </div>
                  <div className="text-[10px] text-[#0284C7]">
                    {isOn ? 'Activo' : 'Activar'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Line Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-mono-data text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          <span className="font-semibold text-[#0B2239]">Líneas:</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-1 rounded-full bg-[#EF4444]" />
            DC Solar FV
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-1 rounded-full bg-[#A855F7]" />
            DC Bus 48 V
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-1 rounded-full bg-[#38BDF8]" />
            AC Troncal 120 V
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-1 rounded-full bg-[#F59E0B]" />
            Cto. 1 · Lum/Tomas
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-1 rounded-full bg-[#06B6D4]" />
            Cto. 2 · Neveras
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-1 rounded-full bg-[#2563EB]" />
            Cto. 3 · Bomba
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-1 rounded-full bg-[#16A34A]" />
            Tierra PE
          </span>
        </div>

        {/* Interactive Unifilar SVG */}
        <div className="overflow-x-auto border border-slate-100 rounded-lg bg-[#FAFBF9] p-4">
          <svg
            viewBox="0 0 1160 445"
            className="w-full min-w-[880px] h-auto select-none"
            role="img"
            aria-label="Diagrama unifilar Solar Cubawatts por 3 circuitos independientes"
          >
            {/* PV Array Block */}
            <rect x="20" y="65" width="180" height="105" rx="8" fill="#FFFFFF" stroke="#EF4444" strokeWidth="1.8" />
            <text x="110" y="92" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0B2239">
              ARREGLO PV {equipment.seriesCount}S{equipment.parallelStrings}P
            </text>
            <text x="110" y="112" textAnchor="middle" fontSize="11" fill="#475569">
              {equipment.panelCount} × {selectedPanel.powerW} W ({panelNoctW} W NOCT)
            </text>
            <text x="110" y="132" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#DC2626">
              {sizing.arrayVmpV.toFixed(1)} Vmp / {sizing.arrayVocV.toFixed(1)} Voc
            </text>
            <text x="110" y="150" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#475569">
              Techo Galvalume · Inox 316
            </text>

            {/* Line PV -> Combinadora IP65 */}
            <line x1="200" y1="118" x2="245" y2="118" stroke="#EF4444" strokeWidth="3" />
            <rect x="245" y="65" width="150" height="105" rx="8" fill="#FEF2F2" stroke="#EF4444" strokeWidth="1.6" />
            <text x="320" y="88" textAnchor="middle" fontSize="11" fontWeight="700" fill="#7F1D1D">
              COMBINADORA IP65
            </text>
            <text x="320" y="106" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#475569">
              2× Fusible gPV 20A
            </text>
            <text x="320" y="123" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#475569">
              Secc. DC 40A (1000V)
            </text>
            <rect x="262" y="133" width="116" height="24" rx="4" fill="#EA580C" />
            <text x="320" y="149" textAnchor="middle" fontSize="10" fontWeight="700" fontFamily="monospace" fill="#FFFFFF">
              SPD DC II · 1000V
            </text>
            {/* PE Tap from Combiner SPD DC to Ground Bus (y=404, cleanly below Battery Box) */}
            <line x1="320" y1="170" x2="320" y2="404" stroke="#16A34A" strokeWidth="2" strokeDasharray="4 3" />

            {/* Line Combinadora -> Breaker DC 63A & SPD DC 150V -> MPPT 100A */}
            <line x1="395" y1="118" x2="445" y2="118" stroke="#EF4444" strokeWidth="3" />
            <rect x="403" y="96" width="34" height="16" rx="3" fill="#DC2626" />
            <text x="420" y="107" textAnchor="middle" fontSize="8.5" fontWeight="700" fontFamily="monospace" fill="#FFFFFF">
              63A
            </text>
            <rect x="445" y="65" width="160" height="105" rx="8" fill="#0B2239" stroke="#A855F7" strokeWidth="1.5" />
            <text x="525" y="90" textAnchor="middle" fontSize="12" fontWeight="700" fill="#FFFFFF">
              MPPT {equipment.mpptMaxAmps} A / {equipment.mpptMaxVoc} V
            </text>
            <text x="525" y="109" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#C084FC">
              Cap: {sizing.mpptTotalPanelsSupported} uds. ({sizing.mpptSurplusPanels} sobr.)
            </text>
            <text x="525" y="127" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#CBD5E1">
              Brk 63A IN · 125A OUT
            </text>
            <rect x="466" y="136" width="118" height="22" rx="4" fill="#EA580C" />
            <text x="525" y="151" textAnchor="middle" fontSize="9.5" fontWeight="700" fontFamily="monospace" fill="#FFFFFF">
              SPD DC II · 150V
            </text>
            {/* PE Tap from MPPT SPD DC routed cleanly around left of Battery Box down to Ground Bus */}
            <polyline points="466,170 466,198 375,198 375,404" fill="none" stroke="#16A34A" strokeWidth="1.8" strokeDasharray="4 3" />

            {/* DC Bus 48V */}
            <line x1="525" y1="170" x2="525" y2="225" stroke="#A855F7" strokeWidth="3.2" />
            <line x1="440" y1="225" x2="730" y2="225" stroke="#A855F7" strokeWidth="4.2" />
            <text x="585" y="216" textAnchor="middle" fontSize="10" fontWeight="700" fill="#7E22CE">
              BARRA DC 48 V NOMINAL (LiFePO4 48 V)
            </text>

            {/* Battery Bank Branch */}
            <line x1="490" y1="225" x2="490" y2="270" stroke="#A855F7" strokeWidth="3" />
            <rect x="400" y="270" width="180" height="92" rx="8" fill="#FAF5FF" stroke="#A855F7" strokeWidth="1.6" />
            <text x="490" y="295" textAnchor="middle" fontSize="11" fontWeight="700" fill="#4C1D95">
              BANCO {equipment.batteryCount}× LiFePO4 (48V)
            </text>
            <text x="490" y="313" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#475569">
              {equipment.batteryUnitVoltageV} V / {equipment.batteryUnitAh} Ah · AWG 2/0
            </text>
            <text x="490" y="331" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#7E22CE">
              {sizing.batteryNominalKwh.toFixed(2)} kWh ({sizing.batteryUsableKwh.toFixed(2)} útiles)
            </text>
            <text x="490" y="348" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#475569">
              Respaldo {Math.round(sizing.backupHoursAvailable)} h · MCCB 125A
            </text>

            {/* SPI 5kW Inverter */}
            <line x1="690" y1="225" x2="690" y2="170" stroke="#A855F7" strokeWidth="3" />
            <rect x="645" y="65" width="160" height="105" rx="8" fill="#0369A1" stroke="#38BDF8" strokeWidth="1.5" />
            <text x="725" y="93" textAnchor="middle" fontSize="12" fontWeight="700" fill="#FFFFFF">
              INVERSOR SPI 5 kW
            </text>
            <text x="725" y="113" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#E0F2FE">
              Off-Grid 48V → 120V AC
            </text>
            <text x="725" y="132" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#FFFFFF">
              Pico máx: 15.000 W
            </text>
            <text x="725" y="150" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#CCFBF1">
              Pico carga: {sizing.totalPeakW} W
            </text>

            {/* Grounding COVENIN 200 (Positioned cleanly at y=404 below Battery Box — zero text overlap!) */}
            <line x1="255" y1="404" x2="833" y2="404" stroke="#16A34A" strokeWidth="2" strokeDasharray="5 4" />
            <rect x="20" y="372" width="235" height="60" rx="6" fill="#ECFDF5" stroke="#16A34A" strokeWidth="1.5" />
            <text x="137" y="396" textAnchor="middle" fontSize="11" fontWeight="700" fill="#166534">
              PUESTA A TIERRA COVENIN 200
            </text>
            <text x="137" y="415" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#15803D">
              AWG 6 Cu · Barra 5/8&quot; × 2,4m (&lt;5Ω)
            </text>

            {/* AC Main Bus + Main 50A + GFCI 30mA + SPD AC Tipo II 120V */}
            <line x1="805" y1="118" x2="862" y2="118" stroke="#38BDF8" strokeWidth="3.2" />
            <rect x="807" y="88" width="50" height="20" rx="3" fill="#0B2239" />
            <text x="832" y="101" textAnchor="middle" fontSize="9" fontWeight="700" fontFamily="monospace" fill="#FFFFFF">
              50A AC
            </text>
            <rect x="806" y="130" width="52" height="20" rx="3" fill="#0D7A7E" />
            <text x="832" y="143" textAnchor="middle" fontSize="8.5" fontWeight="700" fontFamily="monospace" fill="#FFFFFF">
              GFCI 30mA
            </text>
            <rect x="803" y="156" width="58" height="22" rx="3" fill="#EA580C" />
            <text x="832" y="170" textAnchor="middle" fontSize="8" fontWeight="700" fontFamily="monospace" fill="#FFFFFF">
              SPD AC 120V
            </text>
            {/* PE Tap from AC SPD to Ground Bus */}
            <line x1="832" y1="178" x2="832" y2="404" stroke="#16A34A" strokeWidth="1.8" strokeDasharray="4 3" />
            <line x1="862" y1="54" x2="862" y2="386" stroke="#38BDF8" strokeWidth="4" />

            {/* CIRCUITO 1 */}
            <g>
              <rect
                x="882"
                y="18"
                width="262"
                height="168"
                rx="8"
                fill={activePhases.F1 ? '#FFFBEB' : '#F1F5F9'}
                stroke={activePhases.F1 ? '#F59E0B' : '#CBD5E1'}
                strokeWidth="1.4"
                strokeDasharray="4 3"
              />
              <text
                x="894"
                y="34"
                fontSize="10"
                fontWeight="700"
                fill={activePhases.F1 ? '#B45309' : '#64748B'}
                onClick={() => onTogglePhase('F1')}
                style={{ cursor: 'pointer' }}
              >
                CIRCUITO 1 · LUMINARIAS, TOMAS Y CARGADORES
              </text>

              <line
                x1="862"
                y1="68"
                x2="896"
                y2="68"
                stroke={activeCircuits.C3 ? CIRCUITS_META.C3.colorHex : '#CBD5E1'}
                strokeWidth="3"
              />
              <g onClick={() => onToggleCircuit('C3')} style={{ cursor: 'pointer' }}>
                <rect
                  x="896"
                  y="44"
                  width="236"
                  height="52"
                  rx="6"
                  fill={activeCircuits.C3 ? '#FFFFFF' : '#F1F5F9'}
                  stroke={activeCircuits.C3 ? CIRCUITS_META.C3.colorHex : '#CBD5E1'}
                  strokeWidth="1.6"
                />
                <text x="906" y="63" fontSize="11" fontWeight="700" fill={activeCircuits.C3 ? '#0B2239' : '#64748B'}>
                  C3 · Iluminación 4 LED (10 W)
                </text>
                <text x="906" y="80" fontSize="10" fontFamily="monospace" fill={activeCircuits.C3 ? '#B45309' : '#94A3B8'}>
                  15A · AWG 14 · Muelle/Casa
                </text>
                <text x="1122" y="63" textAnchor="end" fontSize="10" fontWeight="600" fontFamily="monospace" fill={activeCircuits.C3 ? '#0B2239' : '#94A3B8'}>
                  {activeCircuits.C3 ? `${sizing.circuitBreakdown.C3.nominalW}W` : 'OFF'}
                </text>
                <text x="1122" y="80" textAnchor="end" fontSize="10" fontFamily="monospace" fill="#64748B">
                  {sizing.circuitBreakdown.C3.dailyWh} Wh
                </text>
              </g>

              <line
                x1="862"
                y1="138"
                x2="896"
                y2="138"
                stroke={activeCircuits.C4 ? CIRCUITS_META.C4.colorHex : '#CBD5E1'}
                strokeWidth="3"
              />
              <g onClick={() => onToggleCircuit('C4')} style={{ cursor: 'pointer' }}>
                <rect
                  x="896"
                  y="112"
                  width="236"
                  height="58"
                  rx="6"
                  fill={activeCircuits.C4 ? '#FFFFFF' : '#F1F5F9'}
                  stroke={activeCircuits.C4 ? CIRCUITS_META.C4.colorHex : '#CBD5E1'}
                  strokeWidth="1.6"
                />
                <text x="906" y="131" fontSize="11" fontWeight="700" fill={activeCircuits.C4 ? '#0B2239' : '#64748B'}>
                  C4 · Vent., Comms, USB 10p
                </text>
                <text x="906" y="149" fontSize="10" fontFamily="monospace" fill={activeCircuits.C4 ? '#B45309' : '#94A3B8'}>
                  20A + GFCI · AWG 12 THHN
                </text>
                <text x="1122" y="131" textAnchor="end" fontSize="10" fontWeight="600" fontFamily="monospace" fill={activeCircuits.C4 ? '#0B2239' : '#94A3B8'}>
                  {activeCircuits.C4 ? `${sizing.circuitBreakdown.C4.nominalW}W` : 'OFF'}
                </text>
                <text x="1122" y="149" textAnchor="end" fontSize="10" fontFamily="monospace" fill="#64748B">
                  {sizing.circuitBreakdown.C4.dailyWh} Wh
                </text>
              </g>
            </g>

            {/* CIRCUITO 2 */}
            <g>
              <rect
                x="882"
                y="200"
                width="262"
                height="94"
                rx="8"
                fill={activePhases.F2 ? '#ECFEFF' : '#F1F5F9'}
                stroke={activePhases.F2 ? '#06B6D4' : '#CBD5E1'}
                strokeWidth="1.4"
                strokeDasharray="4 3"
              />
              <text
                x="894"
                y="216"
                fontSize="10"
                fontWeight="700"
                fill={activePhases.F2 ? '#0E7490' : '#64748B'}
                onClick={() => onTogglePhase('F2')}
                style={{ cursor: 'pointer' }}
              >
                CIRCUITO 2 · NEVERAS (CADENA DE FRÍO)
              </text>
              <line
                x1="862"
                y1="252"
                x2="896"
                y2="252"
                stroke={activeCircuits.C1 ? CIRCUITS_META.C1.colorHex : '#CBD5E1'}
                strokeWidth="3"
              />
              <g onClick={() => onToggleCircuit('C1')} style={{ cursor: 'pointer' }}>
                <rect
                  x="896"
                  y="226"
                  width="236"
                  height="52"
                  rx="6"
                  fill={activeCircuits.C1 ? '#FFFFFF' : '#F1F5F9'}
                  stroke={activeCircuits.C1 ? CIRCUITS_META.C1.colorHex : '#CBD5E1'}
                  strokeWidth="1.6"
                />
                <text x="906" y="245" fontSize="11" fontWeight="700" fill={activeCircuits.C1 ? '#0B2239' : '#64748B'}>
                  C1 · Nevera Conservación
                </text>
                <text x="906" y="262" fontSize="10" fontFamily="monospace" fill={activeCircuits.C1 ? '#0E7490' : '#94A3B8'}>
                  20A Curva C · AWG 12 THHN
                </text>
                <text x="1122" y="245" textAnchor="end" fontSize="10" fontWeight="600" fontFamily="monospace" fill={activeCircuits.C1 ? '#0B2239' : '#94A3B8'}>
                  {activeCircuits.C1 ? `${sizing.circuitBreakdown.C1.nominalW}W` : 'OFF'}
                </text>
                <text x="1122" y="262" textAnchor="end" fontSize="10" fontFamily="monospace" fill="#64748B">
                  {sizing.circuitBreakdown.C1.dailyWh} Wh
                </text>
              </g>
            </g>

            {/* CIRCUITO 3 */}
            <g>
              <rect
                x="882"
                y="308"
                width="262"
                height="94"
                rx="8"
                fill={activePhases.F3 ? '#EFF6FF' : '#F1F5F9'}
                stroke={activePhases.F3 ? '#2563EB' : '#CBD5E1'}
                strokeWidth="1.4"
                strokeDasharray="4 3"
              />
              <text
                x="894"
                y="324"
                fontSize="10"
                fontWeight="700"
                fill={activePhases.F3 ? '#1D4ED8' : '#64748B'}
                onClick={() => onTogglePhase('F3')}
                style={{ cursor: 'pointer' }}
              >
                CIRCUITO 3 · BOMBA DE AGUA (SISTEMA HÍDRICO)
              </text>
              <line
                x1="862"
                y1="360"
                x2="896"
                y2="360"
                stroke={activeCircuits.C2 ? CIRCUITS_META.C2.colorHex : '#CBD5E1'}
                strokeWidth="3"
              />
              <g onClick={() => onToggleCircuit('C2')} style={{ cursor: 'pointer' }}>
                <rect
                  x="896"
                  y="334"
                  width="236"
                  height="52"
                  rx="6"
                  fill={activeCircuits.C2 ? '#FFFFFF' : '#F1F5F9'}
                  stroke={activeCircuits.C2 ? CIRCUITS_META.C2.colorHex : '#CBD5E1'}
                  strokeWidth="1.6"
                />
                <text x="906" y="353" fontSize="11" fontWeight="700" fill={activeCircuits.C2 ? '#0B2239' : '#64748B'}>
                  C2 · Bomba de Agua 1/2 HP
                </text>
                <text x="906" y="370" fontSize="10" fontFamily="monospace" fill={activeCircuits.C2 ? '#1D4ED8' : '#94A3B8'}>
                  20A Curva C · AWG 10 THHN
                </text>
                <text x="1122" y="353" textAnchor="end" fontSize="10" fontWeight="600" fontFamily="monospace" fill={activeCircuits.C2 ? '#0B2239' : '#94A3B8'}>
                  {activeCircuits.C2 ? `${sizing.circuitBreakdown.C2.nominalW}W` : 'OFF'}
                </text>
                <text x="1122" y="370" textAnchor="end" fontSize="10" fontFamily="monospace" fill="#64748B">
                  {sizing.circuitBreakdown.C2.dailyWh} Wh
                </text>
              </g>
            </g>
          </svg>
        </div>
      </div>

      {/* Consolidated Tabbed Engineering Reference (Eliminates Stacked Redundant Sections) */}
      <div className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/90 bg-[#F5EFE4]/70 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#0B2239]">
              Detalle Eléctrico de Canalización y Flujo
            </h3>
            <p className="text-xs text-[#3D566E]">
              Alterna entre calibres/protecciones del unifilar o la secuencia completa desde el sol hasta los equipos.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#EFE6D6] border border-[#0284C7]/15 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveTab('conductors')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
                activeTab === 'conductors'
                  ? 'bg-white text-[#0B2239] shadow-xs font-semibold'
                  : 'text-[#3D566E] hover:text-[#0B2239]'
              }`}
            >
              Conductores y Breakers (5 tramos)
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pipeline')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
                activeTab === 'pipeline'
                  ? 'bg-white text-[#0B2239] shadow-xs font-semibold'
                  : 'text-[#3D566E] hover:text-[#0B2239]'
              }`}
            >
              Cadena Sol → Carga (7 etapas)
            </button>
          </div>
        </div>

        {activeTab === 'conductors' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F5EFE4]/50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Tramo eléctrico</th>
                  <th className="py-3 px-3">Tensión</th>
                  <th className="py-3 px-3">Corriente</th>
                  <th className="py-3 px-3">Conductor especificado</th>
                  <th className="py-3 px-3">Protección / Breaker</th>
                  <th className="py-3 px-4">Normativa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {UNIFILAR_CONDUCTORS.map((row) => (
                  <tr key={row.segment} className="hover:bg-[#F9FAF8] transition-colors">
                    <td className="py-3 px-4 font-medium text-[#0B2239]">
                      {row.segment}
                    </td>
                    <td className="py-3 px-3 font-mono-data tabular-nums text-xs text-slate-600">
                      {row.voltage}
                    </td>
                    <td className="py-3 px-3 font-mono-data tabular-nums text-xs text-slate-600">
                      {row.current}
                    </td>
                    <td className="py-3 px-3 font-mono-data text-xs font-medium text-[#0284C7]">
                      {row.conductor}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700">
                      {row.protection}
                    </td>
                    <td className="py-3 px-4 font-mono-data text-xs text-slate-500">
                      {row.standard}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F5EFE4]/50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-4">Etapa</th>
                  <th className="py-3 px-3">Equipo en Cadena</th>
                  <th className="py-3 px-3">Parámetros Eléctricos</th>
                  <th className="py-3 px-3">Protección y Cable</th>
                  <th className="py-3 px-4">Función</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ENERGY_FLOW_STAGES.map((st) => (
                  <tr key={st.step} className="hover:bg-[#F9FAF8] transition-colors align-top">
                    <td className="py-3 px-4 font-mono-data font-semibold text-[#0284C7] whitespace-nowrap">
                      {st.step}. {st.stageTitle}
                    </td>
                    <td className="py-3 px-3 font-medium text-[#0B2239]">
                      {st.equipmentName}
                    </td>
                    <td className="py-3 px-3 font-mono-data tabular-nums text-slate-700">
                      {st.electricalValues}
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      {st.protectionAndCable}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {st.feedsTarget}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

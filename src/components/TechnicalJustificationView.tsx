import { useState } from 'react';
import { Calculator, CheckCircle2, Cpu, BatteryCharging, Sun, ShieldCheck } from 'lucide-react';
import {
  PROJECT_METADATA,
  SWING_PANEL_CATALOG,
  TECHNICAL_JUSTIFICATION_DATA,
} from '../data/cubawattsBaseline';
import { SizingSummary, SwingEquipmentSpec } from '../types/solar';

interface TechnicalJustificationViewProps {
  equipment: SwingEquipmentSpec;
  sizing: SizingSummary;
  hspCubagua: number;
}

type JustificationFilter = 'all' | 'inverter' | 'pv' | 'battery' | 'mppt';

interface JustificationRow {
  group: Exclude<JustificationFilter, 'all'>;
  parameter: string;
  valueDisplay: string;
  unit: string;
  conditionOrFormula: string;
  justification: string;
  highlight?: 'primary' | 'result';
}

export function TechnicalJustificationView({
  equipment,
  sizing,
  hspCubagua,
}: TechnicalJustificationViewProps) {
  const [groupFilter, setGroupFilter] = useState<JustificationFilter>('all');

  const d = TECHNICAL_JUSTIFICATION_DATA;
  const activePanel =
    SWING_PANEL_CATALOG.find((p) => p.id === equipment.selectedPanelId) ??
    SWING_PANEL_CATALOG[0];
  const panelNoctW = activePanel.noctPowerW ?? Math.round(activePanel.powerW * 0.7557);

  const rows: JustificationRow[] = [
    {
      group: 'inverter',
      parameter: 'Potencia total requerida de inversores',
      valueDisplay: d.requiredInverterKw.toFixed(2).replace('.', ','),
      unit: 'kW',
      conditionOrFormula: 'Demanda proyectada + margen inductivo',
      justification:
        'Valor base de diseño exigido para cubrir las cargas críticas y picos simultáneos de nevera, bomba 1/2 HP y estación.',
    },
    {
      group: 'inverter',
      parameter: 'Potencia del inversor elegido',
      valueDisplay: `${(equipment.inverterNominalW / 1000).toFixed(0)}`,
      unit: 'kW',
      conditionOrFormula: '5,00 kW ≥ 4,99 kW requeridos',
      justification:
        'Se selecciona el inversor Swing SPI 5 kW Off-Grid por cubrir exactamente la potencia requerida (pico de arranque 15 kW).',
      highlight: 'primary',
    },
    {
      group: 'inverter',
      parameter: 'Voltaje nominal del inversor',
      valueDisplay: `${d.inverterNominalV}`,
      unit: 'V',
      conditionOrFormula: 'Barra DC de 48 V',
      justification:
        'Reduce corrientes en conductores DC (AWG 2/0) y pérdidas térmicas frente a arquitecturas de 12 V o 24 V.',
    },
    {
      group: 'inverter',
      parameter: 'Corriente máxima de carga (FV) del inversor',
      valueDisplay: `${equipment.mpptMaxAmps}`,
      unit: 'A',
      conditionOrFormula: 'Controlador MPPT integrado 100 A',
      justification:
        'Permite inyectar hasta 4.800 W nominales al banco de 48 V con amplio margen sobre el arreglo actual.',
    },
    {
      group: 'inverter',
      parameter: 'Vcs MPPT interno del inversor',
      valueDisplay: `${equipment.mpptMaxVoc}`,
      unit: 'V',
      conditionOrFormula: 'Tensión máxima en circuito abierto',
      justification:
        'Soporta strings en serie cuya Voc combinada a mínima temperatura se mantenga por debajo de 150 V DC.',
    },
    {
      group: 'inverter',
      parameter: 'Cantidad de inversores',
      valueDisplay: `${Math.max(1, Math.ceil(d.requiredInverterKw / (equipment.inverterNominalW / 1000)))}`,
      unit: 'ud.',
      conditionOrFormula: '⌈ 4,99 kW / 5 kW ⌉ = 1',
      justification:
        'Una sola unidad de 5 kW satisface el requerimiento total, minimizando consumo en vacío y espacio en sala técnica IP65.',
      highlight: 'result',
    },
    {
      group: 'pv',
      parameter: 'Horas Pico de Sol (HSP)',
      valueDisplay: `${hspCubagua.toFixed(1).replace('.0', '')}`,
      unit: 'HSP',
      conditionOrFormula: 'Recurso solar de diseño en Cubagua',
      justification:
        'Criterio conservador de 5 horas pico equivalentes al día para garantizar cobertura incluso en meses de menor irradiación.',
    },
    {
      group: 'battery',
      parameter: 'Horas de respaldo',
      valueDisplay: `${PROJECT_METADATA.backupHoursTarget}`,
      unit: 'h',
      conditionOrFormula: 'Autonomía >24 h (1,5 días sin electricidad)',
      justification:
        'Respaldo ampliado a 36 horas continuas para sostener la nevera 24 h (4,32 kWh/día) y toda la estación en un sitio sin red eléctrica.',
    },
    {
      group: 'pv',
      parameter: 'Potencia de los paneles elegidos',
      valueDisplay: `${panelNoctW}`,
      unit: `W (NOCT) · STC = ${activePanel.powerW}`,
      conditionOrFormula: 'Condición real NOCT vs laboratorio STC',
      justification:
        'En clima costero cálido de Cubagua los módulos de 700 W STC entregan 529 W reales (NOCT), evitando subdimensionamiento.',
      highlight: 'primary',
    },
    {
      group: 'pv',
      parameter: 'Vmp (NOCT)',
      valueDisplay: activePanel.vmpV.toFixed(1).replace('.', ','),
      unit: 'V',
      conditionOrFormula: 'Tensión en punto de máxima potencia',
      justification:
        'En configuración 3S (3 en serie) entrega 113,4 Vmp DC y 136,2 Voc DC (< 150 Vcs), operando en la zona de máxima eficiencia del MPPT sobre bus 48 V.',
    },
    {
      group: 'pv',
      parameter: 'Imp (NOCT)',
      valueDisplay: activePanel.impA.toFixed(1).replace('.0', '').replace('.', ','),
      unit: 'A',
      conditionOrFormula: 'Corriente en máxima potencia',
      justification:
        'En arreglo 3S2P (2 strings en paralelo) suma 28,0 A Imp (29,82 A Isc) y 3.174 W NOCT (66,1 A hacia el bus de 48 V < 100 A MPPT).',
    },
    {
      group: 'pv',
      parameter: 'Voc (NOCT)',
      valueDisplay: activePanel.vocV.toFixed(1).replace('.', ','),
      unit: 'V',
      conditionOrFormula: 'Tensión de circuito abierto por módulo',
      justification:
        'Sirve de base para limitar cada string a un máximo de 3 paneles en serie por debajo de los 150 Vcs del MPPT.',
    },
    {
      group: 'pv',
      parameter: 'Isc (NOCT)',
      valueDisplay: activePanel.iscA.toFixed(2).replace('.', ','),
      unit: 'A',
      conditionOrFormula: 'Corriente de cortocircuito por módulo',
      justification:
        'Define la cantidad máxima de strings en paralelo (6 arreglos) y el calibre H1Z2Z2-K 6 mm² con fusibles gPV de 20 A.',
    },
    {
      group: 'pv',
      parameter: 'Nro. de paneles instalados',
      valueDisplay: `${equipment.panelCount}`,
      unit: 'uds.',
      conditionOrFormula: `${equipment.panelCount} × ${panelNoctW} W × ${hspCubagua.toFixed(0)} HSP = ${sizing.pvDailyGenerationKwh.toFixed(2).replace('.', ',')} kWh/día`,
      justification:
        `${equipment.panelCount} paneles en arreglo simétrico ${equipment.seriesCount}S${equipment.parallelStrings}P (${sizing.pvArrayKwp.toFixed(2).replace('.', ',')} kWp STC / ${sizing.pvNoctKw.toFixed(2).replace('.', ',')} kW NOCT) generan ${sizing.pvDailyGenerationKwh.toFixed(2).replace('.', ',')} kWh/día con ${hspCubagua.toFixed(0)} HSP (${Math.round(sizing.pvCoverageRatio * 100)}% cobertura).`,
      highlight: 'result',
    },
    {
      group: 'battery',
      parameter: 'Voltaje de batería',
      valueDisplay: `${equipment.batteryUnitVoltageV}`,
      unit: 'V',
      conditionOrFormula: 'Banco acoplado directo a bus 48 V',
      justification:
        'Tensión nativa de 48 V compatible con el inversor SPI 5 kW sin desequilibrios entre módulos.',
    },
    {
      group: 'battery',
      parameter: 'Capacidad de batería',
      valueDisplay: `${equipment.batteryUnitAh}`,
      unit: 'Ah',
      conditionOrFormula: `${equipment.batteryCount} × 48 V × 200 Ah = ${sizing.batteryNominalKwh.toFixed(2).replace('.', ',')} kWh nom.`,
      justification:
        `Aporta ${sizing.batteryUsableKwh.toFixed(2).replace('.', ',')} kWh útiles al 80% DoD (>6.000 ciclos LiFePO4), cubriendo exactamente ${Math.round(sizing.backupHoursAvailable)} h de respaldo continuo.`,
    },
    {
      group: 'battery',
      parameter: 'Nro. de baterías',
      valueDisplay: `${equipment.batteryCount}`,
      unit: equipment.batteryCount === 1 ? 'ud.' : 'uds.',
      conditionOrFormula: `${equipment.batteryCount} unidades 48 V / 200 Ah en paralelo (1S2P)`,
      justification:
        'Banco doble 48 V / 400 Ah (19,20 kWh nom. · 15,36 kWh útiles) que sostiene 36 h continuas (>24 h) para la nevera 24 h sin electricidad externa.',
      highlight: 'result',
    },
    {
      group: 'mppt',
      parameter: 'Arreglos que soporta el controlador interno',
      valueDisplay: `${sizing.mpptParallelArraysSupported}`,
      unit: 'arreglos //',
      conditionOrFormula: `⌊ ${equipment.mpptMaxAmps} A / ${activePanel.iscA.toFixed(2).replace('.', ',')} A ⌋ = ${sizing.mpptParallelArraysSupported}`,
      justification:
        'El límite de 100 A de carga permite conectar hasta 6 ramas en paralelo (89,46 A Isc combinada < 100 A).',
    },
    {
      group: 'mppt',
      parameter: 'Cantidad de strings (paneles en serie)',
      valueDisplay: `${sizing.mpptStringsSupported}`,
      unit: 'paneles/string',
      conditionOrFormula: `⌊ ${equipment.mpptMaxVoc} V / ${activePanel.vocV.toFixed(1).replace('.', ',')} V ⌋ = ${sizing.mpptStringsSupported}`,
      justification:
        'El límite de 150 Vcs admite hasta 3 paneles en serie por rama (136,2 Voc < 150 Vcs), exactamente lo utilizado en el arreglo 3S2P.',
    },
    {
      group: 'mppt',
      parameter: 'Paneles que soporta el controlador interno',
      valueDisplay: `${sizing.mpptTotalPanelsSupported}`,
      unit: 'paneles máx.',
      conditionOrFormula: `${sizing.mpptParallelArraysSupported} arreglos × ${sizing.mpptStringsSupported} en serie = ${sizing.mpptTotalPanelsSupported}`,
      justification:
        'Capacidad máxima admitida por la etapa MPPT del inversor de 5 kW sin requerir controladores externos adicionales.',
      highlight: 'primary',
    },
    {
      group: 'mppt',
      parameter: 'Paneles sobrantes fuera del controlador',
      valueDisplay: `${sizing.mpptSurplusPanels}`,
      unit: 'paneles · 0 MPPT ext.',
      conditionOrFormula: `máx(0, ${equipment.panelCount} instalados − ${sizing.mpptTotalPanelsSupported} máx.) = ${sizing.mpptSurplusPanels}`,
      justification:
        `Cero paneles sobrantes y 0 controladores MPPT extra: los ${equipment.panelCount} paneles ocupan solo el ${Math.round((equipment.panelCount / sizing.mpptTotalPanelsSupported) * 100)}% de la ventana MPPT, dejando espacio libre para ampliar hasta ${Math.max(0, sizing.mpptTotalPanelsSupported - equipment.panelCount)} paneles más.`,
      highlight: 'result',
    },
  ];

  const filteredRows =
    groupFilter === 'all' ? rows : rows.filter((r) => r.group === groupFilter);

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-12 space-y-8">
      {/* Header */}
      <header className="border-b border-[#0284C7]/15 pb-6 flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-3xl reveal-text-stack">
          <p className="text-xs font-mono-data font-semibold uppercase tracking-[0.14em] text-[#0284C7]">
            Memoria de Cálculo · Ingeniería Fotovoltaica Cubagua
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B2239] mt-1 leading-tight">
            Justificación Técnica de Dimensionamiento
          </h2>
          <p className="text-sm text-[#3D566E] mt-2 leading-relaxed">
            Sustento analítico de la selección del inversor de 5 kW (4,99 kW req.), arreglo de {equipment.panelCount} paneles de 700 W STC a potencia real NOCT (529 W), recurso de 5 HSP, {equipment.batteryCount} baterías LiFePO4 48 V / 200 Ah para 36 horas de respaldo (&gt;24 h con nevera 24 h) y verificación del MPPT interno.
          </p>
        </div>

        <div className="surface-card px-4 py-3 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
          <div className="text-xs">
            <div className="font-semibold text-[#0B2239]">Balance 100% Verificado</div>
            <div className="font-mono-data tabular-nums text-[#3D566E]">
              {sizing.mpptSurplusPanels} paneles sobrantes · {equipment.panelCount}/{sizing.mpptTotalPanelsSupported} cap. MPPT
            </div>
          </div>
        </div>
      </header>

      {/* 4 Engineering Pillar Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 stagger-cards">
        <article className="surface-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0284C7]">01 · Inversor Off-Grid</span>
            <Cpu className="w-4 h-4 text-[#0B2239]" />
          </div>
          <div className="font-mono-data tabular-nums text-2xl font-semibold text-[#0B2239]">
            1 × 5 kW <span className="text-sm font-normal text-[#3D566E]">(Req. 4,99 kW)</span>
          </div>
          <p className="text-xs text-[#3D566E] leading-relaxed">
            Bus nominal de <strong>48 V</strong>, carga solar máx. <strong>100 A</strong> y MPPT interno de <strong>150 Vcs</strong>. Cubre los 3.495 W pico (4,99 kW req.) con holgura pico de 15 kW (4,29×).
          </p>
        </article>

        <article className="surface-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0284C7]">02 · Captación NOCT (5 HSP)</span>
            <Sun className="w-4 h-4 text-amber-600" />
          </div>
          <div className="font-mono-data tabular-nums text-2xl font-semibold text-[#0B2239]">
            {equipment.panelCount} × {panelNoctW} W <span className="text-sm font-normal text-[#3D566E]">({activePanel.powerW} W STC)</span>
          </div>
          <p className="text-xs text-[#3D566E] leading-relaxed">
            Operando a temperatura real NOCT (Vmp 37,8 V · Imp 14 A · Voc 45,4 V · Isc 14,91 A) con <strong>{hspCubagua.toFixed(0)} HSP</strong> cosecha <strong>{sizing.pvDailyGenerationKwh.toFixed(2).replace('.', ',')} kWh/día</strong> ({Math.round(sizing.pvCoverageRatio * 100)}% de la demanda).
          </p>
        </article>

        <article className="surface-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0284C7]">03 · Respaldo {Math.round(sizing.backupHoursAvailable)} Horas (&gt;24 h)</span>
            <BatteryCharging className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="font-mono-data tabular-nums text-2xl font-semibold text-[#0B2239]">
            {equipment.batteryCount} × 48 V / 200 Ah
          </div>
          <p className="text-xs text-[#3D566E] leading-relaxed">
            Almacena <strong>{sizing.batteryNominalKwh.toFixed(2).replace('.', ',')} kWh</strong> nominales (<strong>{sizing.batteryUsableKwh.toFixed(2).replace('.', ',')} kWh</strong> útiles @ 80% DoD), asegurando <strong>{Math.round(sizing.backupHoursAvailable)} h de respaldo</strong> continuo para la nevera 24 h.
          </p>
        </article>

        <article className="surface-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0284C7]">04 · Límite MPPT Interno</span>
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="font-mono-data tabular-nums text-2xl font-semibold text-emerald-700">
            {sizing.mpptTotalPanelsSupported} máx. · {sizing.mpptSurplusPanels} sobrantes
          </div>
          <p className="text-xs text-[#3D566E] leading-relaxed">
            <strong>{sizing.mpptParallelArraysSupported}</strong> arreglos en paralelo (100 A / 14,91 A) × <strong>{sizing.mpptStringsSupported}</strong> en serie (150 V / 45,4 V) = <strong>18 paneles</strong> admitidos frente a {equipment.panelCount} instalados (0 MPPT ext.).
          </p>
        </article>
      </div>

      {/* Complete 21-Parameter Engineering Verification Table */}
      <div className="surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/90 bg-[#F5EFE4]/70 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Calculator className="w-4 h-4 text-[#0284C7]" />
            <div>
              <h3 className="font-display text-lg font-semibold text-[#0B2239]">
                Hoja Completa de Parámetros y Verificación Matemática
              </h3>
              <p className="text-xs text-[#3D566E]">
                Relación directa entre las variables de entrada del sistema, los resultados calculados y su justificación de ingeniería.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFE6D6] border border-[#0284C7]/15 rounded-lg">
            {(
              [
                { id: 'all', label: `Todos (${rows.length})` },
                { id: 'inverter', label: 'Inversor (6)' },
                { id: 'pv', label: 'Paneles y HSP (7)' },
                { id: 'battery', label: 'Baterías 36h (4)' },
                { id: 'mppt', label: 'Verif. MPPT (4)' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGroupFilter(tab.id)}
                className={`tactile-select px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
                  groupFilter === tab.id
                    ? 'tactile-selected bg-white text-[#0B2239] font-semibold'
                    : 'text-[#3D566E] hover:text-[#0B2239]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F5EFE4] text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-5">Parámetro de Dimensionamiento</th>
                <th className="py-3 px-4 text-right">Valor</th>
                <th className="py-3 px-3">Unidad</th>
                <th className="py-3 px-4">Fórmula / Condición</th>
                <th className="py-3 px-5">Justificación Técnica</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row) => {
                const badgeClass =
                  row.highlight === 'result'
                    ? 'bg-emerald-50/70'
                    : row.highlight === 'primary'
                      ? 'bg-sky-50/50'
                      : '';
                return (
                  <tr
                    key={row.parameter}
                    className={`align-top hover:bg-[#F9FAF8] transition-colors ${badgeClass}`}
                  >
                    <td className="py-3 px-5 font-semibold text-[#0B2239] whitespace-nowrap">
                      {row.parameter}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-data tabular-nums font-bold text-[#0B2239] whitespace-nowrap">
                      {row.valueDisplay}
                    </td>
                    <td className="py-3 px-3 font-mono-data text-[#0284C7] whitespace-nowrap">
                      {row.unit}
                    </td>
                    <td className="py-3 px-4 font-mono-data text-[11px] text-slate-600 whitespace-nowrap">
                      {row.conditionOrFormula}
                    </td>
                    <td className="py-3 px-5 text-slate-600 leading-relaxed max-w-[420px]">
                      {row.justification}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

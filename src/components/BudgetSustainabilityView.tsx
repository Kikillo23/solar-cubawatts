import { useState } from 'react';
import {
  ArrowUpRight,
  Box,
  ChevronDown,
  ChevronUp,
  DollarSign,
  Sprout,
  TrendingUp,
} from 'lucide-react';
import {
  BUDGET_LINE_ITEMS,
  ENVIRONMENTAL_FACTORS,
  KAPPAPHYCUS_FARM_DATA,
  PROJECT_METADATA,
  SWING_PANEL_CATALOG,
} from '../data/cubawattsBaseline';
import { LoadItem, SizingSummary, SwingEquipmentSpec } from '../types/solar';
import {
  calculateEconomicRoi,
  GeneratorFuelType,
} from '../utils/solarCalculations';

type BudgetFilterId = 'all' | 'core' | 'roof' | 'protection' | 'field';
type SeaweedMarketTier = 'local' | 'export';

interface BudgetSustainabilityViewProps {
  equipment: SwingEquipmentSpec;
  sizing: SizingSummary;
  loads: LoadItem[];
  onSelectPanelId: (panelId: string) => void;
  onOpenScene?: () => void;
  onOpenLoads?: () => void;
}

function getZoneLabel(itemId: string): string {
  if (
    itemId === 'bom-panels' ||
    itemId.startsWith('bom-roof') ||
    itemId === 'bom-inox316'
  ) {
    return 'Techo Casa UDO';
  }
  if (
    itemId === 'bom-mppt' ||
    itemId === 'bom-batteries' ||
    itemId === 'bom-inverter'
  ) {
    return 'Sala Técnica IP65';
  }
  if (
    itemId === 'bom-cables' ||
    itemId === 'bom-breakers' ||
    itemId === 'bom-grounding'
  ) {
    return 'Tablero y Canalización';
  }
  return 'Muelle y Traslado';
}

function matchesBudgetFilter(
  category: string,
  filter: BudgetFilterId,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'core') {
    return (
      category === 'Generación Solar' ||
      category === 'Conversión y Almacenamiento'
    );
  }
  if (filter === 'roof') {
    return category === 'Estructura Lastrada ABRAE';
  }
  if (filter === 'protection') {
    return category === 'Protecciones y Cableado Marino';
  }
  return category === 'Distribución AC y Logística';
}

export function BudgetSustainabilityView({
  equipment,
  sizing,
  loads,
  onSelectPanelId,
  onOpenScene,
  onOpenLoads,
}: BudgetSustainabilityViewProps) {
  const [filter, setFilter] = useState<BudgetFilterId>('all');
  const [fuelType, setFuelType] = useState<GeneratorFuelType>('gasoline');
  const [businessMode, setBusinessMode] = useState<'conservative' | 'business'>(
    'business',
  );
  const [marketTier, setMarketTier] = useState<SeaweedMarketTier>('local');
  const [extraDryTonsMonth, setExtraDryTonsMonth] = useState<number>(
    KAPPAPHYCUS_FARM_DATA.defaultExtraDryTonsPerMonth,
  );
  const [showFullBom, setShowFullBom] = useState<boolean>(true);

  const is700Selected = equipment.selectedPanelId === 'swing-700w';
  const activePanel =
    SWING_PANEL_CATALOG.find((p) => p.id === equipment.selectedPanelId) ??
    SWING_PANEL_CATALOG[0];

  const resolvedItems = BUDGET_LINE_ITEMS.map((item) => {
    if (item.id === 'bom-panels') {
      const noctW =
        activePanel.noctPowerW ?? Math.round(activePanel.powerW * 0.7557);
      return {
        ...item,
        quantity: equipment.panelCount,
        equipment: `${activePanel.label} (${noctW} W NOCT · ${equipment.seriesCount}S${equipment.parallelStrings}P)`,
        unitPriceUsd: activePanel.unitPriceUsd,
      };
    }
    if (item.id === 'bom-mppt') {
      return {
        ...item,
        equipment: `Controlador ${equipment.mpptModel}`,
        unitPriceUsd: equipment.mpptUnitPriceUsd ?? item.unitPriceUsd,
      };
    }
    if (item.id === 'bom-batteries') {
      return {
        ...item,
        quantity: equipment.batteryCount,
        equipment: `${equipment.batteryModel} (${equipment.batteryCount} ud. · Catálogo Swing pág. 25)`,
        unitPriceUsd: equipment.batteryUnitPriceUsd ?? item.unitPriceUsd,
      };
    }
    if (item.id === 'bom-inverter') {
      return {
        ...item,
        equipment: `Inversor ${equipment.inverterModel} (Pico ${(equipment.inverterSurgeW / 1000).toFixed(1).replace('.', ',')} kW · pág. 29)`,
        unitPriceUsd: equipment.inverterUnitPriceUsd ?? item.unitPriceUsd,
      };
    }
    return item;
  });

  const filteredItems = resolvedItems.filter((item) =>
    matchesBudgetFilter(item.category, filter),
  );

  const subtotalEquipment = resolvedItems
    .filter(
      (i) =>
        i.category === 'Generación Solar' ||
        i.category === 'Conversión y Almacenamiento',
    )
    .reduce((acc, i) => acc + i.quantity * i.unitPriceUsd, 0);

  const subtotalAbraeAndMarine = resolvedItems
    .filter(
      (i) =>
        i.category === 'Estructura Lastrada ABRAE' ||
        i.category === 'Protecciones y Cableado Marino',
    )
    .reduce((acc, i) => acc + i.quantity * i.unitPriceUsd, 0);

  const subtotalAcAndLogistics = resolvedItems
    .filter((i) => i.category === 'Distribución AC y Logística')
    .reduce((acc, i) => acc + i.quantity * i.unitPriceUsd, 0);

  const grandTotalUsd =
    subtotalEquipment + subtotalAbraeAndMarine + subtotalAcAndLogistics;

  const netMarginPerDryTonUsd =
    marketTier === 'local'
      ? KAPPAPHYCUS_FARM_DATA.localFarmgateUsdPerDryTon
      : KAPPAPHYCUS_FARM_DATA.exportNetMarginUsdPerDryTon;

  const monthlyKappaphycusGainUsd =
    businessMode === 'business'
      ? Math.round(extraDryTonsMonth * netMarginPerDryTonUsd)
      : 0;

  const roi = calculateEconomicRoi(
    grandTotalUsd,
    sizing.totalDailyKwh,
    fuelType,
    monthlyKappaphycusGainUsd,
  );
  const activeLoadsCount = loads.filter((l) => l.enabled && !l.isPhantom).length;
  const fuelName = fuelType === 'gasoline' ? 'Gasolina' : 'Diésel';
  const fuelPriceL =
    fuelType === 'gasoline'
      ? ENVIRONMENTAL_FACTORS.margaritaGasolineUsdPerLiter
      : ENVIRONMENTAL_FACTORS.margaritaDieselUsdPerLiter;

  // 10-year SVG chart scaling
  const chartW = 720;
  const chartH = 235;
  const padL = 62;
  const padR = 24;
  const padT = 22;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const maxVal = Math.max(
    ...roi.yearlyCashflow.map((y) =>
      Math.max(y.cumulativeFuelCostUsd, y.cumulativeSolarCostUsd),
    ),
    grandTotalUsd * 1.25,
  );
  const xForYear = (yr: number) => padL + (yr / 10) * plotW;
  const yForUsd = (usd: number) =>
    padT + plotH - (Math.max(0, usd) / maxVal) * plotH;

  const fuelPath = roi.yearlyCashflow
    .map(
      (pt, i) =>
        `${i === 0 ? 'M' : 'L'} ${xForYear(pt.year).toFixed(1)} ${yForUsd(pt.cumulativeFuelCostUsd).toFixed(1)}`,
    )
    .join(' ');
  const solarPath = roi.yearlyCashflow
    .map(
      (pt, i) =>
        `${i === 0 ? 'M' : 'L'} ${xForYear(pt.year).toFixed(1)} ${yForUsd(pt.cumulativeSolarCostUsd).toFixed(1)}`,
    )
    .join(' ');
  const breakEvenYearClamped = Math.min(10, roi.paybackYearsConservative);
  const breakEvenUsd = roi.annualFuelTotalSavedUsd * breakEvenYearClamped;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-9">
      {/* Rubric Header */}
      <header className="border-b border-amber-700/20 pb-6 flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-3xl space-y-2">
          <div className="text-xs font-semibold text-[#B45309]">
            Capítulo 05 · Impacto Económico, ROI y Presupuesto Swing Energy
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B2239] leading-tight">
            Retorno de Inversión (ROI) para la Granja de{' '}
            <em>{KAPPAPHYCUS_FARM_DATA.speciesScientific}</em>
          </h2>
          <p className="text-sm text-[#3D566E] leading-relaxed">
            Precios verificados con el{' '}
            <strong className="text-[#0B2239]">Catálogo Oficial Swing Energy</strong>{' '}
            (Batería Rack 48 V / 200 Ah pág. 25 a $2.915), comparados contra{' '}
            <strong className="text-[#0B2239]">
              gasolina y diésel en Isla de Margarita ($0,50/L)
            </strong>{' '}
            más la producción adicional de alga seca en Cubagua.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 bg-white border border-[#0284C7]/20 p-1.5 rounded-xl">
          <button
            type="button"
            onClick={() => onSelectPanelId('swing-700w')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
              is700Selected
                ? 'bg-[#0B2239] text-white'
                : 'text-slate-600 hover:text-[#0B2239]'
            }`}
          >
            Base: {equipment.panelCount} × 700 W ($420 · pág. 33)
          </button>
          <button
            type="button"
            onClick={() => onSelectPanelId('swing-620w')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
              !is700Selected
                ? 'bg-[#0B2239] text-white'
                : 'text-slate-600 hover:text-[#0B2239]'
            }`}
          >
            Alternativa: {equipment.panelCount} × 620 W ($225 · pág. 32)
          </button>
        </div>
      </header>

      {/* Interactive Business ROI Controls: Margarita Fuel + Kappaphycus Production */}
      <section className="space-y-4">
        <div className="surface-card p-4 sm:p-5 space-y-4 bg-[#FFFDF9]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#0B2239]">
                Combustible Margarita ($0,50/L):
              </span>
              <button
                type="button"
                onClick={() => setFuelType('gasoline')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
                  fuelType === 'gasoline'
                    ? 'bg-[#0B2239] text-white border-[#0B2239]'
                    : 'bg-[#F5EFE4] text-[#3D566E] border-[#0284C7]/20 hover:text-[#0B2239]'
                }`}
              >
                Gasolina (0,55 L/kWh)
              </button>
              <button
                type="button"
                onClick={() => setFuelType('diesel')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
                  fuelType === 'diesel'
                    ? 'bg-[#0B2239] text-white border-[#0B2239]'
                    : 'bg-[#F5EFE4] text-[#3D566E] border-[#0284C7]/20 hover:text-[#0B2239]'
                }`}
              >
                Diésel (0,40 L/kWh)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#0B2239]">
                Escenario ROI:
              </span>
              <button
                type="button"
                onClick={() => setBusinessMode('conservative')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
                  businessMode === 'conservative'
                    ? 'bg-[#0B2239] text-white border-[#0B2239]'
                    : 'bg-[#F5EFE4] text-[#3D566E] border-[#0284C7]/20 hover:text-[#0B2239]'
                }`}
              >
                Solo ahorro {fuelName.toLowerCase()}
              </button>
              <button
                type="button"
                onClick={() => setBusinessMode('business')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] ${
                  businessMode === 'business'
                    ? 'bg-[#D97706] text-white border-[#D97706]'
                    : 'bg-[#F5EFE4] text-[#3D566E] border-[#0284C7]/20 hover:text-[#0B2239]'
                }`}
              >
                Granja <em>Kappaphycus</em> activa
              </button>
            </div>
          </div>

          {businessMode === 'business' && (
            <div className="pt-3 border-t border-[#0284C7]/15 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Sprout
                  className="w-4 h-4 text-emerald-700 shrink-0"
                  aria-hidden="true"
                />
                <span className="font-semibold text-[#0B2239]">
                  Precio <em>Kappaphycus</em> seca:
                </span>
                <button
                  type="button"
                  onClick={() => setMarketTier('local')}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                    marketTier === 'local'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-[#F5EFE4] text-[#3D566E] border-[#0284C7]/15'
                  }`}
                >
                  Productor local ($200/t seca)
                </button>
                <button
                  type="button"
                  onClick={() => setMarketTier('export')}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                    marketTier === 'export'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-[#F5EFE4] text-[#3D566E] border-[#0284C7]/15'
                  }`}
                >
                  Exportación ($600/t · margen $300/t)
                </button>
              </div>

              <div className="flex items-center gap-3">
                <label
                  htmlFor="kappaphycus-tons-slider"
                  className="text-[#3D566E] whitespace-nowrap"
                >
                  Cosecha extra por permanencia:
                </label>
                <input
                  id="kappaphycus-tons-slider"
                  type="range"
                  min={0.25}
                  max={2.5}
                  step={0.25}
                  value={extraDryTonsMonth}
                  onChange={(e) =>
                    setExtraDryTonsMonth(parseFloat(e.target.value))
                  }
                  className="w-28 sm:w-32 accent-[#D97706]"
                />
                <span className="font-mono-data tabular-nums font-bold text-[#B45309] whitespace-nowrap">
                  +{extraDryTonsMonth.toFixed(2).replace('.', ',')} t seca/mes (+$
                  {monthlyKappaphycusGainUsd}/mes)
                </span>
              </div>
            </div>
          )}
        </div>

        {/* 4 Core Financial KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 stagger-cards">
          <div className="surface-card p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Inversión Llave en Mano</span>
              <DollarSign className="w-4 h-4 text-[#0B2239]" aria-hidden="true" />
            </div>
            <div className="mt-1.5 font-mono-data tabular-nums text-3xl font-bold text-[#0B2239]">
              ${grandTotalUsd.toLocaleString('es-VE')}
            </div>
            <div className="mt-1.5 text-xs text-slate-500 font-mono-data">
              Verificado Catálogo Swing Energy
            </div>
          </div>

          <div className="surface-card p-5">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Retorno de Inversión (Payback)</span>
              <TrendingUp className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
            </div>
            <div className="mt-1.5 font-mono-data tabular-nums text-3xl font-bold text-[#D97706]">
              {roi.paybackYearsBusiness.toFixed(1).replace('.', ',')} años
            </div>
            <div className="mt-1.5 text-xs text-slate-500 font-mono-data tabular-nums">
              Flujo anual neto: +${roi.annualNetBenefitUsd.toLocaleString('es-VE')}/año
            </div>
          </div>

          <div className="surface-card p-5">
            <div className="text-xs text-slate-500">ROI Acumulado a 10 Años</div>
            <div className="mt-1.5 font-mono-data tabular-nums text-3xl font-bold text-emerald-700">
              +{Math.round(roi.roi10YearsPct)}%
            </div>
            <div className="mt-1.5 text-xs text-slate-500 font-mono-data tabular-nums">
              Solo ahorro {fuelName.toLowerCase()}:{' '}
              {roi.paybackYearsConservative.toFixed(1).replace('.', ',')} años
            </div>
          </div>

          <div className="surface-card p-5">
            <div className="text-xs text-slate-500">Beneficio Neto a 10 Años</div>
            <div className="mt-1.5 font-mono-data tabular-nums text-3xl font-bold text-emerald-700">
              +${roi.netBenefit10YearsUsd.toLocaleString('es-VE')}
            </div>
            <div className="mt-1.5 text-xs text-slate-500 font-mono-data tabular-nums">
              LCOE Solar ${roi.lcoe10YearUsdPerKwh.toFixed(2).replace('.', ',')}/kWh vs {fuelName} ${roi.gensetCostPerKwh.toFixed(2).replace('.', ',')}/kWh
            </div>
          </div>
        </div>
      </section>

      {/* 10-Year Break-Even Cashflow Chart + Margarita Fuel & Kappaphycus Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 surface-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#0B2239]">
                Costo Acumulado a 10 Años: Planta {fuelName} (Margarita) vs. Solar
              </h3>
              <p className="text-xs text-[#3D566E]">
                Equilibrio energético (sin contar algas): año{' '}
                <strong className="text-[#0B2239]">
                  {roi.paybackYearsConservative.toFixed(1).replace('.', ',')}
                </strong>
                . Con cosecha adicional de <em>Kappaphycus</em> se recupera en{' '}
                <strong className="text-emerald-700">
                  {roi.paybackYearsBusiness.toFixed(1).replace('.', ',')} años
                </strong>
                .
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono-data">
              <span className="inline-flex items-center gap-1.5 text-rose-700">
                <span className="w-3 h-1 rounded bg-rose-500" />
                {fuelName} Cubagua
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#0284C7]">
                <span className="w-3 h-1 rounded bg-[#0284C7]" />
                Solar Cubawatts
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full min-w-[480px] h-auto"
              role="img"
              aria-label={`Comparación de costo acumulado a 10 años entre planta a ${fuelName.toLowerCase()} en Cubagua y Solar Cubawatts`}
            >
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const y = padT + plotH * (1 - frac);
                const val = Math.round((maxVal * frac) / 1000);
                return (
                  <g key={frac}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="#CBD5E1"
                      strokeWidth="1"
                      strokeDasharray={frac === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fontFamily="monospace"
                      fill="#475569"
                    >
                      ${val}k
                    </text>
                  </g>
                );
              })}

              {[0, 2, 4, 6, 8, 10].map((yr) => (
                <text
                  key={yr}
                  x={xForYear(yr)}
                  y={chartH - 10}
                  textAnchor="middle"
                  fontSize="10"
                  fontFamily="monospace"
                  fill="#475569"
                >
                  Año {yr}
                </text>
              ))}

              <path
                d={fuelPath}
                fill="none"
                stroke="#E11D48"
                strokeWidth="3"
              />
              <path
                d={solarPath}
                fill="none"
                stroke="#0284C7"
                strokeWidth="3"
              />

              <circle
                cx={xForYear(breakEvenYearClamped)}
                cy={yForUsd(breakEvenUsd)}
                r="5.5"
                fill="#10B981"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <text
                x={xForYear(breakEvenYearClamped) + 8}
                y={yForUsd(breakEvenUsd) - 8}
                fontSize="10"
                fontWeight="700"
                fontFamily="monospace"
                fill="#047857"
              >
                Cruce ({roi.paybackYearsConservative.toFixed(1)} a)
              </text>
            </svg>
          </div>
        </div>

        <div className="lg:col-span-5 surface-card p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h3 className="font-display text-xl font-semibold text-[#0B2239]">
              Estructura Real de Costo Insular y Valor <em>Kappaphycus</em>
            </h3>
            <div className="divide-y divide-[#0284C7]/12 text-xs font-mono-data tabular-nums">
              <div className="py-2 flex justify-between gap-2">
                <span className="font-sans text-[#3D566E]">
                  {fuelName} bomba Margarita ({roi.annualFuelLiters.toLocaleString('es-VE')} L × ${fuelPriceL.toFixed(2).replace('.', ',')}/L)
                </span>
                <strong className="text-[#0B2239]">
                  +${roi.annualPumpFuelUsd.toLocaleString('es-VE')}/año
                </strong>
              </div>
              <div className="py-2 flex justify-between gap-2">
                <span className="font-sans text-[#3D566E]">
                  Flete marítimo bidones Margarita ↔ Cubagua ($45/mes)
                </span>
                <strong className="text-[#0B2239]">
                  +${roi.annualBoatFreightUsd.toLocaleString('es-VE')}/año
                </strong>
              </div>
              <div className="py-2 flex justify-between gap-2">
                <span className="font-sans text-[#3D566E]">
                  Aceite, filtros y corrosión planta en salitre
                </span>
                <strong className="text-[#0B2239]">
                  +${roi.annualGensetMaintUsd.toLocaleString('es-VE')}/año
                </strong>
              </div>
              <div className="py-2 flex justify-between gap-2">
                <span className="font-sans text-[#3D566E]">
                  Mantenimiento preventivo solar (agua dulce/bornes)
                </span>
                <strong className="text-rose-700">
                  −${roi.annualSolarOpexUsd}/año
                </strong>
              </div>
              <div className="py-2 flex justify-between gap-2">
                <span className="font-sans text-[#3D566E]">
                  <em>Kappaphycus</em> extra (+{extraDryTonsMonth.toFixed(2).replace('.', ',')} t seca/mes · {marketTier === 'local' ? '$200/t' : '$300/t neto'})
                </span>
                <strong className="text-emerald-700">
                  +${roi.annualKappaphycusGainUsd.toLocaleString('es-VE')}/año
                </strong>
              </div>
              <div className="py-2.5 flex justify-between gap-2 bg-[#F5EFE4] px-2.5 rounded-lg mt-1">
                <span className="font-sans font-semibold text-[#0B2239]">
                  Beneficio anual neto combinado
                </span>
                <strong className="text-sm text-emerald-700">
                  +${roi.annualNetBenefitUsd.toLocaleString('es-VE')}/año
                </strong>
              </div>
            </div>
          </div>

          <p className="text-xs text-[#3D566E] leading-relaxed bg-[#F5EFE4]/75 rounded-lg p-3 border border-[#0284C7]/12">
            <strong className="text-[#0B2239]">Dato clave de cultivo:</strong>{' '}
            <em>{KAPPAPHYCUS_FARM_DATA.speciesScientific}</em> completa un ciclo
            cada <strong>{KAPPAPHYCUS_FARM_DATA.cycleDays} días</strong> (TDC{' '}
            {KAPPAPHYCUS_FARM_DATA.dailyGrowthRateRange}, relación 10:1 húmedo/seco).
            Solo +{extraDryTonsMonth.toFixed(2).replace('.', ',')} t seca/mes
            adicionales cubren la mitad de la amortización anual.
          </p>
        </div>
      </section>

      {/* Consolidated Collapsible BOM Table with Official Swing Energy Verification */}
      <section className="surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200/90 flex flex-wrap items-center justify-between gap-4 bg-[#F5EFE4]/60">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#0B2239]">
              Presupuesto Oficial Verificado (${grandTotalUsd.toLocaleString('es-VE')} USD)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Equipos Swing Energy (${subtotalEquipment.toLocaleString('es-VE')}) · Techo, Cables, Breakers y Tierra (${subtotalAbraeAndMarine.toLocaleString('es-VE')}) · Campo y Flete (${subtotalAcAndLogistics.toLocaleString('es-VE')}).{' '}
              <span className="text-[#0284C7] font-medium">
                Ref. Catálogo: Kit Swing Médanos (pág. 18) = $10.840 solo equipos.
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {showFullBom && (
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFE6D6] border border-[#0284C7]/15 rounded-lg">
                {(
                  [
                    { id: 'all', label: `Todas (${resolvedItems.length})` },
                    { id: 'core', label: 'Swing Energy' },
                    { id: 'roof', label: 'Techo' },
                    { id: 'protection', label: 'Cables/Breakers' },
                    { id: 'field', label: 'Campo/Flete' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
                      filter === tab.id
                        ? 'bg-white text-[#0B2239] font-semibold shadow-xs'
                        : 'text-[#3D566E] hover:text-[#0B2239]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowFullBom((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#0284C7]/25 bg-white text-[#0B2239] hover:bg-[#EFE6D6]/50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
            >
              {showFullBom ? (
                <>
                  Contraer tabla <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                </>
              ) : (
                <>
                  Ver 12 partidas <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>

        {showFullBom && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F5EFE4] text-[11px] font-semibold text-slate-600">
                  <th className="py-3 px-5">Partida y Especificación (Catálogo Swing)</th>
                  <th className="py-3 px-4">Ubicación</th>
                  <th className="py-3 px-4">Protección Marina / ABRAE</th>
                  <th className="py-3 px-3 text-right">Cant.</th>
                  <th className="py-3 px-3 text-right">Unit. (USD)</th>
                  <th className="py-3 px-5 text-right">Subtotal (USD)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredItems.map((item) => {
                  const lineTotal = item.quantity * item.unitPriceUsd;
                  return (
                    <tr
                      key={item.id}
                      className="align-top hover:bg-[#F9FAF8] transition-colors"
                    >
                      <td className="py-3.5 px-5 max-w-[360px]">
                        <div className="text-[11px] font-medium text-[#0284C7]">
                          {item.category}
                        </div>
                        <div className="font-heading text-sm font-semibold text-[#0B2239] mt-0.5">
                          {item.equipment}
                        </div>
                        <p className="text-slate-600 mt-1 leading-relaxed">
                          {item.explicitSpec}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-[#0B2239]">
                        {getZoneLabel(item.id)}
                      </td>
                      <td className="py-3.5 px-4 max-w-[240px] text-slate-600 leading-relaxed">
                        {item.marineProtection}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-data tabular-nums whitespace-nowrap text-[#0B2239]">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono-data tabular-nums whitespace-nowrap text-slate-600">
                        ${item.unitPriceUsd.toLocaleString('es-VE')}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono-data tabular-nums font-semibold whitespace-nowrap text-[#0B2239]">
                        ${lineTotal.toLocaleString('es-VE')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-[#F5EFE4] border-t border-slate-200 text-xs font-mono-data tabular-nums">
                <tr className="bg-white">
                  <td
                    colSpan={4}
                    className="py-4 px-5 font-sans font-bold text-sm text-[#0B2239]"
                  >
                    Total Inversión Llave en Mano — {PROJECT_METADATA.title} (Catálogo Swing Energy)
                  </td>
                  <td className="py-4 px-3 text-right text-slate-500">USD</td>
                  <td className="py-4 px-5 text-right text-lg font-bold text-[#0284C7]">
                    ${grandTotalUsd.toLocaleString('es-VE')}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        <div className="px-6 py-3.5 bg-[#FFFDF9] border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="text-slate-600 font-mono-data tabular-nums">
            Respaldo validado:{' '}
            <strong className="text-[#0B2239]">
              {activeLoadsCount} cargas activas
            </strong>{' '}
            · {sizing.totalDailyKwh.toFixed(2).replace('.', ',')} kWh/día ·{' '}
            {sizing.totalPeakW.toLocaleString('es-VE')} W pico (3 circuitos)
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {onOpenLoads && (
              <button
                type="button"
                onClick={onOpenLoads}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B2239] hover:text-[#0284C7] cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] rounded"
              >
                Ver cuadro de cargas
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            {onOpenScene && (
              <button
                type="button"
                onClick={onOpenScene}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0284C7] text-white hover:bg-[#0369A1] cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
              >
                <Box className="w-3.5 h-3.5" aria-hidden="true" />
                Ver equipos en Maqueta 3D
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

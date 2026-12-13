import { useState } from 'react';
import { BatteryCharging, Sun } from 'lucide-react';
import {
  HourlyProfilePoint,
  MonthlyHspPoint,
} from '../utils/solarCalculations';

interface SolarChartsPanelProps {
  hourlyProfile: HourlyProfilePoint[];
  monthlyProfile: MonthlyHspPoint[];
  hspCubagua: number;
  dailyDemandKwh: number;
  pvDailyGenerationKwh: number;
  selectedHour: number;
  onSelectHour: (hour: number) => void;
}

export function SolarChartsPanel({
  hourlyProfile,
  monthlyProfile,
  hspCubagua,
  dailyDemandKwh,
  pvDailyGenerationKwh,
  selectedHour,
  onSelectHour,
}: SolarChartsPanelProps) {
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  const activeHourIdx =
    hoveredHour !== null
      ? hoveredHour
      : Math.max(0, Math.min(23, Math.floor(selectedHour)));
  const activeHourPoint = hourlyProfile[activeHourIdx] ?? hourlyProfile[11];

  const activeMonthIdx = hoveredMonthIdx !== null ? hoveredMonthIdx : 2; // Marzo pico ref default
  const activeMonthPoint = monthlyProfile[activeMonthIdx] ?? monthlyProfile[0];

  // --- Chart 1 Geometry: Monthly HSP & Generation vs Demand ---
  const mWidth = 580;
  const mHeight = 250;
  const mPad = { top: 20, right: 20, bottom: 34, left: 44 };
  const mPlotW = mWidth - mPad.left - mPad.right;
  const mPlotH = mHeight - mPad.top - mPad.bottom;

  const maxGenKwh = Math.max(
    14,
    dailyDemandKwh * 1.15,
    ...monthlyProfile.map((p) => p.generationKwh * 1.12),
  );
  const demandLineY =
    mPad.top + mPlotH - Math.min(1, dailyDemandKwh / maxGenKwh) * mPlotH;

  // --- Chart 2 Geometry: 24h Solar, Load & LiFePO4 SoC ---
  const hWidth = 620;
  const hHeight = 250;
  const hPad = { top: 20, right: 44, bottom: 34, left: 48 };
  const hPlotW = hWidth - hPad.left - hPad.right;
  const hPlotH = hHeight - hPad.top - hPad.bottom;

  const maxPowerW = Math.max(
    1800,
    ...hourlyProfile.map((p) => Math.max(p.solarW, p.loadW) * 1.15),
  );

  const xForHour = (hr: number) => hPad.left + (hr / 23) * hPlotW;
  const yForWatt = (w: number) =>
    hPad.top + hPlotH - Math.min(1, Math.max(0, w / maxPowerW)) * hPlotH;
  const yForSoc = (soc: number) =>
    hPad.top + hPlotH - Math.min(1, Math.max(0, soc / 100)) * hPlotH;

  const solarPath = hourlyProfile
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${xForHour(p.hour).toFixed(1)} ${yForWatt(p.solarW).toFixed(1)}`,
    )
    .join(' ');
  const solarAreaPath = `${solarPath} L ${xForHour(23).toFixed(1)} ${(hPad.top + hPlotH).toFixed(1)} L ${xForHour(0).toFixed(1)} ${(hPad.top + hPlotH).toFixed(1)} Z`;

  const loadPath = hourlyProfile
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${xForHour(p.hour).toFixed(1)} ${yForWatt(p.loadW).toFixed(1)}`,
    )
    .join(' ');

  const socPath = hourlyProfile
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${xForHour(p.hour).toFixed(1)} ${yForSoc(p.socPct).toFixed(1)}`,
    )
    .join(' ');

  const dodLimitY = yForSoc(20);
  const minSocDay = Math.min(...hourlyProfile.map((p) => p.socPct));
  const maxSocDay = Math.max(...hourlyProfile.map((p) => p.socPct));

  return (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Chart 1: Horas Solares Pico (HSP) a lo largo del año */}
      <div className="surface-card p-5 flex flex-col justify-between gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
              <Sun className="w-4 h-4" />
              Recurso Solar Estacional · Isla de Cubagua
            </div>
            <h3 className="font-display text-lg font-semibold text-[#0B2239] mt-0.5">
              Horas Solares Pico (HSP) y Cosecha PV Anual
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Comparativa mensual de irradiancia (promedio {hspCubagua.toFixed(1).replace('.', ',')} HSP) frente a la demanda diaria de la Tabla 2.
            </p>
          </div>
          <div className="font-mono-data tabular-nums text-right text-xs">
            <div className="text-[#0B2239] font-semibold">
              Media: {pvDailyGenerationKwh.toFixed(2).replace('.', ',')} kWh/día
            </div>
            <div className="text-slate-500">
              Demanda: {dailyDemandKwh.toFixed(2).replace('.', ',')} kWh/día
            </div>
          </div>
        </div>

        {/* Active Month Readout */}
        <div className="px-3.5 py-2 rounded-lg bg-[#F5EFE4] border border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-data tabular-nums">
          <span className="font-semibold text-[#0B2239]">
            {activeMonthPoint.month} · {activeMonthPoint.hsp.toFixed(2).replace('.', ',')} HSP (h/día)
          </span>
          <span className="text-amber-700">
            Generación PV: {activeMonthPoint.generationKwh.toFixed(2).replace('.', ',')} kWh
          </span>
          <span
            className={
              activeMonthPoint.surplusKwh >= 0
                ? 'text-emerald-700 font-semibold'
                : 'text-red-700 font-semibold'
            }
          >
            {activeMonthPoint.surplusKwh >= 0 ? '+' : ''}
            {activeMonthPoint.surplusKwh.toFixed(2).replace('.', ',')} kWh balance
          </span>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${mWidth} ${mHeight}`}
            className="w-full min-w-[440px] h-auto select-none"
            role="img"
            aria-label="Gráfica de Horas Solares Pico mensuales en Cubagua"
          >
            {/* Horizontal Y-gridlines */}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = mPad.top + mPlotH - t * mPlotH;
              const kwhLabel = (t * maxGenKwh).toFixed(1);
              return (
                <g key={t}>
                  <line
                    x1={mPad.left}
                    y1={y}
                    x2={mWidth - mPad.right}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray={t === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={mPad.left - 8}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="10"
                    fontFamily="monospace"
                    fill="#64748B"
                  >
                    {kwhLabel}
                  </text>
                </g>
              );
            })}

            <text
              x={12}
              y={mPad.top + 8}
              fontSize="9.5"
              fontFamily="monospace"
              fill="#64748B"
            >
              kWh/d
            </text>

            {/* Monthly Bars */}
            {monthlyProfile.map((pt, idx) => {
              const slotW = mPlotW / monthlyProfile.length;
              const barW = slotW * 0.56;
              const x = mPad.left + idx * slotW + (slotW - barW) / 2;
              const barH = Math.max(2, (pt.generationKwh / maxGenKwh) * mPlotH);
              const y = mPad.top + mPlotH - barH;
              const isSelected = idx === activeMonthIdx;
              const isDeficit = pt.surplusKwh < 0;

              return (
                <g
                  key={pt.month}
                  onMouseEnter={() => setHoveredMonthIdx(idx)}
                  onClick={() => setHoveredMonthIdx(idx)}
                  style={{ cursor: 'pointer' }}
                >
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={4}
                    fill={
                      isDeficit
                        ? isSelected
                          ? '#DC2626'
                          : '#F87171'
                        : isSelected
                          ? '#B45309'
                          : '#F59E0B'
                    }
                    opacity={isSelected ? 1 : 0.85}
                  />
                  {/* HSP label above bar */}
                  <text
                    x={x + barW / 2}
                    y={Math.max(12, y - 5)}
                    textAnchor="middle"
                    fontSize="9"
                    fontFamily="monospace"
                    fontWeight={isSelected ? '700' : '500'}
                    fill={isSelected ? '#0B2239' : '#64748B'}
                  >
                    {pt.hsp.toFixed(1)}h
                  </text>
                  {/* Month X label */}
                  <text
                    x={x + barW / 2}
                    y={mHeight - 10}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight={isSelected ? '700' : '500'}
                    fill={isSelected ? '#0B2239' : '#475569'}
                  >
                    {pt.month}
                  </text>
                </g>
              );
            })}

            {/* Daily Demand Horizontal Reference Line */}
            <line
              x1={mPad.left}
              y1={demandLineY}
              x2={mWidth - mPad.right}
              y2={demandLineY}
              stroke="#0284C7"
              strokeWidth="2"
              strokeDasharray="6 4"
            />
            <rect
              x={mWidth - mPad.right - 128}
              y={Math.max(mPad.top, demandLineY - 18)}
              width={124}
              height={15}
              rx={3}
              fill="#0284C7"
            />
            <text
              x={mWidth - mPad.right - 66}
              y={Math.max(mPad.top + 11, demandLineY - 7)}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="monospace"
              fill="#FFFFFF"
            >
              Demanda: {dailyDemandKwh.toFixed(2)} kWh
            </text>
          </svg>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#F59E0B]" />
              Cosecha PV (3S2P · 6× 529 W NOCT) + HSP
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#0284C7]" />
              Demanda Tabla 2
            </span>
          </div>
          <span>Pase o toque un mes para inspeccionar HSP</span>
        </div>
      </div>

      {/* Chart 2: Carga y Descarga del Sistema (Ciclo 24h) */}
      <div className="surface-card p-5 flex flex-col justify-between gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7]">
              <BatteryCharging className="w-4 h-4" />
              Dinámica Energética 24 Horas · LiFePO4 48 V
            </div>
            <h3 className="font-display text-lg font-semibold text-[#0B2239] mt-0.5">
              Curva de Carga Solar y Descarga del Sistema
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Evolución horaria de generación PV (W), consumo activo (W) y Estado de Carga del banco (SoC %).
            </p>
          </div>
          <div className="font-mono-data tabular-nums text-right text-xs">
            <div className="text-[#0284C7] font-semibold">
              Rango SoC: {minSocDay}% – {maxSocDay}%
            </div>
            <div className="text-slate-500">Mínimo DoD 80%: 20%</div>
          </div>
        </div>

        {/* Active Hour Live Readout */}
        <div className="px-3.5 py-2 rounded-lg bg-[#F5EFE4] border border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-data tabular-nums">
          <span className="font-semibold text-[#0B2239]">
            {activeHourPoint.label} h
          </span>
          <span className="text-amber-700">
            PV: {activeHourPoint.solarW.toLocaleString('es-VE')} W
          </span>
          <span className="text-[#0B2239]">
            Carga: {activeHourPoint.loadW.toLocaleString('es-VE')} W
          </span>
          <span
            className={
              activeHourPoint.netFlowW >= 0
                ? 'text-emerald-700 font-semibold'
                : 'text-sky-700 font-semibold'
            }
          >
            {activeHourPoint.netFlowW >= 0
              ? `Cargando +${activeHourPoint.netFlowW} W`
              : `Descargando ${activeHourPoint.netFlowW} W`}
          </span>
          <span className="text-[#0284C7] font-semibold">
            SoC: {activeHourPoint.socPct}% ({activeHourPoint.batteryKwh.toFixed(1)} kWh)
          </span>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${hWidth} ${hHeight}`}
            className="w-full min-w-[460px] h-auto select-none"
            role="img"
            aria-label="Gráfica de carga y descarga 24 horas del sistema Solar Cubawatts"
          >
            {/* Gridlines */}
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = hPad.top + hPlotH - t * hPlotH;
              const wLabel = Math.round(t * maxPowerW);
              const socLabel = Math.round(t * 100);
              return (
                <g key={t}>
                  <line
                    x1={hPad.left}
                    y1={y}
                    x2={hWidth - hPad.right}
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray={t === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={hPad.left - 8}
                    y={y + 3}
                    textAnchor="end"
                    fontSize="10"
                    fontFamily="monospace"
                    fill="#64748B"
                  >
                    {wLabel}W
                  </text>
                  <text
                    x={hWidth - hPad.right + 8}
                    y={y + 3}
                    textAnchor="start"
                    fontSize="10"
                    fontFamily="monospace"
                    fill="#0284C7"
                  >
                    {socLabel}%
                  </text>
                </g>
              );
            })}

            {/* DoD 80% Limit (20% SoC floor) */}
            <line
              x1={hPad.left}
              y1={dodLimitY}
              x2={hWidth - hPad.right}
              y2={dodLimitY}
              stroke="#EF4444"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <text
              x={hWidth - hPad.right - 4}
              y={dodLimitY - 4}
              textAnchor="end"
              fontSize="9"
              fontFamily="monospace"
              fill="#DC2626"
            >
              Límite 20% SoC (80% DoD)
            </text>

            {/* Solar Generation Area + Line */}
            <path d={solarAreaPath} fill="#F59E0B" opacity="0.16" />
            <path
              d={solarPath}
              fill="none"
              stroke="#D97706"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />

            {/* System Load Demand Line */}
            <path
              d={loadPath}
              fill="none"
              stroke="#0B2239"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeDasharray="5 3"
            />

            {/* Battery SoC % Curve (Right Axis) */}
            <path
              d={socPath}
              fill="none"
              stroke="#0284C7"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />

            {/* Active Hour Vertical Marker */}
            <line
              x1={xForHour(activeHourIdx)}
              y1={hPad.top}
              x2={xForHour(activeHourIdx)}
              y2={hPad.top + hPlotH}
              stroke="#0B2239"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.5"
            />
            <circle
              cx={xForHour(activeHourIdx)}
              cy={yForWatt(activeHourPoint.solarW)}
              r={4}
              fill="#D97706"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
            <circle
              cx={xForHour(activeHourIdx)}
              cy={yForWatt(activeHourPoint.loadW)}
              r={4}
              fill="#0B2239"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
            <circle
              cx={xForHour(activeHourIdx)}
              cy={yForSoc(activeHourPoint.socPct)}
              r={4.5}
              fill="#0284C7"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />

            {/* X-axis Hour Labels & Hover Hit Zones */}
            {hourlyProfile.map((pt) => {
              const x = xForHour(pt.hour);
              const showLabel = pt.hour % 3 === 0 || pt.hour === 23;
              const hitW = hPlotW / 24;
              return (
                <g key={pt.hour}>
                  {showLabel && (
                    <text
                      x={x}
                      y={hHeight - 10}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="monospace"
                      fill={pt.hour === activeHourIdx ? '#0B2239' : '#64748B'}
                      fontWeight={pt.hour === activeHourIdx ? '700' : '400'}
                    >
                      {String(pt.hour).padStart(2, '0')}h
                    </text>
                  )}
                  <rect
                    x={x - hitW / 2}
                    y={hPad.top}
                    width={hitW}
                    height={hPlotH}
                    fill="transparent"
                    style={{ cursor: 'pointer' }}
                    onMouseEnter={() => setHoveredHour(pt.hour)}
                    onMouseLeave={() => setHoveredHour(null)}
                    onClick={() => onSelectHour(pt.hour)}
                  />
                </g>
              );
            })}
          </svg>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#D97706]" />
              Generación Solar (W)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#0B2239] border-b border-dashed" />
              Consumo Tabla 2 (W)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-1 bg-[#0284C7] rounded" />
              Banco LiFePO4 (SoC %)
            </span>
          </div>
          <span>Clic en hora sincroniza el reloj 3D</span>
        </div>
      </div>
    </section>
  );
}

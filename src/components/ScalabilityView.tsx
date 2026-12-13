import { ArrowUpRight, Compass } from 'lucide-react';
import { SCALABILITY_SCENARIOS } from '../data/cubawattsBaseline';
import { ScalabilityScenario } from '../types/solar';

interface ScalabilityViewProps {
  selectedScenarioId: string;
  onSelectScenario: (scenario: ScalabilityScenario) => void;
  onPreviewIn3D: (scenario: ScalabilityScenario) => void;
}

export function ScalabilityView({
  selectedScenarioId,
  onSelectScenario,
  onPreviewIn3D,
}: ScalabilityViewProps) {
  const active =
    SCALABILITY_SCENARIOS.find((s) => s.id === selectedScenarioId) ??
    SCALABILITY_SCENARIOS[0];

  const nominalBatteryKwh = (active.batteryBank48VCount * 48 * 200) / 1000;
  const usableBatteryKwh = nominalBatteryKwh * 0.8;
  const pvKwp = (active.recommendedPanels620W * 700) / 1000;

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-12 space-y-8">
      <div className="border-b border-[#0284C7]/15 pb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#3D566E]">
            Arquitectura modular Swing Energy + Estética costera Altura · Isla de Cubagua
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B2239] mt-1">
            Escalabilidad para Posadas, Campamentos y Turismo Sostenible
          </h2>
        </div>
        <button
          type="button"
          onClick={() => onPreviewIn3D(active)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0284C7] text-white hover:bg-[#0369A1] cursor-pointer whitespace-nowrap shrink-0 transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:ring-offset-2"
        >
          <Compass className="w-3.5 h-3.5" />
          Previsualizar {active.recommendedPanels620W} paneles en Escena 3D
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Scenario Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 stagger-cards">
        {SCALABILITY_SCENARIOS.map((sc) => {
          const isSelected = sc.id === active.id;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => onSelectScenario(sc)}
              className={`tactile-select text-left p-5 rounded-xl border flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
                isSelected
                  ? 'tactile-selected bg-[#071A2C] text-[#FAF7F2] border-[#38BDF8]'
                  : 'bg-[#FFFDF9] text-[#0B2239] border-[#0284C7]/18 hover:border-[#0284C7]/50'
              }`}
            >
              <div>
                <div
                  className={`text-xs font-medium ${
                    isSelected ? 'text-[#7DD3FC]' : 'text-[#0284C7]'
                  }`}
                >
                  {sc.residentsRange}
                </div>
                <h3 className="font-display text-lg font-semibold mt-1">
                  {sc.title}
                </h3>
                <p
                  className={`text-xs mt-2 leading-relaxed ${
                    isSelected ? 'text-[#CBD5E1]' : 'text-[#3D566E]'
                  }`}
                >
                  {sc.subtitle}
                </p>
              </div>
              <div
                className={`mt-4 pt-3 border-t flex items-center justify-between text-xs font-mono-data tabular-nums ${
                  isSelected
                    ? 'border-[#38BDF8]/20 text-[#EED9B7]'
                    : 'border-[#0284C7]/12 text-[#0284C7]'
                }`}
              >
                <span>{sc.dailyEnergyKwh.toFixed(2)} kWh/d</span>
                <span>{sc.recommendedPanels620W} × 700 W</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Scenario Technical Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div key={active.id} className="lg:col-span-2 surface-card p-6 space-y-6 animate-text-swap">
          <div className="animate-text-stack">
            <div className="text-xs text-[#0284C7] font-medium">
              Escenario seleccionado · {active.residentsRange}
            </div>
            <h3 className="font-display text-2xl font-semibold text-[#0B2239] mt-1">
              {active.title}
            </h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-[#0284C7]/15 font-mono-data tabular-nums">
            <div>
              <span className="block text-[11px] text-[#3D566E]">Arreglo 700 W STC</span>
              <span className="text-lg font-semibold text-[#0B2239]">
                {pvKwp.toFixed(2)} kWp
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-[#3D566E]">Demanda diaria</span>
              <span className="text-lg font-semibold text-[#0284C7]">
                {active.dailyEnergyKwh.toFixed(2)} kWh
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-[#3D566E]">Útil LiFePO4 (80%)</span>
              <span className="text-lg font-semibold text-[#0B2239]">
                {usableBatteryKwh.toFixed(2)} kWh
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-[#3D566E]">Área arreglo PV</span>
              <span className="text-lg font-semibold text-[#0B2239]">
                {active.pergolaFootprintM2.toFixed(1)} m²
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <div className="font-semibold text-[#0B2239]">
                Configuración Swing Energy escalada
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#0284C7]/10">
                <span className="text-[#3D566E]">Topología PV</span>
                <span className="font-mono-data font-medium text-[#0B2239]">{active.arrayTopology}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#0284C7]/10">
                <span className="text-[#3D566E]">Inversores</span>
                <span className="font-mono-data font-medium text-[#0B2239]">{active.inverterConfig}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#0284C7]/10">
                <span className="text-[#3D566E]">Controladores</span>
                <span className="font-mono-data font-medium text-[#0B2239]">{active.mpptConfig}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-[#3D566E]">Baterías 48 V / 200 Ah</span>
                <span className="font-mono-data tabular-nums font-medium text-[#0B2239]">
                  {active.batteryBank48VCount} ud{active.batteryBank48VCount > 1 ? 's' : ''}. ({nominalBatteryKwh.toFixed(2)} kWh nom.)
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-[#0B2239]">
                Cargas clave y perfil operativo
              </div>
              <ul className="space-y-2 text-[#3D566E]">
                {active.keyLoads.map((load) => (
                  <li
                    key={load}
                    className="p-2.5 bg-[#F5EFE4] border border-[#0284C7]/15 rounded-lg"
                  >
                    {load}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* ABRAE & Altura Coastal Architecture Integration Card */}
        <div className="surface-card p-6 flex flex-col justify-between">
          <div className="space-y-4">
            <h3 className="font-display text-lg font-semibold text-[#0B2239]">
              Criterio ABRAE y Lenguaje Altura Coastal
            </h3>
            <p className="text-xs text-[#3D566E] leading-relaxed">
              {active.abraeNotes}
            </p>
            <div className="pt-3 border-t border-[#0284C7]/12 space-y-2.5 text-xs text-[#3D566E]">
              <div>
                <strong className="text-[#0B2239]">Cero diésel:</strong> elimina
                ruido, emisiones y riesgo de derrame de hidrocarburos junto a las
                parcelas de algas marinas.
              </div>
              <div>
                <strong className="text-[#0B2239]">Montaje limpio:</strong> la
                base opera sobre el techo renovado Galvalume de Casa UDO, y las
                ampliaciones mayores suman módulos coplanares o cubiertas
                lastradas removibles sin concreto en suelo ABRAE.
              </div>
              <div>
                <strong className="text-[#0B2239]">Estandarización:</strong>{' '}
                todos los módulos escalan con paneles de 700 W STC (529 W NOCT)
                aprovechando hasta 18 unidades por MPPT 100 A / 150 V en barra de 48 V.
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onPreviewIn3D(active)}
            className="mt-6 w-full py-2.5 px-4 rounded-lg bg-[#071A2C] text-[#FAF7F2] text-xs font-semibold hover:bg-[#0E2F4F] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:ring-offset-2"
          >
            Aplicar escala en Maqueta 3D
          </button>
        </div>
      </div>
    </div>
  );
}

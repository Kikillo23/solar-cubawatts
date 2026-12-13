import { useState } from 'react';
import {
  Car,
  Droplets,
  Fuel,
  Leaf,
  ShieldCheck,
  Trees,
  VolumeX,
  Waves,
} from 'lucide-react';
import {
  ENVIRONMENTAL_FACTORS,
  KAPPAPHYCUS_FARM_DATA,
} from '../data/cubawattsBaseline';
import { SizingSummary } from '../types/solar';
import {
  calculateEnvironmentalImpact,
  GeneratorFuelType,
} from '../utils/solarCalculations';

interface EnvironmentalImpactViewProps {
  sizing: SizingSummary;
}

const HORIZON_OPTIONS = [
  { years: 1, label: '1 Año' },
  { years: 5, label: '5 Años' },
  { years: 10, label: '10 Años' },
  { years: 25, label: '25 Años (PV)' },
];

export function EnvironmentalImpactView({
  sizing,
}: EnvironmentalImpactViewProps) {
  const [horizonYears, setHorizonYears] = useState<number>(1);
  const [fuelType, setFuelType] = useState<GeneratorFuelType>('gasoline');

  const env = calculateEnvironmentalImpact(
    sizing.totalDailyKwh,
    sizing.pvDailyGenerationKwh,
    horizonYears,
    fuelType,
  );
  const f = ENVIRONMENTAL_FACTORS;

  const fmtInt = (n: number) => Math.round(n).toLocaleString('es-VE');
  const fmtDec = (n: number, d = 2) => n.toFixed(d).replace('.', ',');
  const fuelShort = fuelType === 'gasoline' ? 'gasolina' : 'diésel';

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-9">
      {/* Rubric Header + Fuel & Horizon Controls */}
      <header className="border-b border-emerald-700/20 pb-6 flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-3xl space-y-2">
          <div className="text-xs font-semibold text-emerald-800">
            Capítulo 04 · Impacto Ambiental y Cálculo de CO₂ Evitado
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B2239] leading-tight">
            CO₂ Evitado, Equivalencias Cotidianas y Protección de{' '}
            <em>{KAPPAPHYCUS_FARM_DATA.speciesScientific}</em>
          </h2>
          <p className="text-sm text-[#3D566E] leading-relaxed">
            Cálculo exacto del combustible y las emisiones evitadas en Cubagua
            al reemplazar una planta a{' '}
            <strong className="text-[#0B2239]">gasolina o diésel</strong> (con
            referencia de bomba en Isla de Margarita), traducido a ejemplos de
            rutina claros para el jurado.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Fuel Type Switch */}
          <div
            role="group"
            aria-label="Combustible de referencia desplazado"
            className="inline-flex items-center gap-1 p-1 bg-[#EFE6D6] border border-[#0284C7]/20 rounded-xl"
          >
            <button
              type="button"
              onClick={() => setFuelType('gasoline')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                fuelType === 'gasoline'
                  ? 'bg-[#0B2239] text-white'
                  : 'text-[#3D566E] hover:text-[#0B2239]'
              }`}
            >
              Planta Gasolina
            </button>
            <button
              type="button"
              onClick={() => setFuelType('diesel')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                fuelType === 'diesel'
                  ? 'bg-[#0B2239] text-white'
                  : 'text-[#3D566E] hover:text-[#0B2239]'
              }`}
            >
              Planta Diésel
            </button>
          </div>

          {/* Horizon Switch */}
          <div
            role="group"
            aria-label="Horizonte de cálculo ambiental"
            className="inline-flex items-center gap-1 p-1 bg-[#EFE6D6] border border-emerald-700/20 rounded-xl"
          >
            {HORIZON_OPTIONS.map((opt) => {
              const active = horizonYears === opt.years;
              return (
                <button
                  key={opt.years}
                  type="button"
                  onClick={() => setHorizonYears(opt.years)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                    active
                      ? 'bg-emerald-700 text-white'
                      : 'text-[#3D566E] hover:text-[#0B2239]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main CO2 & Fuel Formula Hero Card */}
      <section className="rounded-2xl bg-[#071A2C] text-[#FAF7F2] border border-emerald-400/30 p-6 sm:p-7 space-y-6 shadow-md">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono-data text-emerald-300">
              <Leaf className="w-4 h-4" aria-hidden="true" />
              CO₂ evitado vs. planta {fuelShort} ({horizonYears}{' '}
              {horizonYears === 1 ? 'año' : 'años'})
            </div>
            <div className="font-mono-data tabular-nums text-4xl sm:text-5xl font-bold text-white">
              {fmtDec(env.co2TonsAvoided, 2)}{' '}
              <span className="text-xl sm:text-2xl font-normal text-emerald-300">
                t CO₂
              </span>
            </div>
            <div className="text-xs font-mono-data tabular-nums text-[#BAE6FD]">
              {fmtInt(env.co2KgAvoided)} kg de CO₂ no liberados ·{' '}
              {fmtInt(env.fuelLitersAvoided)} L de {fuelShort} evitados
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#0D273F] border border-[#38BDF8]/20 rounded-xl p-4 sm:p-5 space-y-2.5">
            <div className="text-xs font-medium text-[#EED9B7]">
              Fórmula transparente de cálculo (Factor IPCC / EPA · Planta aislada 5 kVA)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono-data tabular-nums">
              <div className="bg-[#071A2C]/80 rounded-lg p-3 border border-white/10">
                <div className="text-[11px] text-[#7DD3FC]">1. Energía cubierta</div>
                <div className="text-sm font-bold text-white mt-0.5">
                  {fmtInt(env.annualDemandKwh * horizonYears)} kWh
                </div>
                <div className="text-[11px] text-[#CBD5E1] mt-0.5">
                  {fmtDec(sizing.totalDailyKwh)} kWh/d × 365 × {horizonYears}a
                </div>
              </div>
              <div className="bg-[#071A2C]/80 rounded-lg p-3 border border-white/10">
                <div className="text-[11px] text-[#FDE68A]">
                  2. Consumo ({fmtDec(env.litersPerKwh)} L/kWh)
                </div>
                <div className="text-sm font-bold text-white mt-0.5">
                  {fmtInt(env.fuelLitersAvoided)} litros
                </div>
                <div className="text-[11px] text-[#CBD5E1] mt-0.5">
                  Ref. Margarita: $0,50 USD/L
                </div>
              </div>
              <div className="bg-[#071A2C]/80 rounded-lg p-3 border border-emerald-400/30">
                <div className="text-[11px] text-emerald-300">
                  3. Emisión ({fmtDec(env.co2KgPerLiter)} kg/L)
                </div>
                <div className="text-sm font-bold text-emerald-300 mt-0.5">
                  {fmtInt(env.co2KgAvoided)} kg CO₂
                </div>
                <div className="text-[11px] text-[#CBD5E1] mt-0.5">
                  ~{fmtDec(env.litersPerKwh * env.co2KgPerLiter)} kg CO₂/kWh
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Everyday Routine Analogies */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#0284C7]/15 pb-2.5">
          <h3 className="font-display text-2xl font-semibold text-[#0B2239]">
            Equivalencias en Ejemplos de Rutina ({horizonYears}{' '}
            {horizonYears === 1 ? 'Año' : 'Años'} · {env.fuelLabel})
          </h3>
          <span className="text-xs text-[#3D566E]">
            Comparaciones cotidianas para dimensionar el ahorro ambiental real
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 stagger-cards">
          {/* Analogy 1: Fuel & Jerrycans */}
          <article className="surface-card p-5 space-y-3 border-t-4 border-t-amber-500">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-800">
                En Combustible y Bidones
              </span>
              <Fuel className="w-5 h-5 text-amber-600" aria-hidden="true" />
            </div>
            <div className="font-mono-data tabular-nums text-3xl font-bold text-[#0B2239]">
              {fmtInt(env.fuelLitersAvoided)}{' '}
              <span className="text-base font-medium text-[#3D566E]">
                L {fuelShort}
              </span>
            </div>
            <ul className="space-y-2 text-xs text-[#3D566E] pt-2 border-t border-[#0284C7]/12">
              <li className="flex justify-between gap-2">
                <span>Bidones de {f.jerrycanLiters} L en lancha:</span>
                <strong className="font-mono-data tabular-nums text-[#0B2239]">
                  {fmtInt(env.jerrycans20LAvoided)} bidones
                </strong>
              </li>
              <li className="flex justify-between gap-2">
                <span>Tanques de carro sedán ({f.carTankLiters} L):</span>
                <strong className="font-mono-data tabular-nums text-[#0B2239]">
                  {fmtInt(env.carTanks50LAvoided)} tanques llenos
                </strong>
              </li>
              <li className="flex justify-between gap-2">
                <span>Equivalente en galones:</span>
                <strong className="font-mono-data tabular-nums text-[#0B2239]">
                  {fmtInt(env.fuelGallonsAvoided)} gal.
                </strong>
              </li>
            </ul>
            <p className="text-[11px] text-[#3D566E] leading-relaxed bg-[#F5EFE4] rounded-lg p-2.5">
              Son aprox.{' '}
              <strong>
                {fmtDec(env.jerrycans20LAvoided / (horizonYears * 12), 1)} bidones mensuales
              </strong>{' '}
              que ya no hay que comprar en Margarita ni embarcar hacia las
              parcelas de <em>Kappaphycus</em>.
            </p>
          </article>

          {/* Analogy 2: Car distance */}
          <article className="surface-card p-5 space-y-3 border-t-4 border-t-[#0284C7]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#0284C7]">
                En Distancia de un Vehículo
              </span>
              <Car className="w-5 h-5 text-[#0284C7]" aria-hidden="true" />
            </div>
            <div className="font-mono-data tabular-nums text-3xl font-bold text-[#0B2239]">
              {fmtInt(env.carKmEquivalent)}{' '}
              <span className="text-base font-medium text-[#3D566E]">km</span>
            </div>
            <ul className="space-y-2 text-xs text-[#3D566E] pt-2 border-t border-[#0284C7]/12">
              <li className="flex justify-between gap-2">
                <span>Vueltas a Isla de Margarita (~150 km):</span>
                <strong className="font-mono-data tabular-nums text-[#0B2239]">
                  {fmtInt(env.margaritaLapsEquivalent)} vueltas
                </strong>
              </li>
              <li className="flex justify-between gap-2">
                <span>Viajes Caracas ↔ Valencia (360 km):</span>
                <strong className="font-mono-data tabular-nums text-[#0B2239]">
                  {fmtInt(env.caracasValenciaTripsEquivalent)} viajes
                </strong>
              </li>
              <li className="flex justify-between gap-2">
                <span>Vueltas a la circunferencia terrestre:</span>
                <strong className="font-mono-data tabular-nums text-[#0B2239]">
                  {fmtDec(env.earthLapsEquivalent, 2)}×
                </strong>
              </li>
            </ul>
            <p className="text-[11px] text-[#3D566E] leading-relaxed bg-[#F5EFE4] rounded-lg p-2.5">
              Con un automóvil sedán promedio (<strong>0,192 kg CO₂/km</strong>,
              EPA): equivale a retirar un vehículo particular de circulación
              durante todo el período.
            </p>
          </article>

          {/* Analogy 3: Adult Trees & Blue Carbon */}
          <article className="surface-card p-5 space-y-3 border-t-4 border-t-emerald-600">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-700">
                En Bosque y Carbono Azul
              </span>
              <Trees className="w-5 h-5 text-emerald-600" aria-hidden="true" />
            </div>
            <div className="font-mono-data tabular-nums text-3xl font-bold text-emerald-700">
              {fmtInt(env.adultTreesEquivalent)}{' '}
              <span className="text-base font-medium text-[#3D566E]">árboles</span>
            </div>
            <ul className="space-y-2 text-xs text-[#3D566E] pt-2 border-t border-[#0284C7]/12">
              <li className="flex justify-between gap-2">
                <span>Absorción árbol adulto:</span>
                <strong className="font-mono-data tabular-nums text-[#0B2239]">
                  {f.treeCo2KgPerYear} kg CO₂/año
                </strong>
              </li>
              <li className="flex justify-between gap-2">
                <span>Emisión directa en Cubagua:</span>
                <strong className="font-mono-data text-emerald-700">
                  0 kg CO₂ · 0 humos
                </strong>
              </li>
              <li className="flex justify-between gap-2">
                <span>Sinergia con las 5 parcelas:</span>
                <strong className="font-mono-data text-[#0B2239]">
                  <em>Kappaphycus</em> (C azul)
                </strong>
              </li>
            </ul>
            <p className="text-[11px] text-[#3D566E] leading-relaxed bg-[#F5EFE4] rounded-lg p-2.5">
              Además de evitar <strong>{fmtDec(env.co2TonsAvoided)} t CO₂</strong>,
              el cultivo sano de <em>Kappaphycus alvarezii</em> fija carbono
              disuelto y protege la biodiversidad costera.
            </p>
          </article>
        </div>
      </section>

      {/* Other Environmental Factors in Cubagua ABRAE */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0B2239]">
            <Droplets className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
            Cero Derrames Marinos
          </div>
          <p className="text-xs text-[#3D566E] leading-relaxed">
            Elimina el trasiego de combustible y aceite en la orilla, protegiendo
            la calidad del agua de las 5 parcelas de <em>Kappaphycus</em>.
          </p>
        </div>

        <div className="surface-card p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0B2239]">
            <VolumeX className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            0 dB Ruido en Fauna Costera
          </div>
          <p className="text-xs text-[#3D566E] leading-relaxed">
            Silencio total frente a los 75–85 dB de una planta a combustión,
            protegiendo aves marinas y mejorando el descanso nocturno.
          </p>
        </div>

        <div className="surface-card p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0B2239]">
            <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            0 m³ Concreto en Suelo ABRAE
          </div>
          <p className="text-xs text-[#3D566E] leading-relaxed">
            Montaje coplanar sobre techo renovado Galvalume con tornillería AISI
            316: cero excavación invasiva y 100% desmontable.
          </p>
        </div>

        <div className="surface-card p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0B2239]">
            <Waves className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
            Batería Rack LiFePO4 Limpia
          </div>
          <p className="text-xs text-[#3D566E] leading-relaxed">
            Sin plomo ni vapores ácidos corrosivos, con vida útil de 12–15 años
            (&gt;6.000 ciclos) reduciendo 4× los residuos peligrosos.
          </p>
        </div>
      </section>
    </div>
  );
}

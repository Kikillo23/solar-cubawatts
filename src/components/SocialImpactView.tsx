import {
  Anchor,
  ArrowRight,
  CheckCircle2,
  Radio,
  ShieldAlert,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import {
  HD_VISUAL_ASSETS,
  PROJECT_METADATA,
  SOCIAL_IMPACT_DATA,
} from '../data/cubawattsBaseline';
import { SizingSummary } from '../types/solar';
import { TestimonialsHighlightSection } from './NarrativeSections';

interface SocialImpactViewProps {
  sizing: SizingSummary;
  onOpenScene?: () => void;
}

export function SocialImpactView({
  sizing,
  onOpenScene,
}: SocialImpactViewProps) {
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-10">
      {/* Rubric Header */}
      <header className="border-b border-[#0284C7]/20 pb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl space-y-2">
          <div className="text-xs font-semibold text-[#0284C7]">
            Capítulo 03 · Impacto Social y Habitabilidad en Isla
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B2239] leading-tight">
            Condiciones Óptimas para Permanecer y Potenciar el Cultivo de{' '}
            <em>Kappaphycus alvarezii</em>
          </h2>
          <p className="text-sm text-[#3D566E] leading-relaxed">
            La granja marina de{' '}
            <strong className="text-[#0B2239]">
              <em>Kappaphycus alvarezii</em> en Cubagua (Revolution Seaweed / Casa UDO)
            </strong>{' '}
            no se ha podido aprovechar al máximo porque, sin electricidad
            autogenerada, el equipo humano no cuenta con condiciones óptimas
            para permanecer de forma continua en la isla.
          </p>
        </div>

        <div className="surface-card px-4 py-3 flex items-center gap-3">
          <Users className="w-5 h-5 text-[#0284C7] shrink-0" />
          <div className="text-xs">
            <div className="font-semibold text-[#0B2239]">Capacidad Humana Habilitada</div>
            <div className="font-mono-data tabular-nums text-[#0284C7] font-semibold">
              4 residentes fijos · hasta 8 en cosecha/abastecimiento
            </div>
          </div>
        </div>
      </header>

      {/* Before vs After Transformation Card */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-rose-200/90 bg-[#FFFDF9] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-rose-100 pb-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <h3 className="font-display text-xl font-semibold text-[#0B2239]">
                Situación Actual (Sin Electricidad Continua)
              </h3>
            </div>
            <span className="font-mono-data text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
              Cuello de botella
            </span>
          </div>
          <ul className="space-y-3 text-xs sm:text-sm text-[#3D566E]">
            {SOCIAL_IMPACT_DATA.beforeState.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-emerald-300/80 bg-gradient-to-br from-[#FFFDF9] to-emerald-50/40 p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-emerald-200/70 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-700" />
              <h3 className="font-display text-xl font-semibold text-[#0B2239]">
                Con Solar Cubawatts ({sizing.totalDailyKwh.toFixed(2).replace('.', ',')} kWh/día · 24/7)
              </h3>
            </div>
            <span className="font-mono-data text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
              Operación óptima
            </span>
          </div>
          <ul className="space-y-3 text-xs sm:text-sm text-[#0B2239]">
            {SOCIAL_IMPACT_DATA.afterState.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 4 Concrete Social Impact Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 stagger-cards">
        {SOCIAL_IMPACT_DATA.pillars.map((pillar) => (
          <article
            key={pillar.code}
            className="surface-card p-5 flex flex-col justify-between gap-3"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono-data text-xs font-bold text-[#0284C7]">
                  {pillar.code}
                </span>
                <span className="font-mono-data text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EFE6D6] text-[#0B2239]">
                  {pillar.metric}
                </span>
              </div>
              <h3 className="font-heading text-sm font-bold text-[#0B2239] leading-snug">
                {pillar.title}
              </h3>
              <p className="text-xs text-[#3D566E] leading-relaxed">
                {pillar.description}
              </p>
            </div>
          </article>
        ))}
      </section>

      {/* Visual Spotlight: Pier Community Charging + Dorms/Comms */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <figure className="lg:col-span-6 surface-card overflow-hidden flex flex-col">
          <div className="aspect-[16/9] bg-[#EFE6D6] overflow-hidden">
            <img
              src={HD_VISUAL_ASSETS.pierUsbSeaweed}
              alt="Muelle en L con iluminación LED y estación comunitaria USB de 10 puertos frente a las parcelas de algas"
              width={960}
              height={540}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <figcaption className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 font-mono-data text-[11px] font-semibold text-[#0284C7]">
                <Anchor className="w-3.5 h-3.5" />
                Impacto Comunitario Directo en Muelle
              </div>
              <h3 className="font-display text-xl font-semibold text-[#0B2239] mt-1">
                Estación USB 10 Puertos y Balizas LED para Pescadores y Cultivadores
              </h3>
              <p className="text-xs text-[#3D566E] mt-1.5 leading-relaxed">
                Los pescadores artesanales y trabajadores independientes que faenan frente a las 5 parcelas de algas disponen de un punto seguro y gratuito para cargar celulares, linternas y equipos GPS, con desembarco iluminado de noche.
              </p>
            </div>
            {onOpenScene && (
              <button
                type="button"
                onClick={onOpenScene}
                className="self-start inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] cursor-pointer"
              >
                Ver muelle y granja de algas en 3D
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </figcaption>
        </figure>

        <figure className="lg:col-span-6 surface-card overflow-hidden flex flex-col">
          <div className="aspect-[16/9] bg-[#EFE6D6] overflow-hidden">
            <img
              src={HD_VISUAL_ASSETS.dormsCommsRoom}
              alt="Dormitorios ventilados y estación de comunicaciones satelitales y radio VHF en Casa UDO"
              width={960}
              height={540}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <figcaption className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 font-mono-data text-[11px] font-semibold text-[#0284C7]">
                <Radio className="w-3.5 h-3.5" />
                Habitabilidad y Seguridad Ocupacional · {PROJECT_METADATA.stationName}
              </div>
              <h3 className="font-display text-xl font-semibold text-[#0B2239] mt-1">
                Descanso Térmico, Cadena de Frío y Enlace VHF / Satelital 24 h
              </h3>
              <p className="text-xs text-[#3D566E] mt-1.5 leading-relaxed">
                4 ventiladores continuos, conservación de alimentos y muestras biológicas (Cto. 2), bombeo de agua desde los 3 tanques (Cto. 3) y comunicación ininterrumpida con Margarita convierten a Cubagua en un puesto de trabajo digno y seguro.
              </p>
            </div>
            <div className="font-mono-data text-[11px] text-[#3D566E] pt-2 border-t border-[#0284C7]/12">
              Impacto indirecto: formación de investigadores/tesistas y empleo azul estable en Nueva Esparta.
            </div>
          </figcaption>
        </figure>
      </section>

      {/* Real Testimonials & Field Validation */}
      <TestimonialsHighlightSection />
    </div>
  );
}

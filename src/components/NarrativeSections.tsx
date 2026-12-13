import { ArrowDown, ArrowUpRight, Box, CheckCircle2, Quote, ShieldCheck } from 'lucide-react';
import {
  BASELINE_BUDGET_USD,
  HD_VISUAL_ASSETS,
  PHASE_ORDER,
  PHASES_META,
  PRESENTATION_CHAPTERS,
  PROJECT_METADATA,
  PROJECT_OBJECTIVES,
  PROJECT_PROBLEM_POINTS,
  PROJECT_TESTIMONIALS,
  SITE_PHOTOS,
} from '../data/cubawattsBaseline';
import { AppSection, SizingSummary } from '../types/solar';
import { ScrollReveal } from './ScrollReveal';

interface PortadaHeroSectionProps {
  sizing: SizingSummary;
  onNavigateToSection: (section: AppSection) => void;
}

export function PortadaHeroSection({
  sizing,
  onNavigateToSection,
}: PortadaHeroSectionProps) {
  return (
    <section
      id="portada"
      className="scroll-mt-20 relative min-h-[calc(100vh-64px)] flex flex-col justify-end overflow-hidden bg-[#071A2C] text-[#FAF7F2]"
    >
      {/* Full-bleed HD Dusk / Tarde-Noche Illuminated Pier & Station Panorama */}
      <img
        src={HD_VISUAL_ASSETS.heroDuskPanorama}
        alt="Panorámica de tarde-noche en Isla de Cubagua con muelle en L iluminado y Estación Casa UDO"
        width={1920}
        height={1080}
        fetchPriority="high"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
      />
      {/* Measured Deep Caribbean Blue & Dusk Contrast Scrim for WCAG AA Legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#061829] via-[#071A2C]/72 to-[#071A2C]/30"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-tex-abyssal opacity-35 mix-blend-soft-light pointer-events-none"
      />

      <div className="relative z-10 max-w-[1280px] w-full mx-auto px-6 pt-16 pb-10 sm:pb-12 space-y-7">
        <div className="max-w-3xl space-y-4 animate-text-stack">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium tracking-[0.04em] text-[#EED9B7]">
            <span>{PROJECT_METADATA.location}</span>
            <span aria-hidden="true" className="text-[#38BDF8]/50">/</span>
            <span className="font-mono-data tabular-nums text-[#7DD3FC]">
              {PROJECT_METADATA.coordinates}
            </span>
            <span aria-hidden="true" className="text-[#38BDF8]/50">/</span>
            <span>{PROJECT_METADATA.abraeStatus}</span>
          </div>

          <h1
            className="font-display font-semibold text-[#FAF7F2] leading-[1.02] tracking-[-0.015em]"
            style={{ fontSize: 'clamp(2.5rem, 5.2vw, 4.45rem)' }}
          >
            {PROJECT_METADATA.title}
          </h1>

          <p className="text-base sm:text-lg text-[#E2E8F0] leading-relaxed max-w-2xl">
            Autogeneración solar fotovoltaica Off-Grid para llevar electricidad
            continua a la{' '}
            <span className="text-[#FAF7F2] font-semibold">
              granja de algas <em>Kappaphycus alvarezii</em> en Cubagua ({PROJECT_METADATA.stationName})
            </span>
            , creando las condiciones óptimas de habitabilidad para que más
            personas puedan permanecer y aprovechar el cultivo al máximo.
          </p>

          {/* Authors & Facilitators Clean Typography Block */}
          <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[#38BDF8]/20 max-w-2xl">
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] text-[#7DD3FC]">
                Autores del Proyecto
              </div>
              <div className="mt-1 text-sm font-medium text-[#FAF7F2] leading-snug">
                {PROJECT_METADATA.team.join(' · ')}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] text-[#7DD3FC]">
                Facilitadores y Asesoría
              </div>
              <div className="mt-1 text-sm font-medium text-[#FAF7F2] leading-snug">
                {PROJECT_METADATA.udoAdvisor} · Asesoría:{' '}
                {PROJECT_METADATA.unimarAdvisors.join(', ')}
              </div>
            </div>
          </div>

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateToSection('contexto')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#EED9B7] text-[#071A2C] hover:bg-[#F7E8CE] transition-[transform,background-color] duration-200 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#071A2C]"
            >
              Comenzar recorrido · Contexto
              <ArrowDown className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateToSection('scene')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg border border-[#38BDF8]/45 bg-[#0284C7]/85 text-white hover:bg-[#0284C7] transition-[transform,background-color] duration-200 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#071A2C]"
            >
              <Box className="w-4 h-4 text-[#BAE6FD]" aria-hidden="true" />
              Ir a Maqueta 3D
            </button>
          </div>
        </div>

        {/* Clean Sequential Presentation Roadmap (Context -> Engineering -> Impacts -> Defense) */}
        <div className="space-y-2.5 pt-4 border-t border-[#38BDF8]/25">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#BAE6FD]">
            <span className="font-medium">
              Recorrido del Proyecto · De la realidad en Cubagua a la ingeniería y sus impactos
            </span>
            <span className="font-mono-data tabular-nums text-[#EED9B7]">
              {sizing.pvArrayKwp.toFixed(2).replace('.', ',')} kWp STC ({sizing.pvNoctKw.toFixed(2).replace('.', ',')} kW NOCT) · {sizing.batteryNominalKwh.toFixed(2).replace('.', ',')} kWh · ${BASELINE_BUDGET_USD.toLocaleString('es-VE')} USD
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
            {PRESENTATION_CHAPTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateToSection(item.id)}
                className="group text-left rounded-xl bg-[#0B2239]/85 hover:bg-[#0F2D4A] border border-[#38BDF8]/25 hover:border-[#EED9B7]/60 px-3.5 py-3 transition-[transform,background-color,border-color] duration-200 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono-data font-bold text-white"
                    style={{ backgroundColor: item.accentHex }}
                  >
                    {item.step}
                  </span>
                  <ArrowUpRight
                    className="w-3.5 h-3.5 text-[#7DD3FC] opacity-70 group-hover:opacity-100 group-hover:translate-x-0.5 transition-[transform,opacity]"
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-2 text-sm font-semibold text-[#FAF7F2] leading-snug">
                  {item.label}
                </div>
                <p className="mt-1 text-[11px] text-[#CBD5E1] leading-snug">
                  {item.focus}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function ContextSection() {
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-10">
      {/* Chapter Header */}
      <header className="border-b border-[#0284C7]/20 pb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl space-y-2">
          <div className="text-xs font-semibold text-[#0B7A88]">
            Capítulo 01 · Contexto y Problemática en Isla de Cubagua
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B2239] leading-tight">
            Sin electricidad continua, Cubagua no puede retener al equipo que exige la granja de{' '}
            <em>Kappaphycus alvarezii</em>
          </h2>
          <p className="text-sm text-[#3D566E] leading-relaxed">
            La estación Casa UDO y las 5 parcelas marinas de{' '}
            <strong className="text-[#0B2239]">
              Revolution Seaweed (<em>Kappaphycus alvarezii</em>)
            </strong>{' '}
            operan aisladas de la red continental en zona protegida ABRAE. Llevar
            energía solar autogenerada resuelve la habitabilidad y libera el
            potencial productivo del cultivo.
          </p>
        </div>

        <div className="surface-card px-4 py-3 text-xs">
          <div className="font-semibold text-[#0B2239]">Emplazamiento Real</div>
          <div className="font-mono-data text-[#0284C7]">
            {PROJECT_METADATA.coordinates} · {PROJECT_METADATA.residentsBaseline}
          </div>
        </div>
      </header>

      {/* Problem Points + General Objective */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="p-5 rounded-xl bg-[#FFFDF9] border border-[#0284C7]/20 text-sm text-[#0B2239] leading-relaxed shadow-xs">
            <span className="block text-xs font-semibold text-[#0284C7] mb-1.5">
              Objetivo General del Proyecto
            </span>
            {PROJECT_OBJECTIVES.general}
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-[#0B2239]">
              Propuesta Constructiva · 3 Circuitos Independientes AC 120 V
            </div>
            <div className="divide-y divide-[#0284C7]/12 border border-[#0284C7]/18 rounded-xl bg-[#FFFDF9] overflow-hidden">
              {PHASE_ORDER.map((pid) => {
                const meta = PHASES_META[pid];
                return (
                  <div
                    key={pid}
                    className="p-3.5 flex items-start gap-3 transition-colors duration-200 hover:bg-[#EFE6D6]/40"
                  >
                    <span
                      className="w-3 h-1.5 rounded-xs mt-1.5 shrink-0"
                      style={{ backgroundColor: meta.colorHex }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#0B2239]">
                        {meta.title}
                      </div>
                      <div className="text-[11px] text-[#3D566E] mt-0.5 leading-relaxed">
                        {meta.deploymentScope}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="divide-y divide-[#0284C7]/12 surface-card overflow-hidden">
            {PROJECT_PROBLEM_POINTS.map((pt) => (
              <div
                key={pt.code}
                className="p-4 sm:p-5 flex items-start gap-3.5 transition-colors duration-200 hover:bg-[#EFE6D6]/45"
              >
                <span className="font-mono-data tabular-nums text-sm font-semibold text-[#0284C7] shrink-0 pt-0.5">
                  {pt.code}.
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-semibold text-[#0B2239]">
                    {pt.title}
                  </h3>
                  <p className="text-xs text-[#3D566E] mt-1 leading-relaxed">
                    {pt.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {PROJECT_OBJECTIVES.specific.map((obj) => (
              <div key={obj.code} className="surface-card p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono-data text-xs font-semibold text-[#0284C7]">
                      Objetivo {obj.code}
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-semibold text-[#0B2239] mt-1.5">
                    {obj.title}
                  </h3>
                  <p className="text-xs text-[#3D566E] mt-1 leading-relaxed">
                    {obj.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Real Cubagua Photography + Photorealistic AI Architectural Renders */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#0284C7]/15 pb-2.5">
          <h3 className="font-display text-2xl font-semibold text-[#0B2239]">
            Evidencia Real en Sitio y Visualizaciones IA de la Propuesta
          </h3>
          <span className="text-xs text-[#3D566E]">
            Levantamiento fotográfico en Cubagua + renders IA del muelle, cubierta Galvalume y sala técnica
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 stagger-cards">
          {SITE_PHOTOS.slice(0, 2).map((photo) => (
            <figure key={photo.src} className="group surface-card overflow-hidden flex flex-col">
              <div className="aspect-[16/10] bg-[#EFE6D6] overflow-hidden">
                <img
                  src={photo.src}
                  alt={photo.title}
                  width={800}
                  height={500}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
              </div>
              <figcaption className="p-3.5 flex-1">
                <div className="text-[11px] font-mono-data font-semibold text-[#0B7A88]">
                  Foto Real en Sitio
                </div>
                <div className="text-xs font-semibold text-[#0B2239] mt-0.5">{photo.title}</div>
                <p className="text-[11px] text-[#3D566E] mt-1 leading-relaxed">{photo.caption}</p>
              </figcaption>
            </figure>
          ))}

          <figure className="group surface-card overflow-hidden flex flex-col">
            <div className="aspect-[16/10] bg-[#EFE6D6] overflow-hidden">
              <img
                src={HD_VISUAL_ASSETS.pierUsbSeaweed}
                alt="Render IA del muelle en L iluminado con balizas LED, estación USB 10 puertos y parcelas de Kappaphycus"
                width={800}
                height={500}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
            </div>
            <figcaption className="p-3.5 flex-1">
              <div className="text-[11px] font-mono-data font-semibold text-[#0284C7]">
                Render IA · Muelle y Cultivo
              </div>
              <div className="text-xs font-semibold text-[#0B2239] mt-0.5">
                Muelle en L, 3 Balizas LED y Estación USB 10 Puertos
              </div>
              <p className="text-[11px] text-[#3D566E] mt-1 leading-relaxed">
                Iluminación nocturna segura y carga comunitaria frente a las 5 parcelas de <em>Kappaphycus alvarezii</em> sin plantas a combustible.
              </p>
            </figcaption>
          </figure>

          <figure className="group surface-card overflow-hidden flex flex-col">
            <div className="aspect-[16/10] bg-[#EFE6D6] overflow-hidden">
              <img
                src={HD_VISUAL_ASSETS.udoRenovatedRoof}
                alt="Render IA del techo renovado Galvalume con 6 paneles solares 700 W STC en 3S2P en Casa UDO"
                width={800}
                height={500}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
            </div>
            <figcaption className="p-3.5 flex-1">
              <div className="text-[11px] font-mono-data font-semibold text-[#0284C7]">
                Render IA · Cubierta 3S2P
              </div>
              <div className="text-xs font-semibold text-[#0B2239] mt-0.5">
                Techo Renovado Galvalume + 6 × 700 W STC (3S2P · 529 W NOCT)
              </div>
              <p className="text-[11px] text-[#3D566E] mt-1 leading-relaxed">
                Reemplaza el zinc oxidado por cubierta térmica Aluzinc con rieles anodizados y tornillería AISI 316 sin concreto en suelo ABRAE.
              </p>
            </figcaption>
          </figure>

          <figure className="group surface-card overflow-hidden flex flex-col">
            <div className="aspect-[16/10] bg-[#EFE6D6] overflow-hidden">
              <img
                src={HD_VISUAL_ASSETS.techRoomEnclosedDoor}
                alt="Render IA de sala técnica cerrada con puerta de acero y rejillas de ventilación"
                width={800}
                height={500}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
            </div>
            <figcaption className="p-3.5 flex-1">
              <div className="text-[11px] font-mono-data font-semibold text-[#0284C7]">
                Render IA · Sala Técnica IP65
              </div>
              <div className="text-xs font-semibold text-[#0B2239] mt-0.5">
                Cuarto Técnico Cerrado con Puerta Marina y Rejillas Louver
              </div>
              <p className="text-[11px] text-[#3D566E] mt-1 leading-relaxed">
                Resguarda el inversor 5 kW, MPPT 100 A/150 V, SPDs y banco doble 2× Rack 48 V/200 Ah (36 h respaldo) frente a la niebla salina.
              </p>
            </figcaption>
          </figure>

          <figure className="group surface-card overflow-hidden flex flex-col">
            <div className="aspect-[16/10] bg-[#EFE6D6] overflow-hidden">
              <img
                src={HD_VISUAL_ASSETS.satelliteCubagua}
                alt="Render IA vista aérea satelital del emplazamiento completo en Isla de Cubagua"
                width={800}
                height={500}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
            </div>
            <figcaption className="p-3.5 flex-1">
              <div className="text-[11px] font-mono-data font-semibold text-[#0284C7]">
                Render IA · Emplazamiento Integral
              </div>
              <div className="text-xs font-semibold text-[#0B2239] mt-0.5">
                Vista Aérea de Casa UDO, 3 Tanques, Muelle y 5 Parcelas
              </div>
              <p className="text-[11px] text-[#3D566E] mt-1 leading-relaxed">
                Integración completa de la micro-red solar con la costa turquesa de Cubagua, respetando el perímetro ABRAE.
              </p>
            </figcaption>
          </figure>
        </div>
      </div>
    </div>
  );
}

export function TestimonialsHighlightSection() {
  return (
    <div className="bg-tex-abyssal text-[#FAF7F2] rounded-2xl p-6 sm:p-8 border border-[#0284C7]/25">
      <ScrollReveal className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#38BDF8]/20 pb-4">
          <div className="reveal-text-stack">
            <div className="text-xs font-semibold text-[#7DD3FC]">
              Validación en Sitio · Actores Clave
            </div>
            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#FAF7F2] mt-1">
              Perspectiva Académica, Productiva y Técnica
            </h3>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs text-[#EED9B7]">
            <ShieldCheck className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
            Tutoría del Proyecto · Revolution Seaweed · Asesoría Técnica
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 stagger-cards">
          {PROJECT_TESTIMONIALS.map((t) => (
            <article
              key={t.author}
              className="card-lift bg-[#0D273F] border border-[#38BDF8]/22 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 hover:border-[#38BDF8]/55"
            >
              <div className="space-y-2.5">
                <Quote className="w-4 h-4 text-[#EED9B7]" aria-hidden="true" />
                <p className="text-xs sm:text-sm text-[#E2E8F0] leading-relaxed">
                  “{t.quote}”
                </p>
              </div>
              <div className="pt-3 border-t border-[#38BDF8]/15">
                <div className="text-sm font-semibold text-[#FAF7F2]">
                  {t.author}
                </div>
                <div className="text-[11px] text-[#BAE6FD]/80 mt-0.5">{t.role}</div>
                <div className="mt-1.5 font-mono-data tabular-nums text-[11px] text-[#7DD3FC]">
                  {t.metric}
                </div>
              </div>
            </article>
          ))}
        </div>
      </ScrollReveal>
    </div>
  );
}

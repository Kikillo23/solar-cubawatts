import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Scale,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  JURY_ARGUMENTS,
  JURY_QA_ITEMS,
  MARINE_RISK_MITIGATIONS,
} from '../data/cubawattsBaseline';
import { ScalabilityScenario, ValidationPoint } from '../types/solar';
import { ScalabilityView } from './ScalabilityView';
import { ValidationAbraeView } from './ValidationAbraeView';

type SupportTabId = 'qa' | 'risks' | 'validation' | 'scalability';

interface ArgumentationDefenseViewProps {
  validationPoints: ValidationPoint[];
  onChangeValidationStatus: (
    id: string,
    status: ValidationPoint['status'],
  ) => void;
  onUpdateValidationNote: (id: string, note: string) => void;
  selectedScenarioId: string;
  onSelectScenario: (scenario: ScalabilityScenario) => void;
  onPreviewScenarioIn3D: (scenario: ScalabilityScenario) => void;
}

export function ArgumentationDefenseView({
  validationPoints,
  onChangeValidationStatus,
  onUpdateValidationNote,
  selectedScenarioId,
  onSelectScenario,
  onPreviewScenarioIn3D,
}: ArgumentationDefenseViewProps) {
  const [supportTab, setSupportTab] = useState<SupportTabId>('qa');
  const [openQaIndex, setOpenQaIndex] = useState<number>(0);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 space-y-10">
      {/* Rubric Header */}
      <header className="border-b border-indigo-700/20 pb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl space-y-2">
          <div className="text-xs font-semibold text-indigo-700">
            Capítulo 06 · Sustentación Técnica y Defensa del Proyecto
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B2239] leading-tight">
            Sustentación Técnica, Respuestas Clave y Viabilidad Escalable
          </h2>
          <p className="text-sm text-[#3D566E] leading-relaxed">
            Cinco argumentos maestros respaldados por la memoria de cálculo,
            junto con respuestas directas a las preguntas críticas del jurado,
            mitigación de riesgos marinos y ruta de crecimiento de la granja.
          </p>
        </div>

        <div className="surface-card px-4 py-3 flex items-center gap-2.5">
          <Scale className="w-5 h-5 text-indigo-600 shrink-0" />
          <div className="text-xs">
            <div className="font-semibold text-[#0B2239]">Defensa Integral</div>
            <div className="font-mono-data text-[#3D566E]">
              5 tesis · 6 Q&amp;A · Riesgos + ABRAE + Escala
            </div>
          </div>
        </div>
      </header>

      {/* 5 Master Defense Arguments Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 stagger-cards">
        {JURY_ARGUMENTS.map((arg) => (
          <article
            key={arg.code}
            className="surface-card p-4 sm:p-5 flex flex-col justify-between gap-3 border-t-4 border-t-indigo-600"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-data text-xs font-bold text-indigo-700">
                  ARG {arg.code}
                </span>
                <span className="text-[10px] font-medium text-[#3D566E] truncate">
                  {arg.pillar}
                </span>
              </div>
              <h3 className="font-heading text-sm font-bold text-[#0B2239] leading-snug">
                {arg.thesis}
              </h3>
              <p className="text-xs text-[#3D566E] leading-relaxed">
                {arg.proof}
              </p>
            </div>

            <div className="pt-2.5 border-t border-[#0284C7]/12 text-[11px] font-medium text-indigo-900 bg-indigo-50/70 rounded-lg p-2.5 leading-snug">
              <strong className="text-indigo-700">Conclusión: </strong>
              {arg.impact}
            </div>
          </article>
        ))}
      </section>

      {/* Interactive Support Tabs: Jury Q&A, Marine Risks, Validation ABRAE, Scalability */}
      <section className="space-y-5">
        <div
          role="tablist"
          aria-label="Respaldo argumentativo"
          className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#EFE6D6] border border-[#0284C7]/18 rounded-xl"
        >
          {(
            [
              { id: 'qa', label: 'Preguntas Clave del Jurado (6 Q&A)', icon: HelpCircle },
              { id: 'risks', label: 'Mitigación de Riesgos Costeros (5)', icon: ShieldCheck },
              { id: 'validation', label: 'Validación Técnica y Galería ABRAE', icon: CheckCircle2 },
              { id: 'scalability', label: 'Escalabilidad Modular', icon: TrendingUp },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = supportTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSupportTab(tab.id)}
                className={`tactile-select inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
                  active
                    ? 'tactile-selected bg-[#0B2239] text-white'
                    : 'bg-[#FFFDF9]/80 text-[#3D566E] hover:text-[#0B2239]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="animate-text-swap" key={supportTab}>
          {supportTab === 'qa' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {JURY_QA_ITEMS.map((item, idx) => {
                const isOpen = openQaIndex === idx;
                return (
                  <div
                    key={item.question}
                    className={`surface-card overflow-hidden transition-colors ${
                      isOpen ? 'border-indigo-400/70' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenQaIndex(isOpen ? -1 : idx)}
                      aria-expanded={isOpen}
                      className="w-full text-left px-5 py-4 flex items-start justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-600"
                    >
                      <div className="space-y-1">
                        <div className="font-mono-data text-[10px] font-semibold uppercase tracking-[0.1em] text-indigo-700">
                          Pregunta 0{idx + 1}
                        </div>
                        <div className="text-sm font-semibold text-[#0B2239] leading-snug">
                          {item.question}
                        </div>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-[#3D566E] shrink-0 mt-1 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-indigo-700' : ''
                        }`}
                      />
                    </button>

                    {isOpen && (
                      <div className="px-5 pb-4 pt-1 space-y-2.5 border-t border-[#0284C7]/10 bg-[#FAF8F4]">
                        <p className="text-xs sm:text-sm text-[#3D566E] leading-relaxed">
                          {item.answer}
                        </p>
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-200 font-mono-data text-[11px] font-semibold text-indigo-800">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Dato clave: {item.keyMetric}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {supportTab === 'risks' && (
            <div className="surface-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F5EFE4] text-[11px] font-semibold text-slate-600">
                      <th className="py-3 px-5">Riesgo Costero Mitigado</th>
                      <th className="py-3 px-4">Prueba de Ingeniería y Margen</th>
                      <th className="py-3 px-5">Sostenibilidad a Largo Plazo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {MARINE_RISK_MITIGATIONS.map((risk) => (
                      <tr
                        key={risk.id}
                        className="align-top hover:bg-[#F9FAF8] transition-colors"
                      >
                        <td className="py-3.5 px-5 max-w-[260px]">
                          <div className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            {risk.riskDomain}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 max-w-[420px] space-y-1.5 text-slate-700 leading-relaxed">
                          <p>{risk.engineeringProof}</p>
                          <div className="font-mono-data text-[11px] font-medium text-[#0284C7]">
                            {risk.quantitativeMargin}
                          </div>
                        </td>
                        <td className="py-3.5 px-5 max-w-[300px] text-slate-600 leading-relaxed">
                          {risk.longTermSustainability}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {supportTab === 'validation' && (
            <div className="-mx-4 sm:-mx-6 -my-6">
              <ValidationAbraeView
                validationPoints={validationPoints}
                onChangeStatus={onChangeValidationStatus}
                onUpdateNote={onUpdateValidationNote}
              />
            </div>
          )}

          {supportTab === 'scalability' && (
            <div className="-mx-4 sm:-mx-6 -my-6">
              <ScalabilityView
                selectedScenarioId={selectedScenarioId}
                onSelectScenario={onSelectScenario}
                onPreviewIn3D={onPreviewScenarioIn3D}
              />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

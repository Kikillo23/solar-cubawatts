import { CheckCircle2, Clock, ShieldCheck, Sparkles } from 'lucide-react';
import {
  AI_ARCHITECTURAL_RENDERS,
  PROJECT_METADATA,
} from '../data/cubawattsBaseline';
import { ValidationPoint } from '../types/solar';

interface ValidationAbraeViewProps {
  validationPoints: ValidationPoint[];
  onChangeStatus: (
    id: string,
    status: ValidationPoint['status'],
  ) => void;
  onUpdateNote: (id: string, note: string) => void;
}

const ABRAE_SPEC_MATRIX = [
  {
    item: 'Cimentación sin concreto',
    spec: 'Montaje coplanar sobre techo renovado Galvalume sin excavaciones ni nuevas losas en suelo virgen',
    reason: 'Cumple restricciones ABRAE evitando alterar el suelo costero y conservando la huella existente de Casa UDO.',
  },
  {
    item: 'Renovación de cubierta UDO',
    spec: 'Sustitución del zinc oxidado por láminas Aluzinc / Galvalume calibre 24 con rieles de aluminio anodizado',
    reason: 'Elimina el riesgo de desprendimiento por corrosión y permite alojar los 6 paneles de 700 W STC en arreglo 3S2P (529 W NOCT) con ventilación.',
  },
  {
    item: 'Resistencia a salinidad marina',
    spec: 'Tornillería acero inoxidable AISI 316 + gabinetes herméticos IP65 + cable H1Z2Z2-K',
    reason: 'Protección anticorrosiva ante brisa salina continua de Cubagua e irradiación UV extrema.',
  },
  {
    item: 'Seguridad eléctrica y 3 Circuitos',
    spec: 'Puesta a tierra física Copperweld COVENIN 200 y tablero 3 Circuitos (Cto. 1 Lum/Tomas · Cto. 2 Neveras · Cto. 3 Bomba)',
    reason: 'Equipotencialidad del arreglo en techo, sala técnica Swing Energy y aislamiento total entre cargas críticas.',
  },
];

export function ValidationAbraeView({
  validationPoints,
  onChangeStatus,
  onUpdateNote,
}: ValidationAbraeViewProps) {
  const validatedCount = validationPoints.filter(
    (v) => v.status === 'validado',
  ).length;

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-12 space-y-10">
      {/* Header & Academic Team Credits */}
      <div className="border-b border-[#0284C7]/15 pb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#3D566E]">
            Equipo: {PROJECT_METADATA.team.join(' · ')} · Facilitación:{' '}
            {PROJECT_METADATA.udoAdvisor} · Asesoría Técnica:{' '}
            {PROJECT_METADATA.unimarAdvisors.join(', ')}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B2239] mt-1">
            Validación Técnica y Cumplimiento ABRAE
          </h2>
        </div>
        <div className="font-mono-data tabular-nums text-xs font-semibold text-[#0284C7]">
          {validatedCount} / {validationPoints.length} puntos validados en asesoría
        </div>
      </div>

      {/* 4 Advisory Validation Checkpoints */}
      <section className="space-y-4">
        <h3 className="font-display text-xl font-semibold text-[#0B2239]">
          Puntos Críticos para Revisión en Asesoría Técnica
        </h3>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 stagger-cards">
          {validationPoints.map((vp) => (
            <div
              key={vp.id}
              className="surface-card p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="text-xs text-[#3D566E]">
                    <span className="font-mono-data tabular-nums font-semibold text-[#0284C7]">
                      {vp.indexLabel}.
                    </span>{' '}
                    {vp.advisorFocus}
                  </div>
                  <div className="flex items-center gap-1 bg-[#EFE6D6] p-0.5 rounded-lg shrink-0">
                    {(
                      [
                        { id: 'pendiente', label: 'Pendiente' },
                        { id: 'en_revision', label: 'Revisión' },
                        { id: 'validado', label: 'Validado' },
                      ] as const
                    ).map((st) => {
                      const active = vp.status === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => onChangeStatus(vp.id, st.id)}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
                            active
                              ? st.id === 'validado'
                                ? 'bg-[#0284C7] text-white'
                                : st.id === 'en_revision'
                                  ? 'bg-[#0B2239] text-white'
                                  : 'bg-[#FFFDF9] text-[#0B2239] shadow-xs'
                              : 'text-[#3D566E] hover:text-[#0B2239]'
                          }`}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <h4 className="font-display text-lg font-semibold text-[#0B2239] mt-2.5 flex items-center gap-2">
                  {vp.status === 'validado' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#0284C7] shrink-0" />
                  ) : (
                    <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                  )}
                  {vp.title}
                </h4>

                <p className="text-xs text-[#3D566E] mt-2 leading-relaxed">
                  {vp.engineeringCriterion}
                </p>

                <div className="mt-3 px-3 py-2 bg-[#F5EFE4] border border-[#0284C7]/15 rounded-lg font-mono-data tabular-nums text-xs text-[#0B2239]">
                  {vp.currentMetrics}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#3D566E] mb-1">
                  Observaciones de asesoría (Prof. Luis, Ricardo Mujica, Ulises Linares, Juan Rivas / Prof. Miguelis Gil)
                </label>
                <textarea
                  rows={2}
                  value={vp.reviewerNote}
                  onChange={(e) => onUpdateNote(vp.id, e.target.value)}
                  className="w-full text-xs bg-[#FFFDF9] border border-[#0284C7]/20 rounded-lg px-3 py-2 text-[#0B2239] focus:outline-none focus:border-[#0284C7] focus-visible:ring-2 focus-visible:ring-[#0284C7]/20"
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ABRAE Structural & Environmental Compliance Table */}
      <section className="surface-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[#0284C7]/15 flex flex-wrap items-center justify-between gap-2 bg-[#EFE6D6]/65">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0284C7]" />
            <h3 className="font-display text-lg font-semibold text-[#0B2239]">
              Matriz de Cumplimiento Ambiental ABRAE y Normativa Costera
            </h3>
          </div>
          <span className="text-xs text-[#3D566E]">
            Isla de Cubagua · Maqueta Digital Interactiva vs. Maqueta Física
          </span>
        </div>

        <div className="divide-y divide-[#0284C7]/10">
          {ABRAE_SPEC_MATRIX.map((row) => (
            <div
              key={row.item}
              className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs transition-colors hover:bg-[#EFE6D6]/35"
            >
              <div className="font-semibold text-[#0B2239]">{row.item}</div>
              <div className="font-medium text-[#0284C7]">{row.spec}</div>
              <div className="text-[#3D566E] leading-relaxed">{row.reason}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Photorealistic AI Architectural & Technical Renders */}
      <section className="space-y-4">
        <div className="border-b border-[#0284C7]/15 pb-3">
          <h3 className="font-display text-xl font-semibold text-[#0B2239] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#0284C7]" />
            Renders Fotorealistas IA · Propuesta Renovada en Cubagua
          </h3>
          <p className="text-xs text-[#3D566E] mt-1">
            Visualizaciones arquitectónicas de alta definición que muestran el techo renovado Galvalume con 6 × 700 W STC en 3S2P (529 W NOCT), sala técnica IP65 con 2 baterías (36 h), tablero de 3 circuitos, cuartos interiores y muelle con estación USB.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 stagger-cards">
          {AI_ARCHITECTURAL_RENDERS.map((render) => (
            <figure
              key={render.src + render.title}
              className="group surface-card overflow-hidden flex flex-col"
            >
              <div className="aspect-[16/10] bg-[#EFE6D6] overflow-hidden">
                <img
                  src={render.src}
                  alt={render.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
              </div>
              <figcaption className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-[11px] font-mono-data font-semibold text-[#0284C7]">
                    {render.tag}
                  </div>
                  <div className="font-display text-base font-semibold text-[#0B2239] mt-0.5">
                    {render.title}
                  </div>
                  <p className="text-xs text-[#3D566E] mt-1.5 leading-relaxed">
                    {render.caption}
                  </p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArgumentationDefenseView } from './components/ArgumentationDefenseView';
import { BudgetSustainabilityView } from './components/BudgetSustainabilityView';
import { EnvironmentalImpactView } from './components/EnvironmentalImpactView';
import { ModuleTransitionBar } from './components/ModuleTransitionBar';
import {
  ContextSection,
  PortadaHeroSection,
} from './components/NarrativeSections';
import { ScrollReveal } from './components/ScrollReveal';
import { SocialImpactView } from './components/SocialImpactView';
import { TechnicalPhotovoltaicHub } from './components/TechnicalPhotovoltaicHub';
import { TopNav } from './components/TopNav';
import { Viewport3D } from './components/Viewport3D';
import {
  BASELINE_EQUIPMENT,
  BASELINE_LOADS,
  INITIAL_VALIDATION_POINTS,
  PHASES_META,
  PROJECT_METADATA,
} from './data/cubawattsBaseline';
import {
  AppSection,
  CircuitId,
  LoadItem,
  OperationalPhaseId,
  ScalabilityScenario,
  ScenePresentationMode,
  SwingEquipmentSpec,
  TechnicalTabId,
  ValidationPoint,
} from './types/solar';
import { calculateSystemSizing } from './utils/solarCalculations';

const ORDERED_SECTIONS: Array<{
  id: AppSection;
  label: string;
}> = [
  { id: 'portada', label: 'Portada' },
  { id: 'contexto', label: 'Contexto' },
  { id: 'tecnica', label: 'Ingeniería FV' },
  { id: 'social', label: 'Impacto Social' },
  { id: 'ambiental', label: 'Impacto Ambiental' },
  { id: 'economico', label: 'Económico / ROI' },
  { id: 'argumentaciones', label: 'Sustentación' },
  { id: 'scene', label: 'Maqueta 3D' },
];

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('portada');
  const [activeTechTab, setActiveTechTab] =
    useState<TechnicalTabId>('dimensionamiento');
  const [scrollProgressPct, setScrollProgressPct] = useState<number>(0);
  const [presentationMode, setPresentationMode] =
    useState<ScenePresentationMode>('cubagua');
  // Default 18:00 (tarde-noche iluminada) for glowing pier, USB station & Casa UDO
  const [hourOfDay, setHourOfDay] = useState<number>(18.0);
  const [showEnergyFlow, setShowEnergyFlow] = useState<boolean>(true);
  const [supplyDayMode, setSupplyDayMode] = useState<boolean>(false);
  const [hspCubagua, setHspCubagua] = useState<number>(
    PROJECT_METADATA.hspCubagua,
  );

  const [loads, setLoads] = useState<LoadItem[]>(() =>
    BASELINE_LOADS.map((l) => ({ ...l })),
  );
  const [equipment, setEquipment] = useState<SwingEquipmentSpec>(() => ({
    ...BASELINE_EQUIPMENT,
  }));
  const [validationPoints, setValidationPoints] = useState<ValidationPoint[]>(
    () => INITIAL_VALIDATION_POINTS.map((v) => ({ ...v })),
  );
  const [selectedScenarioId, setSelectedScenarioId] =
    useState<string>('udo-base');
  const [panelCountPreview, setPanelCountPreview] = useState<number>(
    BASELINE_EQUIPMENT.panelCount,
  );

  const sizing = useMemo(
    () =>
      calculateSystemSizing(
        loads,
        equipment,
        hourOfDay,
        hspCubagua,
        supplyDayMode,
      ),
    [loads, equipment, hourOfDay, hspCubagua, supplyDayMode],
  );

  // Scroll-spy & reading progress tracking across vertical chapters (RAF-throttled)
  useEffect(() => {
    let rafId = 0;

    const updateProgressAndSpy = () => {
      rafId = 0;
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      if (scrollable > 0) {
        const nextPct =
          Math.round((window.scrollY / scrollable) * 100 * 2) / 2;
        setScrollProgressPct((prev) => (prev === nextPct ? prev : nextPct));
      }

      const probeY = 120;
      let current: AppSection = 'portada';
      for (const sec of ORDERED_SECTIONS) {
        const el = document.getElementById(sec.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= probeY) {
          current = sec.id;
        }
      }
      setActiveSection((prev) => (prev === current ? prev : current));
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateProgressAndSpy);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    updateProgressAndSpy();
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const scrollToSection = useCallback((section: AppSection) => {
    setActiveSection(section);
    window.dispatchEvent(new CustomEvent('cubawatts:reveal'));
    const el = document.getElementById(section);
    if (el) {
      const headerOffset = section === 'portada' ? 64 : 68;
      const top = Math.max(
        0,
        el.getBoundingClientRect().top + window.scrollY - headerOffset,
      );
      const distance = Math.abs(window.scrollY - top);
      window.scrollTo({
        top,
        behavior: distance > 900 ? 'auto' : 'smooth',
      });
    }
  }, []);

  // Keyboard chapter stepping (Alt + ArrowUp / ArrowDown)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const idx = ORDERED_SECTIONS.findIndex((s) => s.id === activeSection);
      if (idx < 0) return;
      e.preventDefault();
      const nextIdx =
        e.key === 'ArrowDown'
          ? Math.min(ORDERED_SECTIONS.length - 1, idx + 1)
          : Math.max(0, idx - 1);
      scrollToSection(ORDERED_SECTIONS[nextIdx].id);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSection, scrollToSection]);

  const activeCircuits = useMemo<Record<CircuitId, boolean>>(() => {
    const status: Record<CircuitId, boolean> = {
      C1: false,
      C2: false,
      C3: false,
      C4: false,
    };
    for (const item of loads) {
      if (!item.isPhantom && item.enabled) {
        status[item.circuitId] = true;
      }
    }
    return status;
  }, [loads]);

  const activePhases = useMemo<Record<OperationalPhaseId, boolean>>(
    () => ({
      F1: PHASES_META.F1.circuits.some((cid) => activeCircuits[cid]),
      F2: PHASES_META.F2.circuits.some((cid) => activeCircuits[cid]),
      F3: PHASES_META.F3.circuits.some((cid) => activeCircuits[cid]),
    }),
    [activeCircuits],
  );

  const handleToggleCircuit = (cid: CircuitId) => {
    const currentlyActive = activeCircuits[cid];
    setLoads((prev) =>
      prev.map((item) =>
        item.circuitId === cid && !item.isPhantom
          ? { ...item, enabled: !currentlyActive }
          : item,
      ),
    );
  };

  const handleTogglePhase = (pid: OperationalPhaseId) => {
    const targetCircuits = PHASES_META[pid].circuits;
    const currentlyActive = activePhases[pid];
    setLoads((prev) =>
      prev.map((item) =>
        targetCircuits.includes(item.circuitId) && !item.isPhantom
          ? { ...item, enabled: !currentlyActive }
          : item,
      ),
    );
  };

  const handleToggleLoad = (id: string) => {
    setLoads((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, enabled: !item.enabled } : item,
      ),
    );
  };

  const handleUpdateLoad = (
    id: string,
    patch: Partial<
      Pick<
        LoadItem,
        | 'quantity'
        | 'unitPowerW'
        | 'demandFactor'
        | 'voltageAc'
        | 'hoursPerDay'
        | 'surgeFactor'
        | 'name'
      >
    >,
  ) => {
    setLoads((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };

  const handleAddLoad = (item: LoadItem) => {
    setLoads((prev) => [...prev, item]);
  };

  const handleRemoveLoad = (id: string) => {
    setLoads((prev) => prev.filter((item) => item.id !== id));
  };

  const handleReplaceLoads = (nextLoads: LoadItem[]) => {
    setLoads(nextLoads);
  };

  const handleResetBaseline = () => {
    setLoads(BASELINE_LOADS.map((l) => ({ ...l })));
    setEquipment({ ...BASELINE_EQUIPMENT });
    setHspCubagua(PROJECT_METADATA.hspCubagua);
    setSupplyDayMode(false);
    setPanelCountPreview(BASELINE_EQUIPMENT.panelCount);
    setSelectedScenarioId('udo-base');
  };

  const handleSelectPanelId = (panelId: string) => {
    setEquipment((prev) => ({ ...prev, selectedPanelId: panelId }));
  };

  const handleUpdateEquipment = (patch: Partial<SwingEquipmentSpec>) => {
    setEquipment((prev) => {
      const next = { ...prev, ...patch };
      if (typeof patch.panelCount === 'number') {
        setPanelCountPreview(patch.panelCount);
      }
      return next;
    });
  };

  const handleChangeValidationStatus = (
    id: string,
    status: ValidationPoint['status'],
  ) => {
    setValidationPoints((prev) =>
      prev.map((vp) => (vp.id === id ? { ...vp, status } : vp)),
    );
  };

  const handleUpdateValidationNote = (id: string, reviewerNote: string) => {
    setValidationPoints((prev) =>
      prev.map((vp) => (vp.id === id ? { ...vp, reviewerNote } : vp)),
    );
  };

  const handlePreviewScenarioIn3D = (scenario: ScalabilityScenario) => {
    setSelectedScenarioId(scenario.id);
    setPanelCountPreview(scenario.recommendedPanels620W);
    scrollToSection('scene');
  };

  const handleOpenLoadsFromBudget = () => {
    setActiveTechTab('cargas');
    scrollToSection('tecnica');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5EFE4] text-[#0B2239]">
      <TopNav
        activeSection={activeSection}
        onSelectSection={scrollToSection}
        presentationMode={presentationMode}
        onTogglePresentationMode={() =>
          setPresentationMode((m) => (m === 'cubagua' ? 'maquette' : 'cubagua'))
        }
        scrollProgressPct={scrollProgressPct}
      />

      {/* Quick Chapter Rail on Wide Desktop Screens (2xl+) */}
      <aside
        aria-label="Índice rápido de capítulos"
        className="hidden 2xl:flex fixed right-4 top-1/2 -translate-y-1/2 z-30 flex-col gap-0.5 bg-[#FFFDF9]/95 border border-[#0284C7]/20 rounded-xl p-1.5 shadow-sm"
      >
        {ORDERED_SECTIONS.map((sec, idx) => {
          const active = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => scrollToSection(sec.id)}
              className={`text-left px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
                active
                  ? 'bg-[#0284C7] text-white font-semibold shadow-xs'
                  : 'text-[#3D566E] hover:bg-[#EFE6D6]/70 hover:text-[#0B2239]'
              }`}
            >
              <span className="font-mono-data mr-1.5 opacity-75">
                0{idx + 1}
              </span>
              {sec.label}
            </button>
          );
        })}
      </aside>

      <main id="main-content" className="flex-1">
        {/* 01. Portada HD + Introducción */}
        <PortadaHeroSection
          sizing={sizing}
          onNavigateToSection={scrollToSection}
        />

        {/* 02. CAPÍTULO 01 · CONTEXTO Y PROBLEMÁTICA EN CUBAGUA */}
        <section
          id="contexto"
          className="scroll-mt-20 border-t border-[#0284C7]/15 bg-tex-coastal-paper"
        >
          <ScrollReveal>
            <ContextSection />
          </ScrollReveal>
          <ModuleTransitionBar
            prev={{ id: 'portada', label: 'Portada' }}
            next={{ id: 'tecnica', label: 'Ingeniería Fotovoltaica' }}
            stepLabel="Capítulo 01 · Contexto y Problemática"
            onNavigate={scrollToSection}
          />
        </section>

        {/* 03. CAPÍTULO 02 · INGENIERÍA Y TÉCNICA FOTOVOLTAICA */}
        <section
          id="tecnica"
          className="scroll-mt-20 border-t border-[#0284C7]/15 bg-tex-blueprint"
        >
          <ScrollReveal>
            <TechnicalPhotovoltaicHub
              activeTab={activeTechTab}
              onChangeTab={setActiveTechTab}
              loads={loads}
              equipment={equipment}
              sizing={sizing}
              hspCubagua={hspCubagua}
              onChangeHsp={setHspCubagua}
              hourOfDay={hourOfDay}
              onChangeHour={setHourOfDay}
              supplyDayMode={supplyDayMode}
              onToggleSupplyDay={() => setSupplyDayMode((v) => !v)}
              activeCircuits={activeCircuits}
              activePhases={activePhases}
              onToggleCircuit={handleToggleCircuit}
              onTogglePhase={handleTogglePhase}
              onToggleLoad={handleToggleLoad}
              onUpdateLoad={handleUpdateLoad}
              onAddLoad={handleAddLoad}
              onRemoveLoad={handleRemoveLoad}
              onReplaceLoads={handleReplaceLoads}
              onUpdateEquipment={handleUpdateEquipment}
              onSelectPanelId={handleSelectPanelId}
              onResetBaseline={handleResetBaseline}
              onNavigate={scrollToSection}
            />
          </ScrollReveal>
          <ModuleTransitionBar
            prev={{ id: 'contexto', label: 'Contexto' }}
            next={{ id: 'social', label: 'Impacto Social' }}
            stepLabel="Capítulo 02 · Ingeniería Fotovoltaica"
            onNavigate={scrollToSection}
          />
        </section>

        {/* 04. CAPÍTULO 03 · IMPACTO SOCIAL */}
        <section
          id="social"
          className="scroll-mt-20 border-t border-[#0284C7]/15 bg-tex-coastal-paper"
        >
          <ScrollReveal>
            <SocialImpactView
              sizing={sizing}
              onOpenScene={() => scrollToSection('scene')}
            />
          </ScrollReveal>
          <ModuleTransitionBar
            prev={{ id: 'tecnica', label: 'Ingeniería Fotovoltaica' }}
            next={{ id: 'ambiental', label: 'Impacto Ambiental' }}
            stepLabel="Capítulo 03 · Impacto Social"
            onNavigate={scrollToSection}
          />
        </section>

        {/* 05. CAPÍTULO 04 · IMPACTO AMBIENTAL */}
        <section
          id="ambiental"
          className="scroll-mt-20 border-t border-emerald-700/15 bg-tex-sand-warm"
        >
          <ScrollReveal>
            <EnvironmentalImpactView sizing={sizing} />
          </ScrollReveal>
          <ModuleTransitionBar
            prev={{ id: 'social', label: 'Impacto Social' }}
            next={{ id: 'economico', label: 'Impacto Económico y ROI' }}
            stepLabel="Capítulo 04 · Impacto Ambiental"
            onNavigate={scrollToSection}
          />
        </section>

        {/* 06. CAPÍTULO 05 · IMPACTO ECONÓMICO Y ROI */}
        <section
          id="economico"
          className="scroll-mt-20 border-t border-amber-700/15 bg-tex-coastal-paper"
        >
          <ScrollReveal>
            <BudgetSustainabilityView
              equipment={equipment}
              sizing={sizing}
              loads={loads}
              onSelectPanelId={handleSelectPanelId}
              onOpenScene={() => scrollToSection('scene')}
              onOpenLoads={handleOpenLoadsFromBudget}
            />
          </ScrollReveal>
          <ModuleTransitionBar
            prev={{ id: 'ambiental', label: 'Impacto Ambiental' }}
            next={{ id: 'argumentaciones', label: 'Sustentación y Defensa' }}
            stepLabel="Capítulo 05 · Impacto Económico y ROI"
            onNavigate={scrollToSection}
          />
        </section>

        {/* 07. CAPÍTULO 06 · SUSTENTACIÓN Y DEFENSA */}
        <section
          id="argumentaciones"
          className="scroll-mt-20 border-t border-indigo-700/15 bg-tex-blueprint"
        >
          <ScrollReveal>
            <ArgumentationDefenseView
              validationPoints={validationPoints}
              onChangeValidationStatus={handleChangeValidationStatus}
              onUpdateValidationNote={handleUpdateValidationNote}
              selectedScenarioId={selectedScenarioId}
              onSelectScenario={(sc) => setSelectedScenarioId(sc.id)}
              onPreviewScenarioIn3D={handlePreviewScenarioIn3D}
            />
          </ScrollReveal>
          <ModuleTransitionBar
            prev={{ id: 'economico', label: 'Impacto Económico' }}
            next={{ id: 'scene', label: 'Maqueta 3D Interactiva' }}
            stepLabel="Capítulo 06 · Sustentación y Defensa"
            onNavigate={scrollToSection}
          />
        </section>

        {/* 08. CIERRE INTERACTIVO · MAQUETA 3D */}
        <section
          id="scene"
          className="scroll-mt-20 border-t border-[#0284C7]/25 bg-tex-abyssal text-[#FAF7F2] py-5 sm:py-6"
        >
          <ScrollReveal className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#7DD3FC]">
                  Capítulo 07 · Maqueta 3D Interactiva · Isla de Cubagua
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#FAF7F2] leading-tight">
                  Flujo Solar Interactivo, Granja de Algas y Sala Técnica IP65
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollToSection('argumentaciones')}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#38BDF8]/30 text-[#BAE6FD] hover:text-[#FAF7F2] hover:border-[#38BDF8]/60 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                >
                  ← Sustentación
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('portada')}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#EED9B7]/35 text-[#EED9B7] hover:text-[#FAF7F2] hover:border-[#EED9B7]/60 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
                >
                  Portada ↑
                </button>
              </div>
            </div>

            <Viewport3D
              embedded
              sizing={sizing}
              hourOfDay={hourOfDay}
              onChangeHour={setHourOfDay}
              presentationMode={presentationMode}
              onTogglePresentationMode={() =>
                setPresentationMode((m) =>
                  m === 'cubagua' ? 'maquette' : 'cubagua',
                )
              }
              showEnergyFlow={showEnergyFlow}
              onToggleEnergyFlow={() => setShowEnergyFlow((v) => !v)}
              supplyDayMode={supplyDayMode}
              onToggleSupplyDay={() => setSupplyDayMode((v) => !v)}
              activeCircuits={activeCircuits}
              activePhases={activePhases}
              onTogglePhase={handleTogglePhase}
              panelCountPreview={panelCountPreview}
              onOpenBudget={() => scrollToSection('economico')}
            />
          </ScrollReveal>
        </section>
      </main>

      <footer className="border-t border-[#0284C7]/15 bg-[#EFE6D6] px-6 py-6 text-xs text-[#3D566E]">
        <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <span className="font-medium text-[#0B2239]">
            Solar Cubawatts · {PROJECT_METADATA.location} ·{' '}
            {PROJECT_METADATA.abraeStatus}
          </span>
          <span>
            Autores: {PROJECT_METADATA.team.join(', ')} ·{' '}
            {PROJECT_METADATA.udoAdvisor} · Asesoría Técnica:{' '}
            {PROJECT_METADATA.unimarAdvisors.join(', ')}
          </span>
        </div>
      </footer>
    </div>
  );
}

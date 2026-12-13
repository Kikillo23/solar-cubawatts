import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { AppSection, ScenePresentationMode } from '../types/solar';

interface TopNavProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  presentationMode: ScenePresentationMode;
  onTogglePresentationMode: () => void;
  scrollProgressPct?: number;
}

const ALL_CHAPTERS: Array<{
  id: AppSection;
  num: string;
  label: string;
}> = [
  { id: 'portada', num: '01', label: 'Portada' },
  { id: 'contexto', num: '02', label: 'Contexto y Problema' },
  { id: 'tecnica', num: '03', label: 'Ingeniería Fotovoltaica' },
  { id: 'social', num: '04', label: 'Impacto Social' },
  { id: 'ambiental', num: '05', label: 'Impacto Ambiental' },
  { id: 'economico', num: '06', label: 'Impacto Económico / ROI' },
  { id: 'argumentaciones', num: '07', label: 'Sustentación' },
  { id: 'scene', num: '08', label: 'Maqueta 3D' },
];

const PRIMARY_NAV: Array<{
  id: AppSection;
  label: string;
}> = [
  { id: 'contexto', label: 'Contexto' },
  { id: 'tecnica', label: 'Ingeniería FV' },
  { id: 'social', label: 'Social' },
  { id: 'ambiental', label: 'Ambiental' },
  { id: 'economico', label: 'Económico' },
  { id: 'argumentaciones', label: 'Sustentación' },
];

export function TopNav({
  activeSection,
  onSelectSection,
  presentationMode,
  onTogglePresentationMode,
  scrollProgressPct = 0,
}: TopNavProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [indexOpen, setIndexOpen] = useState(false);
  const indexRef = useRef<HTMLDivElement | null>(null);

  const currentIdx = Math.max(
    0,
    ALL_CHAPTERS.findIndex((c) => c.id === activeSection),
  );
  const currentChapter = ALL_CHAPTERS[currentIdx] ?? ALL_CHAPTERS[0];

  useEffect(() => {
    if (!indexOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (indexRef.current && !indexRef.current.contains(e.target as Node)) {
        setIndexOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIndexOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [indexOpen]);

  const handleSelect = (section: AppSection) => {
    onSelectSection(section);
    setMobileMenuOpen(false);
    setIndexOpen(false);
  };

  return (
    <header className="sticky top-0 h-16 bg-[#FFFDF9]/95 backdrop-blur-sm border-b border-[#0284C7]/15 px-4 sm:px-6 flex items-center justify-between gap-4 lg:gap-6 shrink-0 z-40">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:px-3.5 focus:py-2 focus:rounded-lg focus:bg-[#0284C7] focus:text-white focus:text-xs focus:font-semibold"
      >
        Saltar al contenido principal
      </a>

      {/* Zone 1: Editorial Wordmark */}
      <button
        type="button"
        onClick={() => handleSelect('portada')}
        className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#0B2239] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] rounded"
      >
        Solar Cubawatts
      </button>

      {/* Zone 2: Clean Sequential Navigation + Compact Chapter Index Popover */}
      <nav
        aria-label="Navegación principal"
        className="hidden lg:flex items-center gap-5 xl:gap-6 min-w-0"
      >
        {PRIMARY_NAV.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`relative py-2 text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] rounded ${
                isActive
                  ? 'text-[#0284C7] font-semibold'
                  : 'text-[#3D566E] hover:text-[#0B2239]'
              }`}
            >
              {item.label}
              {isActive && (
                <span className="absolute left-0 right-0 -bottom-[13px] h-0.5 bg-[#0284C7]" />
              )}
            </button>
          );
        })}

        <div ref={indexRef} className="relative pl-3 border-l border-[#0284C7]/20">
          <button
            type="button"
            onClick={() => setIndexOpen((v) => !v)}
            aria-expanded={indexOpen}
            aria-haspopup="menu"
            className="inline-flex items-center gap-1.5 py-1.5 px-2.5 rounded-lg text-xs font-medium text-[#0B2239] hover:bg-[#EFE6D6]/65 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
          >
            <span className="font-mono-data text-[#0284C7] font-semibold">
              {currentChapter.num}/08
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#3D566E] transition-transform duration-150 ${
                indexOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {indexOpen && (
            <div
              role="menu"
              aria-label="Índice completo de capítulos"
              className="absolute right-0 mt-2.5 w-64 bg-[#FFFDF9] border border-[#0284C7]/20 rounded-xl shadow-xl p-1.5 z-50"
            >
              <div className="px-3 py-1.5 text-[11px] font-medium text-[#3D566E] border-b border-[#0284C7]/12 mb-1 flex items-center justify-between">
                <span>Capítulos del proyecto</span>
                <span className="font-mono-data text-[10px]">Alt + ↑/↓</span>
              </div>
              {ALL_CHAPTERS.map((chap) => {
                const active = chap.id === activeSection;
                return (
                  <button
                    key={chap.id}
                    type="button"
                    role="menuitem"
                    onClick={() => handleSelect(chap.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-[#0284C7]/10 text-[#0284C7] font-semibold'
                        : 'text-[#3D566E] hover:bg-[#EFE6D6]/60 hover:text-[#0B2239]'
                    }`}
                  >
                    <span className="truncate">
                      <span className="font-mono-data mr-2 opacity-70">
                        {chap.num}.
                      </span>
                      {chap.label}
                    </span>
                    {active && (
                      <span className="font-mono-data text-[10px] shrink-0">
                        Actual
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </nav>

      {/* Zone 3: Single Primary Action + Mobile Drawer Trigger */}
      <div className="flex items-center gap-2 shrink-0">
        {activeSection === 'scene' ? (
          <button
            type="button"
            onClick={onTogglePresentationMode}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B2239] text-white hover:bg-[#133454] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
          >
            {presentationMode === 'maquette'
              ? 'Entorno Cubagua'
              : 'Modo Maqueta'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleSelect('scene')}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0284C7] text-white hover:bg-[#0369A1] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
          >
            Abrir Maqueta 3D
          </button>
        )}

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
          className="lg:hidden p-2 rounded-lg border border-[#0284C7]/20 text-[#0B2239] hover:bg-[#EFE6D6]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
        >
          {mobileMenuOpen ? (
            <X className="w-5 h-5" aria-hidden="true" />
          ) : (
            <Menu className="w-5 h-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Scroll Reading Progress Bar */}
      <div
        aria-hidden="true"
        className="absolute left-0 right-0 bottom-0 h-[2.5px] bg-transparent pointer-events-none"
      >
        <div
          className="h-full bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] transition-[width] duration-150 ease-out"
          style={{ width: `${Math.min(100, Math.max(0, scrollProgressPct))}%` }}
        />
      </div>

      {/* Responsive Chapter Drawer for Tablet / Mobile */}
      {mobileMenuOpen && (
        <nav
          aria-label="Navegación móvil por capítulos"
          className="lg:hidden absolute top-16 left-0 right-0 bg-[#FFFDF9] border-b border-[#0284C7]/20 shadow-lg px-4 py-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5 z-50 max-h-[calc(100vh-72px)] overflow-y-auto overscroll-contain"
        >
          {ALL_CHAPTERS.map((chap) => {
            const isActive = activeSection === chap.id;
            return (
              <button
                key={chap.id}
                type="button"
                onClick={() => handleSelect(chap.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center justify-between ${
                  isActive
                    ? 'bg-[#0284C7]/10 text-[#0284C7] font-semibold'
                    : 'text-[#3D566E] hover:bg-[#EFE6D6]/50'
                }`}
              >
                <span className="truncate">
                  <span className="font-mono-data text-xs text-[#0284C7]/70 mr-2">
                    {chap.num}.
                  </span>
                  {chap.label}
                </span>
                {isActive && (
                  <span className="font-mono-data text-[11px] text-[#0284C7] shrink-0">
                    Actual
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}

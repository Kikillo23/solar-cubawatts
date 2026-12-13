import { ArrowLeft, ArrowRight } from 'lucide-react';
import { AppSection } from '../types/solar';

interface ModuleTransitionBarProps {
  prev?: { id: AppSection; label: string };
  next?: { id: AppSection; label: string };
  stepLabel?: string;
  onNavigate: (section: AppSection) => void;
  tone?: 'light' | 'dark';
}

export function ModuleTransitionBar({
  prev,
  next,
  stepLabel,
  onNavigate,
  tone = 'light',
}: ModuleTransitionBarProps) {
  const isDark = tone === 'dark';

  return (
    <div
      className={`border-t ${
        isDark
          ? 'border-[#38BDF8]/15 bg-[#071A2C]'
          : 'border-[#0284C7]/15 bg-[#EFE6D6]/75'
      }`}
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        {prev ? (
          <button
            type="button"
            onClick={() => onNavigate(prev.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border transition-all duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
              isDark
                ? 'border-[#38BDF8]/25 text-[#BAE6FD] hover:text-[#FAF7F2] hover:border-[#38BDF8]/50'
                : 'border-[#0284C7]/25 bg-[#FFFDF9] text-[#0B2239] hover:border-[#0284C7] hover:-translate-x-0.5'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#0284C7]" />
            <span>Anterior: {prev.label}</span>
          </button>
        ) : (
          <span />
        )}

        {stepLabel && (
          <span
            className={`hidden sm:inline font-mono-data text-[11px] font-medium ${
              isDark ? 'text-[#7DD3FC]' : 'text-[#3D566E]'
            }`}
          >
            {stepLabel}
          </span>
        )}

        {next && (
          <button
            type="button"
            onClick={() => onNavigate(next.id)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-all duration-200 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] ${
              isDark
                ? 'bg-[#EED9B7] text-[#071A2C] hover:bg-[#F5E7CE]'
                : 'bg-[#0284C7] text-white hover:bg-[#0369A1] hover:translate-x-0.5 shadow-xs'
            }`}
          >
            <span>Siguiente: {next.label}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

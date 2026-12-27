import React from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';

export function ScrollProgressIndicator({
  barRef,
  cueRef,
  pctRef,
  onJumpToStudio,
}: {
  barRef: React.RefObject<HTMLDivElement | null>;
  cueRef: React.RefObject<HTMLDivElement | null>;
  pctRef: React.RefObject<HTMLSpanElement | null>;
  onJumpToStudio: () => void;
}) {
  return (
    <>
      {/* Subtle minimal bottom scroll cue */}
      <div className="pointer-events-none absolute inset-x-0 bottom-16 sm:bottom-14 z-30 flex justify-center">
        <div
          ref={cueRef}
          className="flex flex-col items-center gap-1.5 will-change-transform"
          style={{ opacity: 1 }}
        >
          <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#67E8F9]/90">
            SCROLL TO EXPLORE
          </span>
          <ChevronDown className="w-4 h-4 text-[#67E8F9]/85" />
        </div>
      </div>

      {/* Slim bottom progress rail (static, no pulsating dots) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-4 sm:bottom-6 z-30 flex justify-center px-4">
        <div className="w-full max-w-[360px] flex items-center gap-3">
          <span className="font-[JetBrains_Mono] text-[10px] font-semibold tracking-wider text-slate-400 shrink-0">
            3D STORY
          </span>
          <div className="flex-1 h-[2px] rounded-full bg-white/15 overflow-hidden">
            <div
              ref={barRef}
              className="h-full origin-left rounded-full"
              style={{
                transform: 'scaleX(0)',
                background: 'linear-gradient(90deg, #3B82F6 0%, #67E8F9 60%, #8B5CF6 100%)',
              }}
            />
          </div>
          <span
            ref={pctRef}
            className="font-[JetBrains_Mono] text-[10px] font-bold tabular-nums text-[#67E8F9] w-8 text-right shrink-0"
          >
            0%
          </span>
          <button
            type="button"
            onClick={onJumpToStudio}
            className="pointer-events-auto sm:hidden inline-flex items-center gap-1 rounded-md border border-white/20 bg-[#0A1D33]/90 px-2.5 py-1 text-[10px] font-semibold text-[#F8FAFC] hover:bg-[#12A878] hover:border-[#12A878] transition-colors whitespace-nowrap shrink-0"
          >
            Skip
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </>
  );
}

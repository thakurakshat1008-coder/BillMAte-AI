import React from 'react';
import { SCROLL_STAGE_COPY, type StageCopyItem } from '../../utils/bubbleChoreography';

export function ScrollTextOverlay({
  itemRefs,
}: {
  itemRefs: React.MutableRefObject<Array<HTMLDivElement | null>>;
}) {
  const positionClass = (pos: StageCopyItem['position']) => {
    if (pos === 'top') {
      return 'inset-x-0 top-6 sm:top-8 flex justify-center';
    }
    if (pos === 'bottom') {
      return 'inset-x-0 bottom-[13%] flex justify-center';
    }
    return 'inset-0 flex items-center justify-center';
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-30">
      {SCROLL_STAGE_COPY.map((stage, idx) => (
        <div
          key={stage.id}
          className={`absolute px-4 ${positionClass(stage.position)}`}
        >
          <div
            ref={(el) => {
              itemRefs.current[idx] = el;
            }}
            className="w-full max-w-3xl text-center will-change-[transform,opacity]"
            style={{
              opacity: idx === 0 ? 1 : 0,
              transform: idx === 0 ? 'translate3d(0, 0px, 0)' : 'translate3d(0, 18px, 0)',
            }}
          >
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.18em] text-[#67E8F9] mb-2">
              {stage.eyebrow}
            </p>
            <h2
              className={`font-extrabold tracking-[-0.03em] leading-[1.06] text-[#F8FAFC] ${
                stage.position === 'center'
                  ? 'text-[clamp(2rem,4.6vw,4.05rem)]'
                  : 'text-[clamp(1.45rem,2.8vw,2.45rem)]'
              }`}
              style={{ textShadow: '0 8px 34px rgba(3, 10, 22, 0.8)' }}
            >
              {stage.headline}
            </h2>
            <p className="mt-2 text-xs sm:text-sm md:text-base text-slate-300 max-w-xl mx-auto leading-relaxed">
              {stage.subline}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

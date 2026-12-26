import React, { useState } from 'react';
import { Download, Share, PlusSquare, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'card' | 'compact';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'sidebar' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      {variant === 'sidebar' && (
        <button
          type="button"
          onClick={handleClick}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#D4A017] text-[#00232C] text-xs font-semibold hover:bg-[#E5B82E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isInstallable ? 'Install App' : isIOS ? 'Add to iPhone' : 'Install on Phone'}</span>
        </button>
      )}

      {variant === 'compact' && (
        <button
          type="button"
          onClick={handleClick}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4A017]/50 bg-[#FDF9EC] text-[#6E4D08] text-xs font-semibold hover:bg-[#FBF2D4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>{isInstallable ? 'Install App' : 'Phone App'}</span>
        </button>
      )}

      {variant === 'card' && (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#003340] text-white text-sm font-semibold hover:bg-[#004354] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#E5B82E]" />
          <span>{isInstallable ? 'Install on This Device' : 'View Install Steps'}</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Install app on iPhone or Android"
        >
          <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 overflow-hidden shadow-xl">
            <div className="bg-[#003340] px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-white">
                <Smartphone className="w-5 h-5 text-[#E5B82E]" />
                <h3 className="font-display font-semibold text-base">Install on iPhone & Android</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="gold-meander-pattern" />
            <div className="p-5 space-y-5 text-sm text-[#0B242C]">
              <div>
                <p className="font-semibold text-[#003340] mb-1.5">iPhone / iPad (Safari)</p>
                <ol className="space-y-1.5 text-slate-600 text-[13px] leading-relaxed">
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-[#8F640A] font-semibold">1.</span>
                    <span>Open this link in <strong>Safari</strong> browser.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-[#8F640A] font-semibold">2.</span>
                    <span className="inline-flex items-center gap-1 flex-wrap">
                      Tap the <strong>Share</strong> icon <Share className="w-3.5 h-3.5 inline text-[#00586E]" /> at the bottom.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-[#8F640A] font-semibold">3.</span>
                    <span className="inline-flex items-center gap-1 flex-wrap">
                      Tap <strong>Add to Home Screen</strong> <PlusSquare className="w-3.5 h-3.5 inline text-[#00586E]" /> then <strong>Add</strong>.
                    </span>
                  </li>
                </ol>
              </div>

              <div className="pt-4 border-t border-slate-200">
                <p className="font-semibold text-[#003340] mb-1.5">Android (Chrome)</p>
                <ol className="space-y-1.5 text-slate-600 text-[13px] leading-relaxed">
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-[#8F640A] font-semibold">1.</span>
                    <span>Open this app in <strong>Google Chrome</strong>.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-[#8F640A] font-semibold">2.</span>
                    <span>Tap the <strong>⋮ menu</strong> at top-right and choose <strong>Add to Home screen</strong> or <strong>Install app</strong>.</span>
                  </li>
                </ol>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                Once added, it opens full-screen like a mobile app and saves your bills locally on your phone even when offline.
              </p>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2.5 rounded-lg bg-[#003340] text-white text-sm font-semibold hover:bg-[#004354] transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

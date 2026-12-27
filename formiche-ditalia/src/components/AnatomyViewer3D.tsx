/**
 * AnatomyViewer3D — visualizzatore 3D dell'anatomia della formica (formicheditalia.it).
 *
 * Solo canvas + selettore di modello + avviso: l'elenco dei termini lo gestisce la pagina,
 * che passa `activeTerm` e ascolta `onTermChange` (click sul modello, cambio modello, ecc.).
 *
 * I modelli non sono file: li genera il codice in src/lib/formiche-3d/. Quella parte, con
 * three.js, si scarica solo quando il riquadro sta per entrare nello schermo.
 */
import { useEffect, useRef, useState } from 'react';
import { TERM_BY_ID } from '../data/anatomy-terms';
import type { AnatomyEngine, ModelKey, Notice } from '../lib/formiche-3d/motore';

const MODELS: { key: ModelKey; clade: string }[] = [
  { key: 'formicinae', clade: 'Formicinae' },
  { key: 'myrmicinae', clade: 'Myrmicinae' },
];

export type ViewerLang = 'it' | 'en';

const UI = {
  it: {
    model: 'Modello', reset: 'Ripristina vista', loading: 'Costruisco il modello…',
    noWebgl: 'Modello 3D non disponibile su questo dispositivo.', close: 'Chiudi',
    canvas: 'Modello 3D: trascina o usa le frecce per ruotare, tocca una parte per sapere come si chiama',
    switched: (from: string, to: string) => `Struttura assente o non evidenziata in ${from}: mostrata su ${to}`,
    missing: 'Struttura non ancora disponibile nel modello 3D',
  },
  en: {
    model: 'Model', reset: 'Reset view', loading: 'Building the model…',
    noWebgl: '3D model not available on this device.', close: 'Close',
    canvas: '3D model: drag or use the arrow keys to rotate, tap a part to see its name',
    switched: (from: string, to: string) => `Structure absent or not highlighted in ${from}: shown on ${to}`,
    missing: 'Structure not yet available in the 3D model',
  },
};

export interface AnatomyViewer3DProps {
  /** id del termine evidenziato (null = nessuno) */
  activeTerm: string | null;
  /** chiamato quando la selezione cambia dal viewer (click sul modello, cambio modello, struttura assente) */
  onTermChange?: (id: string | null) => void;
  /** lingua dell'interfaccia (default 'it') */
  lang?: ViewerLang;
  className?: string;
}

export default function AnatomyViewer3D({ activeTerm, onTermChange, lang = 'it', className }: AnatomyViewer3DProps) {
  const ui = UI[lang] ?? UI.it;
  const stageRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<AnatomyEngine | null>(null);
  const activeRef = useRef(activeTerm);
  const cbRef = useRef(onTermChange);
  const labelRef = useRef(ui.canvas);
  activeRef.current = activeTerm;
  cbRef.current = onTermChange;
  labelRef.current = ui.canvas;

  const [modelKey, setModelKey] = useState<ModelKey | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [notice, setNotice] = useState<Notice | null>(null);
  const [hover, setHover] = useState<{ id: string; x: number; y: number } | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let engine: AnatomyEngine | null = null;
    let cancelled = false;
    const start = async () => {
      try {
        const { AnatomyEngine } = await import('../lib/formiche-3d/motore');
        if (cancelled) return;
        engine = new AnatomyEngine(stage, {
          onModelChange: setModelKey,
          onNotice: setNotice,
          onHover: setHover,
          onBusy: (busy) => setStatus(busy ? 'loading' : 'ready'),
          onTermChange: (id) => { if (id !== activeRef.current) cbRef.current?.(id); },
        }, labelRef.current);
        const first = activeRef.current;
        await engine.init(first);
        if (cancelled) return;
        engineRef.current = engine;
        // scelta fatta mentre il modello si costruiva
        if (activeRef.current !== first) void engine.selectTerm(activeRef.current);
      } catch (e) {
        if (cancelled) return;
        console.error('Modello 3D non disponibile', e);
        setStatus('error');
      }
    };
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      void start();
    }, { rootMargin: '300px' });
    io.observe(stage);
    return () => {
      cancelled = true;
      io.disconnect();
      engineRef.current = null;
      engine?.dispose();
    };
  }, []);

  // activeTerm (controllato dal genitore) -> viewer
  useEffect(() => {
    const engine = engineRef.current;
    if (engine && engine.term !== activeTerm) void engine.selectTerm(activeTerm);
  }, [activeTerm]);

  useEffect(() => { engineRef.current?.setLabel(ui.canvas); }, [ui]);

  // l'avviso scompare da solo
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 8000);
    return () => clearTimeout(t);
  }, [notice]);

  const term = activeTerm ? TERM_BY_ID[activeTerm] : undefined;
  const name = (id: string) => { const t = TERM_BY_ID[id]; return t ? (lang === 'en' ? t.label_en : t.label_it) : id; };
  const clade = (k: ModelKey) => MODELS.find((d) => d.key === k)!.clade;
  const noticeText = !notice ? null
    : notice.kind === 'switched' ? ui.switched(clade(notice.from), clade(notice.to)) : ui.missing;

  return (
    <div className={className}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label={ui.model} className="inline-flex overflow-hidden rounded-full border border-[#2f6b3a] bg-white">
          {MODELS.map((d) => (
            <button
              key={d.key}
              type="button"
              disabled={!modelKey}
              aria-pressed={modelKey === d.key}
              onClick={() => void engineRef.current?.setModel(d.key)}
              className={`px-3.5 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40 ${
                modelKey === d.key ? 'bg-[#2f6b3a] text-white' : 'text-[#2f6b3a]'
              }`}
            >
              {d.clade}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => engineRef.current?.resetView()}
          className="rounded-full border border-stone-300 bg-white px-3.5 py-2 text-sm hover:border-[#2f6b3a] hover:text-[#2f6b3a]"
        >
          {ui.reset}
        </button>
      </div>

      <div
        className="relative h-[60vh] min-h-[320px] overflow-hidden rounded-2xl border border-stone-300 lg:h-[72vh] lg:max-h-[720px]"
        style={{ background: 'radial-gradient(ellipse at 50% 46%, #d1dad7 0%, #b4bcb9 60%, #7e8482 100%)' }}
      >
        <div ref={stageRef} className="absolute inset-0" />
        {status === 'loading' && (
          <div role="status" className="pointer-events-none absolute inset-0 grid place-items-center text-stone-900">{ui.loading}</div>
        )}
        {status === 'error' && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center text-stone-900">{ui.noWebgl}</div>
        )}
        {term && (
          <div className="pointer-events-none absolute left-3 top-3 flex flex-col rounded-lg border border-stone-300 border-l-4 border-l-[#2f6b3a] bg-white/90 px-3 py-1.5 leading-tight backdrop-blur">
            <strong className="text-base text-[#1f4a28]">{lang === 'en' ? term.label_en : term.label_it}</strong>
            <span className="text-xs italic text-stone-500">{lang === 'en' ? term.label_it : term.label_en}</span>
          </div>
        )}
        {hover && (
          <div
            className="pointer-events-none absolute whitespace-nowrap rounded-md bg-stone-900/90 px-2 py-1 text-xs text-white"
            style={{ left: hover.x + 12, top: hover.y + 12 }}
          >
            {name(hover.id)}
          </div>
        )}
        {noticeText && (
          <div role="status" className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <span>{noticeText}</span>
            <button type="button" aria-label={ui.close} className="text-xl leading-none" onClick={() => setNotice(null)}>×</button>
          </div>
        )}
      </div>
    </div>
  );
}

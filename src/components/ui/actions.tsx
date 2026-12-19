import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Botão de ação destrutiva: é preciso segurar (mouse, dedo, Enter ou Espaço) até a barra encher.
 * Soltou antes, volta tudo. Leitores de tela (clique sem segurar) confirmam com um segundo clique.
 */
export function HoldButton({ onConfirm, children, className = "btn text-red-600", holdMs = 900, label, hint = "Segure para excluir" }: {
  onConfirm: () => void;
  children: ReactNode;
  className?: string;
  holdMs?: number;
  /** Nome acessível (botões só com ícone). */
  label?: string;
  hint?: string;
}) {
  const [p, setP] = useState(0);
  const [aviso, setAviso] = useState(false);
  const [armado, setArmado] = useState(false);
  const raf = useRef(0);
  const inicio = useRef(0);
  const segurando = useRef(false);
  const avisoTimer = useRef(0);

  useEffect(() => () => { cancelAnimationFrame(raf.current); clearTimeout(avisoTimer.current); }, []);

  const mostrarAviso = () => {
    setAviso(true);
    clearTimeout(avisoTimer.current);
    avisoTimer.current = window.setTimeout(() => setAviso(false), 2200);
  };
  const tick = () => {
    const v = Math.min(1, (performance.now() - inicio.current) / holdMs);
    setP(v);
    if (v >= 1) {
      segurando.current = false;
      setP(0);
      onConfirm();
      return;
    }
    raf.current = requestAnimationFrame(tick);
  };
  const comecar = () => {
    if (segurando.current) return;
    segurando.current = true;
    inicio.current = performance.now();
    raf.current = requestAnimationFrame(tick);
  };
  const soltar = () => {
    if (!segurando.current) return;
    segurando.current = false;
    cancelAnimationFrame(raf.current);
    setP(0);
    mostrarAviso();
  };

  return (
    <button
      type="button"
      className={`relative select-none overflow-hidden [-webkit-touch-callout:none] ${armado ? "border-red-600 bg-red-600 text-white" : ""} ${className}`}
      aria-label={label ? `${label}. ${hint}` : undefined}
      title={hint}
      onPointerDown={(e) => { if (e.button === 0) comecar(); }}
      onPointerUp={soltar}
      onPointerLeave={soltar}
      onPointerCancel={soltar}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") ) { e.preventDefault(); if (!e.repeat) comecar(); } }}
      onKeyUp={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); soltar(); } }}
      onClick={(e) => {
        // Clique sem ponteiro nem teclado (leitor de tela): confirma no segundo clique.
        if (e.detail !== 0) return;
        if (armado) { setArmado(false); onConfirm(); } else setArmado(true);
      }}
    >
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 bg-red-600/25" style={{ width: `${p * 100}%` }} />
      <span className="relative inline-flex items-center gap-1.5">{armado ? "Confirmar exclusão" : aviso && !label ? hint : children}</span>
      <span className="sr-only" aria-live="polite">{aviso ? hint : ""}</span>
    </button>
  );
}

/** Progresso de uma ação: real (0 a 1) quando se sabe, ou estimado pelo tempo esperado. */
export function useProgress(busy: boolean, expectedMs: number, real?: number) {
  const [p, setP] = useState(0);
  const [fim, setFim] = useState(false);
  const foi = useRef(false);
  useEffect(() => {
    if (busy) {
      foi.current = true;
      setFim(false);
      if (real !== undefined) { setP(Math.max(0.04, real)); return; }
      const t0 = performance.now();
      let id = 0;
      // Sobe rápido no começo e desacelera; nunca chega a 100% antes de terminar de verdade.
      const step = () => { setP(0.92 * (1 - Math.exp((-2.2 * (performance.now() - t0)) / expectedMs))); id = requestAnimationFrame(step); };
      id = requestAnimationFrame(step);
      return () => cancelAnimationFrame(id);
    }
    if (foi.current) {
      foi.current = false;
      setP(1);
      setFim(true);
      const t = window.setTimeout(() => { setP(0); setFim(false); }, 450);
      return () => clearTimeout(t);
    }
  }, [busy, expectedMs, real]);
  return { p, ativo: busy || fim };
}

/** Botão que vira barra de progresso enquanto a ação roda, e depois volta a ser botão. */
export function ProgressButton({ busy, onClick, children, busyLabel, className = "btn-primary", disabled, expectedMs = 4000, progress }: {
  busy: boolean;
  onClick: () => void;
  children: ReactNode;
  busyLabel: ReactNode;
  className?: string;
  disabled?: boolean;
  expectedMs?: number;
  progress?: number;
}) {
  const { p, ativo } = useProgress(busy, expectedMs, progress);
  const claro = className.includes("btn-primary");
  return (
    <button type="button" className={`relative overflow-hidden ${className} ${busy ? "disabled:opacity-100" : ""}`} onClick={onClick} disabled={disabled || busy} aria-busy={busy}>
      {ativo && <span aria-hidden className={`pointer-events-none absolute inset-y-0 left-0 ${claro ? "bg-white/25" : "bg-primary/15"}`} style={{ width: `${p * 100}%` }} />}
      <span className="relative inline-flex items-center gap-1.5">{busy ? busyLabel : children}</span>
    </button>
  );
}

/** Barra fina de progresso estimado (para áreas que não são botão, como o envio do CNIS). */
export function ProgressBar({ busy, expectedMs }: { busy: boolean; expectedMs: number }) {
  const { p, ativo } = useProgress(busy, expectedMs);
  if (!ativo) return null;
  return (
    <span className="block h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-gray-200 dark:bg-white/10" role="progressbar" aria-label="Andamento" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)}>
      <span className="block h-full rounded-full bg-primary" style={{ width: `${p * 100}%` }} />
    </span>
  );
}

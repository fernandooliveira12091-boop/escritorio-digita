import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

// Telas "de partida": nelas não há para onde voltar.
const RAIZ = ["/home", "/aplicacoes"];
// Telas que já têm o próprio link de voltar no topo.
const TEM_VOLTAR_PROPRIO = [/^\/processos\/[^/]+/, /^\/atendimento\/agentes/];

/** Volta pelo histórico; se a pessoa abriu o link direto (sem histórico), sobe um nível ou vai para a Central. */
export function useVoltar() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return useCallback(() => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) return navigate(-1);
    const partes = pathname.split("/").filter(Boolean);
    navigate(partes.length > 1 ? `/${partes[0]}` : "/aplicacoes");
  }, [navigate, pathname]);
}

export function BackButton() {
  const { pathname } = useLocation();
  const voltar = useVoltar();
  if (RAIZ.includes(pathname) || TEM_VOLTAR_PROPRIO.some((r) => r.test(pathname))) return null;
  return (
    <button type="button" onClick={voltar} className="muted -mb-2 -ml-2 inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm transition hover:bg-card hover:text-ink dark:hover:bg-white/5">
      <ArrowLeft size={16} aria-hidden /> Voltar
    </button>
  );
}

/** Algo que já usa o arrastar para o lado (tabela larga, quadro, campo de texto, janela aberta). */
function ocupado(el: Element | null): boolean {
  for (let e = el; e && e !== document.body; e = e.parentElement) {
    if (e.matches("input, textarea, select, [contenteditable=true], [role=dialog], [role=slider], [data-no-swipe]")) return true;
    const ox = getComputedStyle(e).overflowX;
    if ((ox === "auto" || ox === "scroll") && e.scrollWidth > e.clientWidth + 2) return true;
  }
  return !!document.querySelector("[role=dialog]");
}

const LIMITE = 90; // px para a direita para valer como "voltar"

/** No celular e no tablet: arrastar o dedo para a direita no meio da tela volta para a tela anterior. */
export function SwipeBack() {
  const { pathname } = useLocation();
  const voltar = useVoltar();
  const [dx, setDx] = useState(0);
  const ini = useRef<{ x: number; y: number; t: number; ok: boolean; horiz: boolean | null } | null>(null);
  const ativo = !RAIZ.includes(pathname);

  useEffect(() => {
    if (!ativo || !window.matchMedia("(pointer: coarse)").matches) return;
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1) { ini.current = null; return; }
      const t = e.touches[0];
      ini.current = { x: t.clientX, y: t.clientY, t: Date.now(), ok: !ocupado(e.target as Element), horiz: null };
    };
    const move = (e: TouchEvent) => {
      const s = ini.current; if (!s?.ok) return;
      const t = e.touches[0]; const mx = t.clientX - s.x; const my = t.clientY - s.y;
      if (s.horiz === null && (Math.abs(mx) > 12 || Math.abs(my) > 12)) s.horiz = mx > 0 && Math.abs(mx) > Math.abs(my) * 1.8;
      if (s.horiz) setDx(Math.max(0, mx)); else if (s.horiz === false) { s.ok = false; setDx(0); }
    };
    const end = (e: TouchEvent) => {
      const s = ini.current; ini.current = null;
      if (s?.ok && s.horiz) {
        const t = e.changedTouches[0]; const mx = t.clientX - s.x; const my = Math.abs(t.clientY - s.y);
        if (mx >= LIMITE && my < 60 && Date.now() - s.t < 900) voltar();
      }
      setDx(0);
    };
    const cancel = () => { ini.current = null; setDx(0); };
    document.addEventListener("touchstart", start, { passive: true });
    document.addEventListener("touchmove", move, { passive: true });
    document.addEventListener("touchend", end);
    document.addEventListener("touchcancel", cancel);
    return () => {
      document.removeEventListener("touchstart", start);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", end);
      document.removeEventListener("touchcancel", cancel);
    };
  }, [ativo, voltar]);

  if (dx < 8) return null;
  const pronto = dx >= LIMITE;
  return (
    <div aria-hidden className="pointer-events-none fixed left-0 top-1/2 z-[65] -translate-y-1/2" style={{ transform: `translate(${Math.min(dx, LIMITE + 20) * 0.55 - 44}px, -50%)` }}>
      <span className={`flex h-11 w-11 items-center justify-center rounded-full shadow-soft transition-colors ${pronto ? "bg-primary text-primary-on" : "bg-surface text-ink-muted dark:bg-raised"}`}>
        <ArrowLeft size={20} />
      </span>
    </div>
  );
}

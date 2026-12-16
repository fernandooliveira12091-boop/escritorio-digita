import {
  BarChart3, Bot, Megaphone, MessageCircle, Briefcase, Calendar, CheckSquare, FileSearch, FileSignature, Handshake, Home, LifeBuoy, PanelLeftClose, Pin, Scale, Settings, Users, Wallet, Bell, X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePermissions } from "../../lib/permissions";
import { NavLink } from "react-router-dom";
import { BrandLogo } from "../ui/Brand";
import { useUi } from "../../store/ui";

const MAIN = [
  { to: "/home", label: "Meu Painel", icon: Home },
  { to: "/agenda", label: "Agenda", icon: Calendar },
  { to: "/atividades", label: "Atividades", icon: CheckSquare },
  { to: "/crm", label: "CRM", icon: Briefcase },
  { to: "/contratos", label: "Contratos", icon: FileSignature },
  { to: "/atendimento", label: "Atendimento", icon: MessageCircle },
  { to: "/campanhas", label: "Campanhas", icon: Megaphone },
  { to: "/contatos", label: "Contatos", icon: Users },
  { to: "/processos", label: "Processos", icon: Scale },
  { to: "/cnis", label: "Análise CNIS", icon: FileSearch },
  { to: "/intimacoes", label: "Intimações", icon: Bell },
  { to: "/parceiros", label: "Parceiros", icon: Handshake },
  { to: "/modelos", label: "Modelos e IA", icon: Bot },
  { to: "/financeiro", label: "Financeiro", icon: Wallet },
  { to: "/relatorios", label: "Relatórios", icon: BarChart3 },
];
const SECONDARY = [
  { to: "/configuracoes", label: "Configurações", icon: Settings },
  { to: "/suporte", label: "Suporte", icon: LifeBuoy },
];

function Logo({ collapsed }: { collapsed: boolean }) {
  return <BrandLogo variant={collapsed ? "mono" : "full"} className={collapsed ? "" : "w-full max-w-[170px]"} />;
}

function Nav({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const item = (it: (typeof MAIN)[number]) => (
    <NavLink
      key={it.to}
      to={it.to}
      onClick={onNavigate}
      title={collapsed ? it.label : undefined}
      className={({ isActive }) =>
        `relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
          isActive
            ? "bg-primary-soft text-primary before:absolute before:-left-3 before:top-1.5 before:h-[calc(100%-12px)] before:w-1 before:rounded-r before:bg-primary dark:bg-primary/15"
            : "text-ink-muted hover:bg-gray-100 hover:text-ink dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white"
        } ${collapsed ? "justify-center px-0" : ""}`
      }
    >
      <it.icon size={18} className="shrink-0" aria-hidden="true" />
      {collapsed ? <span className="sr-only">{it.label}</span> : <span className="truncate">{it.label}</span>}
    </NavLink>
  );
  const { canFinance } = usePermissions();
  return (
    <nav aria-label="Navegação principal" className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain px-3 pb-4">
      {MAIN.filter((it) => canFinance || it.to !== "/financeiro").map(item)}
      <hr className="my-3 border-line dark:border-white/10" />
      {SECONDARY.map(item)}
    </nav>
  );
}

const NARROW = 72;
const WIDE = 210;
/** Telas sem mouse (toque): não existe "passar o mouse", então o menu fica fixo aberto. */
const canHover = () => typeof window === "undefined" || window.matchMedia?.("(hover: hover) and (pointer: fine)").matches !== false;

export function Sidebar() {
  const { sidebarPinned, toggleSidebar, mobileNavOpen, setMobileNav } = useUi();
  const pinned = sidebarPinned || !canHover();
  const [hover, setHover] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const asideRef = useRef<HTMLElement>(null);
  // Pequeno atraso: não abre ao só cruzar o menu com o mouse e não pisca ao sair e voltar.
  const later = (open: boolean, ms: number) => { clearTimeout(timer.current); timer.current = setTimeout(() => setHover(open), ms); };
  useEffect(() => () => clearTimeout(timer.current), []);
  const expanded = pinned || hover;
  const collapsed = !expanded;

  return (
    <>
      {/* Espaço reservado na página: estreito no modo flutuante (o menu abre por cima do conteúdo). */}
      <div aria-hidden className="hidden shrink-0 transition-[width] duration-200 lg:block" style={{ width: pinned ? WIDE : NARROW }} />
      <aside
        ref={asideRef}
        onMouseEnter={() => !pinned && later(true, 80)}
        onMouseLeave={() => !pinned && later(false, 250)}
        onFocus={() => !pinned && later(true, 0)}
        onBlur={(e) => { if (!pinned && !asideRef.current?.contains(e.relatedTarget as Node)) later(false, 0); }}
        onKeyDown={(e) => { if (e.key === "Escape" && !pinned) { setHover(false); (document.activeElement as HTMLElement)?.blur(); } }}
        style={{ width: expanded ? WIDE : NARROW }}
        className={`fixed left-0 top-0 z-40 hidden h-screen flex-col overflow-hidden border-r border-line bg-white transition-[width,box-shadow] duration-200 ease-out dark:border-white/10 dark:bg-[#12151B] lg:flex ${hover && !pinned ? "shadow-2xl" : ""}`}
      >
        <div className={`flex shrink-0 items-center gap-1 ${collapsed ? "flex-col justify-center px-2 pt-3" : "justify-between py-3 pl-3 pr-2"}`}>
          <NavLink to="/home" aria-label="Ir para Meu Painel" className="min-w-0 flex-1"><Logo collapsed={collapsed} /></NavLink>
          {expanded && canHover() && (
            <button className="btn-icon h-8 w-8 shrink-0" onClick={toggleSidebar} aria-pressed={sidebarPinned}
              aria-label={sidebarPinned ? "Soltar o menu (abre ao passar o mouse)" : "Fixar o menu aberto"}
              title={sidebarPinned ? "Soltar o menu: só ícones, abre ao passar o mouse" : "Fixar o menu aberto"}>
              {sidebarPinned ? <PanelLeftClose size={18} /> : <Pin size={16} />}
            </button>
          )}
        </div>
        {/* min-h-0: deixa a lista encolher e rolar quando a tela é baixa ou o zoom é grande */}
        <div className={`flex min-h-0 flex-1 flex-col ${collapsed ? "pt-4" : "pt-1"}`}>
          <Nav collapsed={collapsed} onNavigate={() => !pinned && later(false, 0)} />
        </div>
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 lg:hidden" onMouseDown={(e) => e.target === e.currentTarget && setMobileNav(false)}>
          <aside role="dialog" aria-modal="true" aria-label="Menu" className="flex h-full w-[260px] flex-col bg-white shadow-xl dark:bg-[#12151B]">
            <div className="flex shrink-0 items-center justify-between gap-2 py-3 pl-3 pr-2">
              <Logo collapsed={false} />
              <button className="btn-icon" onClick={() => setMobileNav(false)} aria-label="Fechar menu"><X size={18} /></button>
            </div>
            <Nav collapsed={false} onNavigate={() => setMobileNav(false)} />
          </aside>
        </div>
      )}
    </>
  );
}

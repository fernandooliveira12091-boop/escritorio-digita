import { Bell, Briefcase, Download, CheckSquare, House, LayoutGrid, LifeBuoy, LogOut, Moon, Plus, Search, Settings, Sun, User as UserIcon, Users, Wallet } from "lucide-react";
import { usePermissions } from "../../lib/permissions";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { initials, normalize, relDateTime } from "../../lib/format";
import { useUi } from "../../store/ui";
import { cloudMode } from "../../lib/supabase";
import { signOutAndClear, useSyncStatus } from "../../store/sync";
import { useCurrentUser, useStore } from "../../store/useStore";
import { Dropdown, MenuItem } from "../ui/basics";
import { usePwa } from "../../lib/pwa";
import { BrandLogo } from "../ui/Brand";

function GlobalSearch({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const { contacts, processes, tasks } = useStore();
  const navigate = useNavigate();
  const openModal = useUi((s) => s.openModal);

  useEffect(() => { ref.current?.focus(); }, []);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => boxRef.current && !boxRef.current.contains(e.target as Node) && onClose();
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [onClose]);

  const results = useMemo(() => {
    const n = normalize(q.trim());
    if (n.length < 2) return [];
    const c = contacts.filter((x) => normalize(`${x.name} ${x.document} ${x.phone}`).includes(n)).slice(0, 5)
      .map((x) => ({ id: x.id, icon: Users, label: x.name, sub: "Contato", go: () => openModal({ kind: "contact", id: x.id }) }));
    const p = processes.filter((x) => normalize(`${x.number} ${x.opposingParty} ${contacts.find((k) => k.id === x.contactIds[0])?.name ?? ""}`).includes(n)).slice(0, 5)
      .map((x) => ({ id: x.id, icon: Briefcase, label: x.number, sub: `Processo · ${contacts.find((k) => k.id === x.contactIds[0])?.name ?? ""}`, go: () => navigate(`/processos/${x.id}`) }));
    const t = tasks.filter((x) => normalize(x.title).includes(n)).slice(0, 5)
      .map((x) => ({ id: x.id, icon: CheckSquare, label: x.title, sub: `Tarefa · ${relDateTime(x.date)}`, go: () => openModal({ kind: "taskDetail", taskId: x.id }) }));
    return [...c, ...p, ...t];
  }, [q, contacts, processes, tasks, navigate, openModal]);

  return (
    <div ref={boxRef} className="absolute inset-x-0 top-full border-b border-line bg-surface/95 px-4 py-3 shadow-soft backdrop-blur dark:border-white/10 dark:bg-navy-950/95 sm:px-8">
      <div className="relative mx-auto w-full max-w-2xl">
        <label className="relative block">
          <span className="sr-only">Pesquisar contatos, processos e tarefas</span>
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            ref={ref}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && onClose()}
            placeholder="Pesquisar contatos, processos e tarefas"
            className="input h-11 rounded-xl pl-10"
            role="combobox"
            aria-expanded={results.length > 0}
            aria-controls="global-search-results"
          />
        </label>
        {q.trim().length >= 2 && (
          <div id="global-search-results" role="listbox" className="absolute left-0 right-0 z-40 mt-2 max-h-96 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-lg dark:border-white/10 dark:bg-raised">
            {results.length === 0 && <p className="muted px-3 py-4 text-sm">Nada encontrado para “{q}”.</p>}
            {results.map((r) => (
              <button key={r.id} role="option" aria-selected="false" onClick={() => { r.go(); onClose(); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-card dark:hover:bg-white/10">
                <r.icon size={16} className="shrink-0 text-ink-muted" />
                <span className="min-w-0">
                  <span className="block truncate text-sm">{r.label}</span>
                  <span className="muted block truncate text-xs">{r.sub}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function SyncBadge() {
  const { status, error } = useSyncStatus();
  if (!cloudMode || status === "idle") return null;
  const label = status === "saving" ? "Salvando…" : status === "saved" ? "Salvo" : "Sem conexão: tentando de novo";
  return (
    <span role="status" title={error} className={`flex items-center gap-1.5 text-xs ${status === "error" ? "text-red-600 dark:text-red-400" : "muted"}`}>
      <span className={`h-2 w-2 rounded-full ${status === "saving" ? "animate-pulse bg-amber-400" : status === "saved" ? "bg-green-500" : "bg-red-500"}`} aria-hidden="true" />
      {label}
    </span>
  );
}

const navPill = ({ isActive }: { isActive: boolean }) =>
  `flex h-10 items-center gap-2 whitespace-nowrap rounded-xl px-3 max-[359px]:px-2.5 text-sm font-medium transition sm:px-4 ${
    isActive
      ? "bg-navy-950 text-champagne shadow-soft dark:border dark:border-champagne/25 dark:bg-raised"
      : "text-ink-muted hover:text-ink dark:hover:text-white"
  }`;

export function Header() {
  const { theme, toggleTheme, openModal, showToast } = useUi();
  const user = useCurrentUser();
  const { canFinance } = usePermissions();
  const installed = usePwa((s) => s.installed);
  const { notifications, patch } = useStore();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [busca, setBusca] = useState(false);
  const fecharBusca = useCallback(() => setBusca(false), []);
  const unread = notifications.filter((n) => !n.read).length;
  // "Aplicações" fica marcado na Central e dentro de qualquer módulo.
  const emAplicacoes = !["/home", "/perfil", "/configuracoes", "/suporte"].some((r) => pathname.startsWith(r));

  // A tecla "/" abre a pesquisa (fora de campos de texto).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(tag)) { e.preventDefault(); setBusca(true); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => setBusca(false), [pathname]);

  return (
    <header className="safe-top sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur dark:border-white/10 dark:bg-navy-950/90">
      <div className="mx-auto flex h-[68px] max-w-[1600px] items-center gap-2 px-3 max-[359px]:gap-1 max-[359px]:px-2 sm:h-[76px] sm:gap-4 sm:px-8">
        <Link to="/home" className="shrink-0 rounded-lg max-md:flex max-md:min-h-9 max-md:items-center" aria-label="Escritório Digital: ir para Meu Painel">
          <BrandLogo variant="full" className="hidden md:inline-flex" imgClass="h-[54px] w-auto lg:h-[60px]" />
          <BrandLogo variant="mono" className="md:hidden" imgClass="h-9 w-auto max-[359px]:h-8" />
        </Link>

        <nav aria-label="Navegação principal" className="mx-auto flex shrink-0 items-center gap-1 rounded-2xl border border-line bg-card/70 p-1 dark:border-white/10 dark:bg-navy-900/60">
          <NavLink to="/home" className={navPill}><House size={18} aria-hidden /><span className="sr-only sm:not-sr-only">Meu Painel</span></NavLink>
          <Link to="/aplicacoes" className={navPill({ isActive: emAplicacoes })} aria-current={emAplicacoes ? "page" : undefined}><LayoutGrid size={18} aria-hidden /><span className="sr-only sm:not-sr-only">Aplicações</span></Link>
        </nav>

        <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
          <button className="btn-icon hidden h-10 w-10 border border-line bg-card/70 dark:border-white/10 dark:bg-navy-900/60 sm:inline-flex" onClick={toggleTheme}
            aria-label={theme === "dark" ? "Usar tema claro" : "Usar tema escuro"} title={theme === "dark" ? "Tema claro" : "Tema escuro"}>
            {theme === "dark" ? <Sun size={18} className="text-champagne" /> : <Moon size={18} className="text-champagne-deep" />}
          </button>
          <button className="btn-icon h-10 w-10 max-[359px]:h-9 max-[359px]:w-9" onClick={() => setBusca((v) => !v)} aria-expanded={busca} aria-label="Pesquisar (atalho: /)" title="Pesquisar (/)"><Search size={19} /></button>

          <Dropdown
            label="Notificações"
            trigger={() => (
              <button className="btn-icon relative h-10 w-10 max-[359px]:h-9 max-[359px]:w-9" aria-label={`Notificações: ${unread} não lidas`}>
                <Bell size={19} />
                {unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{unread}</span>}
              </button>
            )}
          >
            {(close) => (
              <div className="max-h-[70vh] w-[min(18rem,calc(100vw-2rem))] overflow-y-auto">
                <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">Notificações</p>
                {notifications.length === 0 && <p className="muted px-3 py-4 text-sm">Nenhuma notificação.</p>}
                {[...notifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((n) => (
                  <MenuItem key={n.id} onClick={() => { patch("notifications", n.id, { read: true }); close(); n.link && navigate(n.link); }}>
                    <span className={`mt-1 h-2 w-2 shrink-0 self-start rounded-full ${n.read ? "bg-transparent" : "bg-primary"}`} />
                    <span>
                      <span className={`block text-sm ${n.read ? "" : "font-semibold"}`}>{n.title}</span>
                      <span className="muted text-xs">{relDateTime(n.createdAt)}</span>
                    </span>
                  </MenuItem>
                ))}
              </div>
            )}
          </Dropdown>

          <Dropdown label="Adicionar" trigger={() => <button className="btn-primary h-10 px-2.5 max-[359px]:h-9 max-[359px]:w-9 max-[359px]:px-0 sm:px-4" aria-label="Adicionar"><Plus size={17} /><span className="hidden sm:inline">Adicionar</span></button>}>
            {(close) => (
              <>
                <MenuItem onClick={() => { openModal({ kind: "task" }); close(); }}><CheckSquare size={16} /> Nova tarefa</MenuItem>
                <MenuItem onClick={() => { openModal({ kind: "contact" }); close(); }}><Users size={16} /> Novo contato</MenuItem>
                <MenuItem onClick={() => { openModal({ kind: "process" }); close(); }}><Briefcase size={16} /> Novo processo</MenuItem>
                {canFinance && <MenuItem onClick={() => { openModal({ kind: "transaction", txKind: "receita" }); close(); }}><Wallet size={16} /> Nova receita/despesa</MenuItem>}
              </>
            )}
          </Dropdown>

          <Dropdown
            label="Menu do usuário"
            trigger={() => (
              <button className="ml-0.5 flex h-10 w-10 max-[359px]:h-9 max-[359px]:w-9 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-[#EEDCB3] to-[#C9A86A] text-sm font-bold text-navy-950 shadow-soft ring-2 ring-champagne/60" aria-label={`Menu de ${user.name}`}>
                {user.photo ? <img src={user.photo} alt="" className="h-full w-full object-cover" /> : initials(user.name)}
              </button>
            )}
          >
            {(close) => (
              <>
                <p className="px-3 pb-1 pt-2 text-sm font-semibold">{user.name}</p>
                <p className="muted px-3 pb-2 text-xs">{user.email || user.role}</p>
                <MenuItem onClick={() => { navigate("/perfil"); close(); }}><UserIcon size={16} /> Meu perfil</MenuItem>
                <MenuItem onClick={() => { navigate("/configuracoes"); close(); }}><Settings size={16} /> Configurações</MenuItem>
                <MenuItem onClick={() => { navigate("/suporte"); close(); }}><LifeBuoy size={16} /> Suporte</MenuItem>
                {!installed && <MenuItem onClick={() => { usePwa.setState({ guideOpen: true }); close(); }}><Download size={16} /> Instalar o app</MenuItem>}
                <MenuItem onClick={() => { toggleTheme(); close(); }}>{theme === "dark" ? <Sun size={16} /> : <Moon size={16} />} {theme === "dark" ? "Tema claro" : "Tema escuro"}</MenuItem>
                <MenuItem danger onClick={() => { close(); if (cloudMode) signOutAndClear(); else showToast("Sessão encerrada (demonstração)"); }}><LogOut size={16} /> Sair</MenuItem>
              </>
            )}
          </Dropdown>
        </div>
      </div>
      {busca && <GlobalSearch onClose={fecharBusca} />}
    </header>
  );
}

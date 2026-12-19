import { LifeBuoy, Search, Settings } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { APP_GROUPS, type AppModule, type AppTone } from "../lib/apps";
import { normalize } from "../lib/format";
import { usePermissions } from "../lib/permissions";

// Acabamento de cada tom: aro metálico (gradiente fino), miolo azul-marinho e ícone na cor do tom.
const TONE: Record<AppTone, { ring: string; icon: string; glow: string }> = {
  gold: { ring: "from-[#F3E3BF] via-[#B8975A] to-[#6E5428]", icon: "text-champagne", glow: "group-hover:shadow-[0_14px_30px_-12px_rgb(233_210_161_/_0.45)]" },
  silver: { ring: "from-[#F2F5F9] via-[#9AA6B6] to-[#4E5B6E]", icon: "text-[#E3E8EF]", glow: "group-hover:shadow-[0_14px_30px_-12px_rgb(201_209_220_/_0.4)]" },
  emerald: { ring: "from-[#B9EBD6] via-[#3FB58A] to-[#1E5C47]", icon: "text-[#9EE3C6]", glow: "group-hover:shadow-[0_14px_30px_-12px_rgb(63_181_138_/_0.45)]" },
};

function AppTile({ app, tone }: { app: AppModule; tone: AppTone }) {
  const t = TONE[tone];
  return (
    <Link to={app.to} className="group flex flex-col items-center gap-3 rounded-2xl p-2 text-center outline-none focus-visible:ring-2 focus-visible:ring-primary">
      <span className={`rounded-tile bg-gradient-to-br p-[1.5px] shadow-tile transition duration-200 group-hover:-translate-y-1 ${t.ring} ${t.glow}`}>
        <span className="flex h-[84px] w-[84px] items-center justify-center rounded-[25px] bg-[radial-gradient(120%_120%_at_30%_15%,#2A426A_0%,#14294A_45%,#0B1A31_100%)] sm:h-24 sm:w-24">
          <app.icon size={34} strokeWidth={1.6} className={`${t.icon} drop-shadow-[0_1px_0_rgb(0_0_0_/_0.35)] transition group-hover:scale-105`} aria-hidden />
        </span>
      </span>
      <span className="text-sm font-medium text-ink sm:text-[15px]">{app.label}</span>
    </Link>
  );
}

export default function Aplicacoes() {
  const [q, setQ] = useState("");
  const { canFinance } = usePermissions();
  const n = normalize(q.trim());
  const groups = APP_GROUPS
    .map((g) => ({ ...g, apps: g.apps.filter((a) => (!a.finance || canFinance) && (!n || normalize(`${a.label} ${a.keywords} ${g.label}`).includes(n))) }))
    .filter((g) => g.apps.length > 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Escritório Digital</p>
          <h1 className="h1 mt-1">Central de aplicações</h1>
          <p className="muted mt-1 text-sm">Acesse os módulos do seu escritório.</p>
        </div>
        <label className="relative w-full sm:w-80">
          <span className="sr-only">Buscar aplicação</span>
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input className="input h-11 rounded-xl pl-10" placeholder="Buscar aplicação…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      {groups.map((g) => (
        <section key={g.id} aria-labelledby={`grupo-${g.id}`}>
          <div className="mb-4 flex items-center gap-3">
            <h2 id={`grupo-${g.id}`} className="whitespace-nowrap text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">{g.label}</h2>
            <span className="h-px flex-1 bg-line dark:bg-white/10" aria-hidden />
          </div>
          <ul className="grid grid-cols-3 gap-x-2 gap-y-6 sm:grid-cols-4 lg:grid-cols-6">
            {g.apps.map((a) => <li key={a.to}><AppTile app={a} tone={g.tone} /></li>)}
          </ul>
        </section>
      ))}
      {!groups.length && <p className="muted py-10 text-center text-sm">Nenhuma aplicação encontrada para “{q}”.</p>}

      <div className="flex flex-wrap gap-2 border-t border-line pt-5 dark:border-white/10">
        <Link to="/configuracoes" className="btn-ghost text-ink-muted"><Settings size={16} /> Configurações</Link>
        <Link to="/suporte" className="btn-ghost text-ink-muted"><LifeBuoy size={16} /> Suporte</Link>
      </div>
    </div>
  );
}

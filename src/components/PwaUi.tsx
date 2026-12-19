import { useEffect, useState } from "react";
import { Bell, BellOff, Download, MonitorSmartphone, MoreVertical, PlusSquare, RefreshCw, Share, Smartphone, X } from "lucide-react";
import { applyUpdate, currentPush, disablePush, enablePush, isStandalone, platform, promptInstall, pushSupport, testPush, updatePushPrefs, usePwa, type PushPrefs } from "../lib/pwa";
import { useUi } from "../store/ui";
import { Modal } from "./ui/basics";

/** Aviso discreto quando há versão nova: a pessoa escolhe a hora de atualizar. */
export function UpdateBanner() {
  const ready = usePwa((s) => s.updateReady);
  const [later, setLater] = useState(false);
  if (!ready || later) return null;
  return (
    <div role="status" className="fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-[60] mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-surface p-3 pl-4 shadow-soft dark:border-white/10 dark:bg-raised">
      <RefreshCw size={18} className="shrink-0 text-primary" aria-hidden />
      <p className="min-w-0 flex-1 text-sm"><span className="font-semibold">Nova versão disponível.</span> <span className="muted">Atualize quando terminar o que está fazendo.</span></p>
      <button className="btn-primary h-9 px-3 text-sm" onClick={applyUpdate}>Atualizar</button>
      <button className="btn-icon h-9 w-9" onClick={() => setLater(true)} aria-label="Lembrar depois"><X size={16} /></button>
    </div>
  );
}

const Passo = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <li className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary">{n}</span><span className="pt-0.5 text-sm">{children}</span></li>
);

/** Como instalar na tela inicial, conforme o aparelho. */
export function InstallGuide() {
  const open = usePwa((s) => s.guideOpen);
  const ev = usePwa((s) => s.installEvent);
  const showToast = useUi((s) => s.showToast);
  if (!open) return null;
  const close = () => usePwa.setState({ guideOpen: false });
  const p = platform();
  const instalado = isStandalone();
  return (
    <Modal title="Instalar o Escritório Digital" onClose={close}>
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <img src="./pwa/icon-192.png" alt="" className="h-14 w-14 rounded-2xl shadow-soft" />
          <p className="muted text-sm">O app abre em tela cheia, sem as barras do navegador, com o mesmo login e os mesmos dados do site.</p>
        </div>
        {instalado ? <p className="rounded-xl bg-primary-soft p-3 text-sm">Você já está usando o app instalado. 🎉</p> : <>
          {ev && (
            <button className="btn-primary w-full" onClick={async () => { if (await promptInstall()) { showToast("App instalado"); close(); } }}>
              <Download size={16} /> Instalar agora
            </button>
          )}
          {p === "ios" && (
            <ol className="space-y-3">
              <Passo n={1}>Abra este endereço no <b>Safari</b> (no iPhone, o Chrome também mostra o botão Compartilhar a partir do iOS 16.4).</Passo>
              <Passo n={2}>Toque em <b>Compartilhar</b> <Share size={15} className="inline align-[-2px]" aria-label="ícone Compartilhar" />, na barra de baixo (no iPad, no alto).</Passo>
              <Passo n={3}>Role e toque em <b>Adicionar à Tela de Início</b> <PlusSquare size={15} className="inline align-[-2px]" aria-hidden />.</Passo>
              <Passo n={4}>Confirme o nome <b>Escritório</b> e toque em <b>Adicionar</b>. Depois, abra pelo ícone na tela inicial.</Passo>
            </ol>
          )}
          {p === "android" && (
            <ol className="space-y-3">
              {!ev && <Passo n={1}>No <b>Chrome</b>, toque no menu <MoreVertical size={15} className="inline align-[-2px]" aria-label="três pontinhos" /> no canto de cima.</Passo>}
              {!ev && <Passo n={2}>Toque em <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>) e confirme.</Passo>}
              <Passo n={ev ? 1 : 3}>O ícone <b>Escritório</b> aparece na tela inicial e na lista de apps.</Passo>
            </ol>
          )}
          {p === "desktop" && (
            <ol className="space-y-3">
              {!ev && <Passo n={1}>No <b>Chrome</b> ou no <b>Edge</b>, clique no ícone de instalar <MonitorSmartphone size={15} className="inline align-[-2px]" aria-hidden /> no fim da barra de endereço.</Passo>}
              {!ev && <Passo n={2}>Ou abra o menu do navegador › <b>Transmitir, salvar e compartilhar</b> › <b>Instalar página como app</b>.</Passo>}
              <Passo n={ev ? 1 : 3}>O Escritório abre numa janela própria e fica no menu Iniciar / Launchpad.</Passo>
            </ol>
          )}
        </>}
        <p className="muted text-xs">Para receber avisos de intimações, prazos e compromissos, ative as notificações em <b>Meu perfil</b>{p === "ios" ? " — no iPhone e no iPad, isso só funciona com o app instalado" : ""}.</p>
      </div>
    </Modal>
  );
}

const PREFS: { k: keyof PushPrefs; label: string; desc: string }[] = [
  { k: "intimacoes", label: "Intimações", desc: "Quando o DJEN publicar intimações novas." },
  { k: "prazos", label: "Prazos fatais", desc: "Resumo às 8h dos prazos que vencem hoje e amanhã." },
  { k: "compromissos", label: "Compromissos", desc: "No horário do lembrete escolhido em cada tarefa." },
];

/** Cartão "App e notificações" do Meu perfil. */
export function AppENotificacoes() {
  const showToast = useUi((s) => s.showToast);
  const installed = usePwa((s) => s.installed);
  const sup = pushSupport();
  const [state, setState] = useState<{ endpoint: string; prefs: PushPrefs } | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (sup !== "ok") { setState(null); return; }
    currentPush().then((r) => setState(r ? { endpoint: r.sub.endpoint, prefs: r.prefs } : null)).catch(() => setState(null));
  }, [sup]);

  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e) { showToast((e as Error).message); } finally { setBusy(false); } };

  return (
    <section className="card max-w-xl space-y-4" aria-labelledby="app-notif">
      <h2 id="app-notif" className="h2 flex items-center gap-2"><Smartphone size={18} aria-hidden /> App e notificações</h2>
      {!installed && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3 dark:border-white/10">
          <p className="text-sm">Instale o Escritório na tela inicial do celular ou do computador.</p>
          <button className="btn h-9 px-3 text-sm" onClick={() => usePwa.setState({ guideOpen: true })}><Download size={15} /> Como instalar</button>
        </div>
      )}
      {sup === "demo" && <p className="muted text-sm">As notificações funcionam no sistema online, com login.</p>}
      {sup === "sem-suporte" && <p className="muted text-sm">Este navegador não recebe notificações. Use o Chrome, o Edge, o Firefox ou o Safari atualizado.</p>}
      {sup === "ios-instalar" && (
        <p className="rounded-xl bg-primary-soft p-3 text-sm">No iPhone e no iPad, as notificações só funcionam no app instalado (iOS 16.4 ou mais novo). <button className="link font-semibold" onClick={() => usePwa.setState({ guideOpen: true })}>Veja como instalar</button> e depois abra o Meu perfil pelo app.</p>
      )}
      {sup === "ok" && state === undefined && <p className="muted text-sm">Verificando este aparelho…</p>}
      {sup === "ok" && state === null && (
        <div className="space-y-2">
          <p className="text-sm">Receba neste aparelho os avisos de intimações, prazos e compromissos. Os avisos mostram só um resumo, sem nomes de clientes nem números de processo.</p>
          <button className="btn-primary" disabled={busy} onClick={() => run(async () => {
            const sub = await enablePush();
            setState({ endpoint: sub.endpoint, prefs: { intimacoes: true, prazos: true, compromissos: true } });
            showToast("Notificações ativadas neste aparelho");
          })}><Bell size={16} /> {busy ? "Ativando…" : "Ativar notificações"}</button>
        </div>
      )}
      {sup === "ok" && state && (
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-sm font-medium text-emerald-deep dark:text-emerald"><Bell size={16} aria-hidden /> Notificações ativas neste aparelho</p>
          <ul className="space-y-2">
            {PREFS.map((p) => (
              <li key={p.k}>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 dark:border-white/10">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[rgb(var(--primary))]" checked={state.prefs[p.k]} disabled={busy}
                    onChange={(e) => { const prefs = { ...state.prefs, [p.k]: e.target.checked }; setState({ ...state, prefs }); run(() => updatePushPrefs(state.endpoint, { [p.k]: e.target.checked })); }} />
                  <span><span className="block text-sm font-medium">{p.label}</span><span className="muted text-xs">{p.desc}</span></span>
                </label>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button className="btn h-9 px-3 text-sm" disabled={busy} onClick={() => run(async () => { const r = await testPush(); showToast(r.enviados ? "Aviso de teste enviado" : "Nenhum aparelho recebeu. Desative e ative de novo."); })}>Enviar teste</button>
            <button className="btn-ghost h-9 px-3 text-sm" disabled={busy} onClick={() => run(async () => { await disablePush(); setState(null); showToast("Notificações desativadas neste aparelho"); })}><BellOff size={15} /> Desativar</button>
          </div>
        </div>
      )}
    </section>
  );
}

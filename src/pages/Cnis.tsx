import { AlertTriangle, Copy, FileSearch, Info, Loader2, Plus, Printer, Save, Trash2, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { EmptyState, Field, PageHeader } from "../components/ui/basics";
import {
  analisarCnis, amdTexto, br, exemploCnis, expandirRecolhimentos, FATOS, lerCnisPdf, resumoTexto, TIPO_LABEL,
  type CnisDados, type ResultadoCnis, type TipoFiliado,
} from "../lib/cnis";
import { uid } from "../lib/format";
import { cloudMode } from "../lib/supabase";
import { useUi } from "../store/ui";
import { useCurrentUser, useStore } from "../store/useStore";
import type { CnisAnalise } from "../types";
import { HoldButton, ProgressBar } from "../components/ui/actions";

const hoje = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const vazio = (): CnisDados => ({ vinculos: [], recolhimentos: [], beneficios: [] });
const TIPOS = Object.keys(TIPO_LABEL) as TipoFiliado[];
const COR: Record<string, string> = {
  empregado: "#2F80ED", domestico: "#2F80ED", avulso: "#2F80ED", contribuinte_individual: "#27AE60", facultativo: "#9B51E0",
  mei: "#27AE60", segurado_especial: "#B8892F", outro: "#64748B", beneficio: "#F2994A",
};

export default function Cnis() {
  const { contacts, cnisAnalyses, upsert, remove } = useStore();
  const me = useCurrentUser();
  const showToast = useUi((s) => s.showToast);
  const [dados, setDados] = useState<CnisDados>(vazio());
  const [obs, setObs] = useState<string>();
  const [tipoFato, setTipoFato] = useState<string>("der");
  const [dataFato, setDataFato] = useState(hoje());
  const [sexo, setSexo] = useState<"" | "F" | "M">("");
  const [nascimento, setNascimento] = useState("");
  const [contactId, setContactId] = useState("");
  const [savedId, setSavedId] = useState<string | null>(null);
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const temDados = dados.vinculos.length + dados.recolhimentos.length + dados.beneficios.length > 0;
  const res = useMemo<ResultadoCnis | null>(() => {
    if (!temDados || !/^\d{4}-\d{2}-\d{2}$/.test(dataFato)) return null;
    try { return analisarCnis(dados, { dataFato, sexo: sexo || undefined, nascimento: nascimento || dados.nascimento || undefined }); } catch { return null; }
  }, [dados, dataFato, sexo, nascimento, temDados]);

  const carregar = (d: CnisDados, observacoes?: string) => {
    setDados(d); setObs(observacoes); setErro("");
    if (d.nascimento) setNascimento(d.nascimento);
    const c = d.nome && contacts.find((x) => x.name.toLowerCase() === d.nome!.toLowerCase());
    if (c) setContactId(c.id);
  };
  const ler = async (file: File) => {
    setLendo(true); setErro("");
    try {
      const d = await lerCnisPdf(file);
      carregar(d, d.observacoes);
      showToast(`CNIS lido: ${d.vinculos.length} vínculo(s), ${d.recolhimentos.length} recolhimento(s), ${d.beneficios.length} benefício(s). Confira a tabela.`);
    } catch (e) { setErro((e as Error).message); } finally { setLendo(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  const salvar = () => {
    if (!res) return;
    const id = savedId ?? uid("cnis");
    const now = new Date().toISOString();
    const nome = contacts.find((c) => c.id === contactId)?.name ?? dados.nome ?? "Sem nome";
    const a: CnisAnalise = { id, contactId: contactId || undefined, nome, dataFato, tipoFato, sexo: sexo || undefined, nascimento: nascimento || undefined, dados, createdBy: me.id, createdAt: cnisAnalyses.find((x) => x.id === id)?.createdAt ?? now, updatedAt: now };
    upsert("cnisAnalyses", a); setSavedId(id); showToast("Análise salva");
  };
  const abrir = (a: CnisAnalise) => {
    setDados(a.dados); setTipoFato(a.tipoFato); setDataFato(a.dataFato); setSexo(a.sexo ?? ""); setNascimento(a.nascimento ?? ""); setContactId(a.contactId ?? ""); setSavedId(a.id); setObs(undefined);
  };
  const novo = () => { setDados(vazio()); setSavedId(null); setObs(undefined); setErro(""); setContactId(""); setNascimento(""); setSexo(""); };
  const copiar = () => res && navigator.clipboard?.writeText(resumoTexto(res, contacts.find((c) => c.id === contactId)?.name ?? dados.nome))
    .then(() => showToast("Resumo copiado. Cole no parecer ou na petição."), () => showToast("Não foi possível copiar"));

  return (
    <>
      <PageHeader title="Pré-análise do CNIS" subtitle="Envie o extrato do Meu INSS: o sistema monta a linha do tempo e calcula carência, qualidade de segurado, tempo e regras da EC 103. É um rascunho para você conferir." />

      {cnisAnalyses.length > 0 && (
        <section className="card space-y-2">
          <h2 className="h2">Análises salvas</h2>
          <ul className="divide-y divide-line text-sm dark:divide-white/10">
            {[...cnisAnalyses].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 8).map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 py-2">
                <button className="link font-medium" onClick={() => abrir(a)}>{a.nome}</button>
                <span className="muted">{FATOS.find((f) => f.id === a.tipoFato)?.label}: {br(a.dataFato)} · atualizada {br(a.updatedAt.slice(0, 10))}</span>
                <HoldButton className="btn-icon ml-auto" label={`Excluir análise de ${a.nome}`} onConfirm={() => { remove("cnisAnalyses", a.id); if (savedId === a.id) novo(); }}><Trash2 size={16} /></HoldButton>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 1. Documento e parâmetros */}
      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="h2">1. Extrato e data de referência</h2>
          {temDados && <button className="btn" onClick={novo}>Nova análise</button>}
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className="space-y-3">
            <label className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line px-4 py-6 text-center text-sm hover:border-primary dark:border-white/15 ${lendo ? "pointer-events-none opacity-60" : ""}`}
              onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) void ler(f); }}>
              {lendo ? <Loader2 className="animate-spin text-primary" /> : <Upload className="text-primary" />}
              <ProgressBar busy={lendo} expectedMs={45000} />
              <span><b>{lendo ? "Lendo o CNIS… pode levar até um minuto" : "Enviar o PDF do CNIS"}</b>{!lendo && <span className="muted block">arraste aqui ou clique · baixado do Meu INSS · até 8 MB</span>}</span>
              <input ref={fileRef} type="file" accept="application/pdf" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void ler(f); }} />
            </label>
            {erro && <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{erro}</p>}
            {obs && <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200"><Info size={16} className="mt-0.5 shrink-0" />A leitura avisou: {obs}</p>}
            <div className="flex flex-wrap gap-2 text-sm">
              <button className="btn" onClick={() => setDados({ ...dados, vinculos: [...dados.vinculos, { id: uid("vin"), origem: "", tipo: "empregado", inicio: "", indicadores: [] }] })}><Plus size={16} /> Digitar vínculo</button>
              <button className="btn" onClick={() => carregar(exemploCnis())}>Carregar exemplo fictício</button>
            </div>
            <p className="muted text-xs">O PDF é lido pela IA (Anthropic) e descartado; só fica salvo o que você conferir e salvar.{!cloudMode && " No modo demonstração a leitura do PDF não funciona: use o exemplo ou digite os vínculos."}</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Cliente">{(id) => <select id={id} className="input" value={contactId} onChange={(e) => setContactId(e.target.value)}><option value="">— sem vínculo —</option>{[...contacts].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}</Field>
            <Field label="Referência">{(id) => <select id={id} className="input" value={tipoFato} onChange={(e) => { setTipoFato(e.target.value); if (e.target.value === "hoje") setDataFato(hoje()); }}>{FATOS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>}</Field>
            <Field label="Data">{(id) => <input id={id} type="date" className="input" value={dataFato} onChange={(e) => setDataFato(e.target.value)} />}</Field>
            <Field label="Nascimento">{(id) => <input id={id} type="date" className="input" value={nascimento} onChange={(e) => setNascimento(e.target.value)} />}</Field>
            <Field label="Sexo (para aposentadoria)">{(id) => <select id={id} className="input" value={sexo} onChange={(e) => setSexo(e.target.value as "" | "F" | "M")}><option value="">Não informado</option><option value="F">Feminino</option><option value="M">Masculino</option></select>}</Field>
          </div>
        </div>
      </section>

      {!temDados ? (
        <div className="card"><EmptyState><FileSearch size={28} className="text-primary" />Envie o PDF do CNIS, digite os vínculos ou carregue o exemplo fictício para ver a análise.</EmptyState></div>
      ) : (
        <>
          <Conferencia dados={dados} onChange={setDados} />
          {res && <Resultado r={res} nome={contacts.find((c) => c.id === contactId)?.name ?? dados.nome} onSave={salvar} onCopy={copiar} saved={!!savedId} />}
        </>
      )}
    </>
  );
}

// ---------- 2. conferência dos dados ----------
function Conferencia({ dados, onChange }: { dados: CnisDados; onChange: (d: CnisDados) => void }) {
  const [rec, setRec] = useState({ de: "", ate: "", tipo: "contribuinte_individual" as TipoFiliado, emDia: true });
  const setV = (i: number, x: Partial<CnisDados["vinculos"][number]>) => onChange({ ...dados, vinculos: dados.vinculos.map((v, k) => (k === i ? { ...v, ...x } : v)) });
  const setB = (i: number, x: Partial<CnisDados["beneficios"][number]>) => onChange({ ...dados, beneficios: dados.beneficios.map((v, k) => (k === i ? { ...v, ...x } : v)) });
  const setR = (i: number, x: Partial<CnisDados["recolhimentos"][number]>) => onChange({ ...dados, recolhimentos: dados.recolhimentos.map((v, k) => (k === i ? { ...v, ...x } : v)) });
  const ind = (s: string) => s.split(/[,;\s]+/).map((x) => x.trim().toUpperCase()).filter(Boolean);
  return (
    <section className="card space-y-4" aria-labelledby="conf">
      <div>
        <h2 id="conf" className="h2">2. Confira os dados do extrato</h2>
        <p className="muted text-sm">Corrija o que a leitura errou. O resultado abaixo é recalculado na hora.</p>
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold">Vínculos ({dados.vinculos.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="muted text-left text-xs"><tr><th className="p-1">Origem</th><th className="p-1">Tipo</th><th className="p-1">Início</th><th className="p-1">Fim</th><th className="p-1">Indicadores</th><th /></tr></thead>
            <tbody>
              {dados.vinculos.map((v, i) => (
                <tr key={v.id}>
                  <td className="p-1"><input aria-label="Origem do vínculo" className="input py-1" value={v.origem} onChange={(e) => setV(i, { origem: e.target.value })} /></td>
                  <td className="p-1"><select aria-label="Tipo do vínculo" className="input py-1" value={v.tipo} onChange={(e) => setV(i, { tipo: e.target.value as TipoFiliado })}>{TIPOS.map((t) => <option key={t} value={t}>{TIPO_LABEL[t]}</option>)}</select></td>
                  <td className="p-1"><input aria-label="Início" type="date" className="input py-1" value={v.inicio} onChange={(e) => setV(i, { inicio: e.target.value })} /></td>
                  <td className="p-1"><input aria-label="Fim" type="date" className="input py-1" value={v.fim ?? ""} onChange={(e) => setV(i, { fim: e.target.value || undefined })} /></td>
                  <td className="p-1"><input aria-label="Indicadores" className="input py-1 font-mono text-xs" placeholder="PEXT…" value={v.indicadores.join(", ")} onChange={(e) => setV(i, { indicadores: ind(e.target.value) })} /></td>
                  <td className="p-1"><button className="btn-icon" aria-label="Remover vínculo" onClick={() => onChange({ ...dados, vinculos: dados.vinculos.filter((_, k) => k !== i) })}><Trash2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button className="btn text-sm" onClick={() => onChange({ ...dados, vinculos: [...dados.vinculos, { id: uid("vin"), origem: "", tipo: "empregado", inicio: "", indicadores: [] }] })}><Plus size={15} /> Vínculo</button>
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold">Recolhimentos de contribuinte individual, facultativo e MEI ({dados.recolhimentos.length})</h3>
        {dados.recolhimentos.length > 0 && (
          <div className="max-h-64 overflow-auto rounded-lg border border-line dark:border-white/10">
            <table className="w-full text-sm">
              <thead className="muted sticky top-0 bg-card text-left text-xs dark:bg-raised"><tr><th className="p-1">Competência</th><th className="p-1">Tipo</th><th className="p-1">Pago em</th><th className="p-1">Indicadores</th><th /></tr></thead>
              <tbody>
                {dados.recolhimentos.map((r, i) => (
                  <tr key={`${r.competencia}-${i}`}>
                    <td className="p-1 tabular-nums">{r.competencia.slice(5, 7)}/{r.competencia.slice(0, 4)}</td>
                    <td className="p-1">{TIPO_LABEL[r.tipo]}</td>
                    <td className="p-1"><input aria-label={`Data de pagamento de ${r.competencia}`} type="date" className="input py-0.5" value={r.dataPagamento ?? ""} onChange={(e) => setR(i, { dataPagamento: e.target.value || undefined })} /></td>
                    <td className="p-1"><input aria-label={`Indicadores de ${r.competencia}`} className="input py-0.5 font-mono text-xs" value={r.indicadores.join(", ")} onChange={(e) => setR(i, { indicadores: ind(e.target.value) })} /></td>
                    <td className="p-1"><button className="btn-icon" aria-label={`Remover ${r.competencia}`} onClick={() => onChange({ ...dados, recolhimentos: dados.recolhimentos.filter((_, k) => k !== i) })}><Trash2 size={14} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap items-end gap-2 text-sm">
          <Field label="De (mês)">{(id) => <input id={id} type="month" className="input py-1" value={rec.de} onChange={(e) => setRec({ ...rec, de: e.target.value })} />}</Field>
          <Field label="Até (mês)">{(id) => <input id={id} type="month" className="input py-1" value={rec.ate} onChange={(e) => setRec({ ...rec, ate: e.target.value })} />}</Field>
          <Field label="Tipo">{(id) => <select id={id} className="input py-1" value={rec.tipo} onChange={(e) => setRec({ ...rec, tipo: e.target.value as TipoFiliado })}>{(["contribuinte_individual", "facultativo", "mei"] as TipoFiliado[]).map((t) => <option key={t} value={t}>{TIPO_LABEL[t]}</option>)}</select>}</Field>
          <label className="flex items-center gap-2 pb-2"><input type="checkbox" checked={rec.emDia} onChange={(e) => setRec({ ...rec, emDia: e.target.checked })} /> pagos em dia</label>
          <button className="btn" disabled={!rec.de || !rec.ate || rec.ate < rec.de} onClick={() => { onChange({ ...dados, recolhimentos: [...dados.recolhimentos, ...expandirRecolhimentos(rec.de, rec.ate, rec.tipo, rec.emDia)].sort((a, b) => a.competencia.localeCompare(b.competencia)) }); setRec({ ...rec, de: "", ate: "" }); }}><Plus size={15} /> Adicionar período</button>
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold">Benefícios ({dados.beneficios.length})</h3>
        {dados.beneficios.map((b, i) => (
          <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <input aria-label="Espécie do benefício" className="input py-1" value={b.especie} onChange={(e) => setB(i, { especie: e.target.value })} />
            <input aria-label="Início do benefício" type="date" className="input py-1" value={b.inicio} onChange={(e) => setB(i, { inicio: e.target.value })} />
            <input aria-label="Fim do benefício" type="date" className="input py-1" value={b.fim ?? ""} onChange={(e) => setB(i, { fim: e.target.value || undefined })} />
            <button className="btn-icon" aria-label="Remover benefício" onClick={() => onChange({ ...dados, beneficios: dados.beneficios.filter((_, k) => k !== i) })}><Trash2 size={15} /></button>
          </div>
        ))}
        <button className="btn text-sm" onClick={() => onChange({ ...dados, beneficios: [...dados.beneficios, { especie: "31 - Auxílio por incapacidade temporária", inicio: "" }] })}><Plus size={15} /> Benefício</button>
      </div>
    </section>
  );
}

// ---------- 3. resultado ----------
function Resultado({ r, nome, onSave, onCopy, saved }: { r: ResultadoCnis; nome?: string; onSave: () => void; onCopy: () => void; saved: boolean }) {
  const q = r.qualidade;
  const tom = q.situacao === "perdida" || q.situacao === "sem_contribuicao" ? "text-red-700 dark:text-red-400" : "text-green-700 dark:text-green-400";
  return (
    <section className="space-y-4" aria-labelledby="res">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="res" className="h2">3. Resultado{nome ? ` – ${nome}` : ""} <span className="muted text-sm font-normal">(referência {br(r.dataFato)}{r.idade !== undefined ? `, ${r.idade} anos` : ""})</span></h2>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button className="btn" onClick={onCopy}><Copy size={16} /> Copiar resumo</button>
          <button className="btn" onClick={() => window.print()}><Printer size={16} /> Imprimir</button>
          <button className="btn-primary" onClick={onSave}><Save size={16} /> {saved ? "Salvar alterações" : "Salvar análise"}</button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card"><p className="muted text-sm">Tempo de contribuição</p><p className="text-xl font-semibold">{r.tempoTexto}</p><p className="muted text-xs">até 13/11/2019: {amdTexto(r.tempoAteReformaDias)}{r.comPendentes.tempoDias !== r.tempoDias ? ` · com pendentes: ${amdTexto(r.comPendentes.tempoDias)}` : ""}</p></div>
        <div className="card"><p className="muted text-sm">Carência</p><p className="text-xl font-semibold">{r.carencia} contribuição(ões)</p><p className="muted text-xs">{r.comPendentes.carencia !== r.carencia ? `${r.comPendentes.carencia} com os períodos pendentes · ` : ""}{r.carenciaDesdeRefiliacao} desde a última refiliação</p></div>
        <div className="card"><p className="muted text-sm">Qualidade de segurado(a)</p><p className={`font-semibold ${tom}`}>{q.texto}</p>{q.ultimaContribuicao && <p className="muted text-xs">última contribuição: {q.ultimaContribuicao}</p>}</div>
      </div>

      {q.cenarios.length > 0 && (
        <div className="card space-y-2">
          <h3 className="font-semibold">Período de graça (Lei 8.213, art. 15)</h3>
          <ul className="space-y-1 text-sm">
            {q.cenarios.map((c) => (
              <li key={c.rotulo} className="flex flex-wrap items-center gap-2">
                <span className={`chip ${c.cobreFato ? "bg-green-50 text-green-700 dark:bg-green-500/15 dark:text-green-400" : "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300"}`}>{c.cobreFato ? "cobre a data" : "não cobre"}</span>
                <b>{c.rotulo}:</b> mantém até {br(c.mantemAte)} <span className="muted">({c.base})</span>{c.hipotese && <span className="chip bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400">hipótese: depende de prova</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <LinhaDoTempo r={r} />

      {r.pendencias.length > 0 && (
        <div className="card space-y-2">
          <h3 className="font-semibold">Pontos para conferir ({r.pendencias.length})</h3>
          <ul className="space-y-1.5 text-sm">{r.pendencias.map((p, i) => <li key={i} className="flex items-start gap-2">{p.severidade === "alerta" ? <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" /> : <Info size={16} className="mt-0.5 shrink-0 text-primary" />}{p.texto}</li>)}</ul>
        </div>
      )}

      {r.aposentadoria ? (
        <div className="card space-y-2">
          <h3 className="font-semibold">Aposentadoria: regras da EC 103/2019</h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="muted text-left text-xs"><tr><th className="p-2">Regra</th><th className="p-2">Requisito</th><th className="p-2">Situação</th></tr></thead>
              <tbody className="divide-y divide-line dark:divide-white/10">
                {r.aposentadoria.map((a) => (
                  <tr key={a.regra}>
                    <td className="p-2 font-medium">{a.regra}</td>
                    <td className="muted p-2 text-xs">{a.requisito}{a.nota ? ` · ${a.nota}` : ""}</td>
                    <td className="whitespace-nowrap p-2">{a.cumpre ? <span className="chip bg-green-50 text-green-700 dark:bg-green-500/15 dark:text-green-400">cumpre</span> : a.quando ? <span>em {br(a.quando)}<span className="muted block text-xs">se continuar contribuindo</span></span> : <span className="muted">não se aplica</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : <p className="muted text-sm">Informe o sexo e a data de nascimento para ver as regras de aposentadoria.</p>}

      <div className="card space-y-2">
        <h3 className="font-semibold">Requisitos por benefício (referência)</h3>
        <ul className="space-y-2 text-sm">{r.beneficios.map((b) => <li key={b.beneficio}><b>{b.beneficio}:</b> <span className="muted">{b.exigencia}.</span> <span>→ {b.situacao}.</span></li>)}</ul>
      </div>

      <ul className="muted list-disc space-y-1 pl-5 text-xs">{r.ressalvas.map((x) => <li key={x}>{x}</li>)}</ul>
    </section>
  );
}

function LinhaDoTempo({ r }: { r: ResultadoCnis }) {
  if (!r.linha.length) return null;
  const ini = Math.min(...r.linha.map((p) => Date.parse(p.inicio)));
  const fim = Date.parse(r.dataFato);
  const span = Math.max(1, fim - ini);
  const pos = (d: string) => Math.max(0, Math.min(100, ((Date.parse(d) - ini) / span) * 100));
  const anos: number[] = [];
  for (let y = new Date(ini).getUTCFullYear() + 1; y <= new Date(fim).getUTCFullYear(); y++) anos.push(y);
  const passo = Math.ceil(anos.length / 10) || 1;
  return (
    <div className="card space-y-3">
      <h3 className="font-semibold">Linha do tempo</h3>
      <div className="space-y-1.5">
        {r.linha.map((p, i) => (
          <div key={i} className="grid grid-cols-[minmax(110px,180px)_minmax(0,1fr)] items-center gap-2 text-xs">
            <span className="truncate" title={`${p.origem}: ${br(p.inicio)} a ${br(p.fim)}${p.nota ? ` (${p.nota})` : ""}`}>{p.origem}</span>
            <div className="relative h-4 rounded bg-card dark:bg-white/5">
              <div className={`absolute top-0 h-4 rounded ${p.conta ? "" : "opacity-40"}`} title={`${br(p.inicio)} a ${br(p.fim)}${p.nota ? ` – ${p.nota}` : ""}`}
                style={{ left: `${pos(p.inicio)}%`, width: `${Math.max(0.6, pos(p.fim) - pos(p.inicio))}%`, background: COR[p.tipo] ?? "#64748B", backgroundImage: p.conta ? undefined : "repeating-linear-gradient(45deg, transparent 0 4px, rgba(255,255,255,.6) 4px 8px)" }} />
            </div>
          </div>
        ))}
        <div className="grid grid-cols-[minmax(110px,180px)_minmax(0,1fr)] gap-2 text-[10px]">
          <span />
          <div className="relative h-4">{anos.filter((_, k) => k % passo === 0).map((y) => <span key={y} className="muted absolute -translate-x-1/2" style={{ left: `${pos(`${y}-01-01`)}%` }}>{y}</span>)}</div>
        </div>
      </div>
      <p className="muted text-xs">Listrado/claro = não entrou na conta (pendente de prova, rural ou benefício não intercalado). Lacunas: {r.lacunas.length ? r.lacunas.slice(0, 6).map((l) => `${br(l.inicio)} a ${br(l.fim)} (${l.meses} m)`).join("; ") + (r.lacunas.length > 6 ? "…" : "") : "nenhuma"}.</p>
    </div>
  );
}

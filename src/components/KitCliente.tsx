import { ChevronDown, Download, Eye, FileText, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { gerarDocx } from "../lib/kit";
import {
  BENEFICIOS, casoDoBeneficio, contrato, declaracao, DEFAULT_ESCRITORIO, EMPTY_CLIENTE, ESTADOS_CIVIS, procuracao, textoDoDoc,
  type DocGerado, type EstadoCivil, type KitAdvogado, type KitCaso, type KitCliente, type KitEscritorio, type Sexo,
} from "../lib/kitText";
import { saveFile } from "../lib/files";
import { fmtDate, uid } from "../lib/format";
import { usePermissions } from "../lib/permissions";
import { useUi } from "../store/ui";
import { useStore } from "../store/useStore";
import type { Contact } from "../types";
import { Field } from "./ui/basics";
import { HoldButton, ProgressButton } from "./ui/actions";

const novoCaso = () => casoDoBeneficio(BENEFICIOS[0]);

function clienteDoContato(c: Contact): KitCliente {
  return {
    ...EMPTY_CLIENTE,
    nome: c.name ?? "",
    cpf: c.document ?? "",
    telefone: c.phone ?? "",
    email: c.email ?? "",
    profissao: c.profession ?? "",
    nascimento: c.birthDate ?? "",
    endereco: [c.address, c.city].filter((v) => v && v.trim()).join(", "),
  };
}

type Txt = { label: string; k: keyof KitCliente; ph?: string; type?: string; wide?: boolean };
const CAMPOS_CLIENTE: Txt[] = [
  { label: "Nome completo", k: "nome", wide: true },
  { label: "CPF", k: "cpf", ph: "000.000.000-00" },
  { label: "Nacionalidade", k: "nacionalidade", ph: "brasileira / brasileiro" },
  { label: "Profissão", k: "profissao", ph: "pescadora artesanal" },
  { label: "Nascimento", k: "nascimento", type: "date" },
  { label: "Naturalidade", k: "naturalidade", ph: "Vitorino Freire/MA" },
  { label: "Filiação", k: "filiacao", ph: "Nome da mãe (e do pai)", wide: true },
  { label: "RG", k: "rg" },
  { label: "Órgão emissor", k: "rgOrgao", ph: "SSP/MA" },
  { label: "NIT / PIS", k: "nit" },
  { label: "Endereço completo", k: "endereco", ph: "Rua Matinha, nº 9, Centro, Vitorino Freire/MA", wide: true },
  { label: "CEP", k: "cep" },
  { label: "Telefone", k: "telefone" },
  { label: "E-mail", k: "email" },
];

export function KitCliente() {
  const { contacts, processes, kits, settings, upsert, remove, updateSettings } = useStore();
  const [params] = useSearchParams();
  const showToast = useUi((s) => s.showToast);
  const { canAdmin } = usePermissions();
  const escritorio: KitEscritorio = { ...DEFAULT_ESCRITORIO, ...(settings.kitEscritorio ?? {}) };

  const [kitId, setKitId] = useState(() => uid("kit"));
  const [contactId, setContactId] = useState("");
  const [cliente, setCliente] = useState<KitCliente>(EMPTY_CLIENTE);
  const [caso, setCaso] = useState<KitCaso>(novoCaso);
  const [preview, setPreview] = useState<string>("");
  const [abrirEscritorio, setAbrirEscritorio] = useState(false);
  const [busy, setBusy] = useState("");
  const [feitos, setFeitos] = useState(0);

  const docs = useMemo(() => [procuracao(cliente, caso, escritorio), declaracao(cliente, caso), contrato(cliente, caso, escritorio)], [cliente, caso, escritorio]);
  const beneficio = BENEFICIOS.find((b) => b.id === caso.beneficioId) ?? BENEFICIOS[0];
  const setC = (c: Partial<KitCliente>) => setCliente((v) => ({ ...v, ...c }));
  const setK = (c: Partial<KitCaso>) => setCaso((v) => ({ ...v, ...c }));
  const setEsc = (c: Partial<KitEscritorio>) => updateSettings({ kitEscritorio: { ...escritorio, ...c } });
  const setAdv = (id: string, c: Partial<KitAdvogado>) => setEsc({ advogados: escritorio.advogados.map((a) => (a.id === id ? { ...a, ...c } : a)) });

  const salvar = (silencioso = false) => {
    if (!cliente.nome.trim()) { if (!silencioso) showToast("Informe o nome do cliente para salvar"); return; }
    upsert("kits", { id: kitId, contactId: contactId || undefined, cliente, caso, updatedAt: new Date().toISOString() });
    if (!silencioso) showToast("Dados salvos");
  };
  const abrirKit = (id: string) => {
    const k = kits.find((x) => x.id === id);
    if (!k) return;
    setKitId(k.id); setContactId(k.contactId ?? ""); setCliente({ ...EMPTY_CLIENTE, ...k.cliente }); setCaso({ ...novoCaso(), ...k.caso }); setPreview("");
  };
  const novo = () => { setKitId(uid("kit")); setContactId(""); setCliente(EMPTY_CLIENTE); setCaso(novoCaso()); setPreview(""); };
  const puxarContato = (id: string) => {
    setContactId(id);
    const c = contacts.find((x) => x.id === id);
    if (c) setCliente((v) => ({ ...clienteDoContato(c), sexo: v.sexo }));
  };

  const gerar = async (lista: DocGerado[]) => {
    setBusy(lista.length > 1 ? "todos" : lista[0].arquivo);
    setFeitos(0);
    try {
      salvar(true);
      for (const d of lista) {
        await saveFile(`${d.nome}${cliente.nome.trim() ? ` - ${cliente.nome.trim()}` : ""}.docx`, await gerarDocx(d));
        setFeitos((n) => n + 1);
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Não foi possível gerar o documento");
    } finally {
      setBusy("");
    }
  };

  // Vindo de um processo (?processo=id): já puxa o cliente dele.
  const processoId = params.get("processo");
  useEffect(() => {
    const cid = processes.find((p) => p.id === processoId)?.contactIds[0];
    if (cid && contacts.some((c) => c.id === cid)) puxarContato(cid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [processoId]);

  const kitsOrdenados = [...kits].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <section className="card space-y-5" aria-labelledby="kit-titulo">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="kit-titulo" className="h2">Kit do cliente</h2>
          <p className="muted text-sm">Preencha uma vez e gere a procuração, a declaração de hipossuficiência e o contrato de honorários no papel timbrado.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {kitsOrdenados.length > 0 && (
            <label><span className="sr-only">Abrir dados salvos</span>
              <select className="input w-auto" value={kits.some((k) => k.id === kitId) ? kitId : ""} onChange={(e) => abrirKit(e.target.value)}>
                <option value="">Abrir salvo…</option>
                {kitsOrdenados.map((k) => <option key={k.id} value={k.id}>{k.cliente.nome || "Sem nome"} · {fmtDate(k.updatedAt)}</option>)}
              </select>
            </label>
          )}
          <button className="btn" onClick={novo}><Plus size={16} /> Novo</button>
        </div>
      </div>

      {/* Cliente */}
      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-semibold">1. Cliente</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Puxar dados de um contato" className="sm:col-span-2">{(id) => (
            <select id={id} className="input" value={contactId} onChange={(e) => puxarContato(e.target.value)}>
              <option value="">Digitar manualmente</option>
              {[...contacts].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          )}</Field>
          <Field label="Gênero (para a concordância)">{(id) => (
            <select id={id} className="input" value={cliente.sexo} onChange={(e) => setC({ sexo: e.target.value as Sexo })}>
              <option value="F">Feminino (a outorgante)</option><option value="M">Masculino (o outorgante)</option>
            </select>
          )}</Field>
          <Field label="Estado civil">{(id) => (
            <select id={id} className="input" value={cliente.estadoCivil} onChange={(e) => setC({ estadoCivil: e.target.value as EstadoCivil })}>
              {ESTADOS_CIVIS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          )}</Field>
          {CAMPOS_CLIENTE.map((f) => (
            <Field key={f.k} label={f.label} className={f.wide ? "sm:col-span-2" : ""}>{(id) => (
              <input id={id} className="input" type={f.type ?? "text"} placeholder={f.ph} value={String(cliente[f.k] ?? "")} onChange={(e) => setC({ [f.k]: e.target.value } as Partial<KitCliente>)} />
            )}</Field>
          ))}
        </div>
      </fieldset>

      {/* Caso */}
      <fieldset className="space-y-3">
        <legend className="mb-2 text-sm font-semibold">2. Caso e honorários</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Benefício" className="sm:col-span-2">{(id) => (
            <select id={id} className="input" value={caso.beneficioId} onChange={(e) => { const b = BENEFICIOS.find((x) => x.id === e.target.value) ?? BENEFICIOS[0]; setCaso((v) => ({ ...casoDoBeneficio(b, v), condicao: v.condicao, fato: v.fato })); }}>
              {BENEFICIOS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
            </select>
          )}</Field>
          <Field label="Nome do benefício (Cláusula Segunda)" className="sm:col-span-2">{(id) => <input id={id} className="input" value={caso.nomeBeneficio} placeholder="salário-maternidade" onChange={(e) => setK({ nomeBeneficio: e.target.value })} />}</Field>
          <Field label="Objeto (Cláusula Primeira): “visando …”" className="sm:col-span-2 lg:col-span-4">{(id) => <input id={id} className="input" value={caso.objeto} placeholder="à concessão do benefício de SALÁRIO-MATERNIDADE" onChange={(e) => setK({ objeto: e.target.value })} />}</Field>
          <Field label="Na condição de (opcional)" className="sm:col-span-2">{(id) => <input id={id} className="input" value={caso.condicao} placeholder={beneficio.condicaoDica} onChange={(e) => setK({ condicao: e.target.value })} />}</Field>
          <Field label="Em razão de (opcional)" className="sm:col-span-2">{(id) => <input id={id} className="input" value={caso.fato} placeholder={beneficio.fatoDica} onChange={(e) => setK({ fato: e.target.value })} />}</Field>
          <Field label="Documentos que o cliente deve entregar (Cláusula Sexta)" className="sm:col-span-2 lg:col-span-4">{(id) => <textarea id={id} className="input min-h-[64px]" value={caso.documentos} onChange={(e) => setK({ documentos: e.target.value })} />}</Field>
          <Field label="Honorários de êxito (%)">{(id) => <input id={id} className="input" type="number" min={1} max={100} value={caso.percentual} onChange={(e) => setK({ percentual: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })} />}</Field>
          <Field label="Calculados sobre">{(id) => (
            <select id={id} className="input" value={caso.base} onChange={(e) => setK({ base: e.target.value as KitCaso["base"] })}>
              <option value="total">Tudo o que for recebido</option>
              <option value="atrasados">Os atrasados (+ parcelas, se quiser)</option>
            </select>
          )}</Field>
          {caso.base === "atrasados" && (
            <Field label="+ primeiras parcelas mensais">{(id) => <input id={id} className="input" type="number" min={0} max={36} value={caso.parcelas} onChange={(e) => setK({ parcelas: Math.min(36, Math.max(0, Math.round(Number(e.target.value) || 0))) })} />}</Field>
          )}
          <Field label="Cidade">{(id) => <input id={id} className="input" value={caso.cidade} onChange={(e) => setK({ cidade: e.target.value })} />}</Field>
          <Field label="Data dos documentos">{(id) => <input id={id} className="input" type="date" value={caso.data} onChange={(e) => setK({ data: e.target.value })} />}</Field>
        </div>
        <div>
          <p className="label">Advogados na procuração</p>
          <div className="flex flex-wrap gap-4">
            {escritorio.advogados.map((a) => (
              <label key={a.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={caso.advogadoIds.includes(a.id)} onChange={(e) => setK({ advogadoIds: e.target.checked ? [...caso.advogadoIds, a.id] : caso.advogadoIds.filter((x) => x !== a.id) })} />
                {a.nome} <span className="muted">({a.oab})</span>
              </label>
            ))}
          </div>
        </div>
      </fieldset>

      {/* Escritório */}
      <div className="rounded-lg border border-line dark:border-white/10">
        <button type="button" className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold" aria-expanded={abrirEscritorio} onClick={() => setAbrirEscritorio((v) => !v)}>
          <span>3. Dados do escritório (usados no contrato){!escritorio.contratadoCpf || !escritorio.banco ? <span className="ml-2 font-normal text-amber-700 dark:text-amber-400">· falta completar</span> : null}</span>
          <ChevronDown size={16} className={abrirEscritorio ? "rotate-180" : ""} />
        </button>
        {abrirEscritorio && (
          <div className="space-y-4 border-t border-line px-4 py-4 dark:border-white/10">
            {!canAdmin && <p className="muted text-xs">Só quem administra o escritório pode alterar estes dados.</p>}
            <fieldset disabled={!canAdmin} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Quem assina como CONTRATADO">{(id) => (
                  <select id={id} className="input" value={escritorio.contratadoId} onChange={(e) => setEsc({ contratadoId: e.target.value })}>
                    {escritorio.advogados.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
                  </select>
                )}</Field>
                <Field label="RG de quem contrata">{(id) => <input id={id} className="input" value={escritorio.contratadoRg} onChange={(e) => setEsc({ contratadoRg: e.target.value })} />}</Field>
                <Field label="CPF de quem contrata">{(id) => <input id={id} className="input" value={escritorio.contratadoCpf} onChange={(e) => setEsc({ contratadoCpf: e.target.value })} />}</Field>
                <Field label="Endereço do escritório">{(id) => <input id={id} className="input" value={escritorio.endereco} onChange={(e) => setEsc({ endereco: e.target.value })} />}</Field>
                <Field label="Conta para pagamento dos honorários" className="sm:col-span-2 lg:col-span-4">{(id) => <input id={id} className="input" value={escritorio.banco} placeholder="Agência 0001, Conta Corrente 0000000-0, Banco, PIX: (61) 90000-0000" onChange={(e) => setEsc({ banco: e.target.value })} />}</Field>
              </div>
              <div className="space-y-3">
                {escritorio.advogados.map((a) => (
                  <div key={a.id} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                    <Field label="Advogado(a)" className="lg:col-span-2">{(id) => <input id={id} className="input" value={a.nome} onChange={(e) => setAdv(a.id, { nome: e.target.value })} />}</Field>
                    <Field label="Gênero">{(id) => <select id={id} className="input" value={a.sexo} onChange={(e) => setAdv(a.id, { sexo: e.target.value as Sexo })}><option value="F">Feminino</option><option value="M">Masculino</option></select>}</Field>
                    <Field label="OAB">{(id) => <input id={id} className="input" value={a.oab} onChange={(e) => setAdv(a.id, { oab: e.target.value })} />}</Field>
                    <Field label="Telefone">{(id) => <input id={id} className="input" value={a.telefone} onChange={(e) => setAdv(a.id, { telefone: e.target.value })} />}</Field>
                    <Field label="E-mail">{(id) => <input id={id} className="input" value={a.email} onChange={(e) => setAdv(a.id, { email: e.target.value })} />}</Field>
                  </div>
                ))}
              </div>
            </fieldset>
          </div>
        )}
      </div>

      {/* Gerar */}
      <div className="space-y-3">
        <p className="text-sm font-semibold">4. Gerar</p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {docs.map((d) => (
            <div key={d.arquivo} className="flex flex-col gap-2 rounded-lg border border-line p-3 dark:border-white/10">
              <p className="flex items-center gap-2 font-medium"><FileText size={16} className="text-primary" /> {d.nome}</p>
              {d.faltando.length > 0
                ? <p className="text-xs text-amber-700 dark:text-amber-400">Falta: {d.faltando.join(", ")}. Sai em branco (____) para completar à mão.</p>
                : <p className="text-xs text-emerald-700 dark:text-emerald-400">Pronto para gerar.</p>}
              <div className="mt-auto flex flex-wrap gap-2">
                <ProgressButton busy={busy === d.arquivo} disabled={!!busy} expectedMs={1200} onClick={() => gerar([d])} busyLabel="Gerando…"><Download size={16} /> Gerar</ProgressButton>
                <button className="btn" aria-pressed={preview === d.arquivo} onClick={() => setPreview((v) => (v === d.arquivo ? "" : d.arquivo))}><Eye size={16} /> Ver texto</button>
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <ProgressButton busy={busy === "todos"} disabled={!!busy} progress={feitos / 3} onClick={() => gerar(docs)} busyLabel={`Gerando ${Math.min(feitos + 1, 3)} de 3…`}><Download size={16} /> Gerar os 3 documentos</ProgressButton>
          <button className="btn" onClick={() => salvar()}><Save size={16} /> Salvar dados</button>
          {kits.some((k) => k.id === kitId) && <HoldButton className="btn text-red-600" onConfirm={() => { remove("kits", kitId); novo(); showToast("Dados excluídos"); }}><Trash2 size={16} /> Excluir dados salvos</HoldButton>}
        </div>
        {preview && (
          <div className="max-h-[480px] overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-white p-5 font-serif text-[14px] leading-relaxed text-gray-900 dark:border-white/10">
            {textoDoDoc(docs.find((d) => d.arquivo === preview)!)}
          </div>
        )}
      </div>
    </section>
  );
}

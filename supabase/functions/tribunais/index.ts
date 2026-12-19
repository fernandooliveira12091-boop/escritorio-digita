// Função "tribunais" (Supabase Edge Function).
// - DJEN (Comunica PJe/CNJ): busca publicações pela OAB monitorada e grava como intimações.
//   Processo que ainda não existe no sistema é cadastrado para revisão.
// - DataJud (API Pública do CNJ): busca classe, órgão julgador e movimentações pelo número do processo.
// Chamadas:
//   pelo sistema (usuário logado):  { action: "djen" | "datajud" | "sync", workspaceId, processIds? }
//   pelo agendamento diário (pg_cron): { action: "cron" } com o cabeçalho x-cron-secret
import { createClient } from "npm:@supabase/supabase-js@2.117.3";
import { tarefasDaIntimacao } from "../_shared/prazos.ts";
import { sendPush } from "../_shared/push.ts";
import { classifyAction, ensureUnclassified, UNCLASSIFIED_TYPE_ID, type Classification } from "../_shared/actionType.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";
// Chave pública divulgada pelo CNJ na wiki do DataJud. Se o CNJ trocar, cadastre a nova no secret DATAJUD_API_KEY.
const DATAJUD_KEY = Deno.env.get("DATAJUD_API_KEY") ?? "cDZHYzlZa0JadVREZDJCendQbXY6SkJlTzNjLV9TRENyQk1RdnFKZGRQdw==";
const DJEN_URL = "https://comunicaapi.pje.jus.br/api/v1/comunicacao";
const DATAJUD_URL = "https://api-publica.datajud.cnj.jus.br";

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const nowIso = () => new Date().toISOString();
const digits = (s: string) => (s ?? "").replace(/\D/g, "");
const ymd = (d: Date) => d.toISOString().slice(0, 10);

// ---------- registros do sistema (tabela records) ----------
type Doc = Record<string, any> & { id: string };

async function getCollection(ws: string, collection: string): Promise<Doc[]> {
  const out: Doc[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from("records").select("data").eq("workspace_id", ws).eq("collection", collection).range(from, from + 999);
    if (error) throw error;
    out.push(...(data ?? []).map((r) => r.data as Doc));
    if (!data || data.length < 1000) break;
  }
  return out;
}

async function getSettings(ws: string): Promise<Doc | null> {
  const { data } = await admin.from("records").select("data").eq("workspace_id", ws).eq("collection", "settings").eq("id", "main").maybeSingle();
  return (data?.data as Doc) ?? null;
}

async function putRecords(ws: string, collection: string, items: Doc[]) {
  for (let i = 0; i < items.length; i += 200) {
    const rows = items.slice(i, i + 200).map((d) => ({ workspace_id: ws, collection, id: d.id, data: d, client_id: "servidor-tribunais", updated_at: nowIso() }));
    const { error } = await admin.from("records").upsert(rows);
    if (error) throw error;
  }
}

// ---------- número CNJ e tribunal ----------
export function maskCNJ(n: string) {
  const d = digits(n);
  if (d.length !== 20) return n;
  return `${d.slice(0, 7)}-${d.slice(7, 9)}.${d.slice(9, 13)}.${d.slice(13, 14)}.${d.slice(14, 16)}.${d.slice(16)}`;
}

const TJ = ["", "tjac", "tjal", "tjap", "tjam", "tjba", "tjce", "tjdft", "tjes", "tjgo", "tjma", "tjmt", "tjms", "tjmg", "tjpa", "tjpb", "tjpr", "tjpe", "tjpi", "tjrj", "tjrn", "tjrs", "tjro", "tjrr", "tjsc", "tjse", "tjsp", "tjto"];
/** Endereço do DataJud para o tribunal do processo, lido do próprio número CNJ (J.TR). */
export function datajudAlias(number: string): string | null {
  const d = digits(number);
  if (d.length !== 20) return null;
  const j = d[13];
  const tr = Number(d.slice(14, 16));
  if (j === "8" && TJ[tr]) return `api_publica_${TJ[tr]}`;
  if (j === "4" && tr >= 1 && tr <= 6) return `api_publica_trf${tr}`;
  if (j === "5" && tr >= 1 && tr <= 24) return `api_publica_trt${tr}`;
  if (j === "6" && tr >= 1) return `api_publica_tre-${["", "ac", "al", "ap", "am", "ba", "ce", "dft", "es", "go", "ma", "mt", "ms", "mg", "pa", "pb", "pr", "pe", "pi", "rj", "rn", "rs", "ro", "rr", "sc", "se", "sp", "to"][tr]}`;
  return null;
}

const stripHtml = (s: string) =>
  (s ?? "")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n\n").trim()
    .slice(0, 20000);

// ---------- DJEN ----------
/** Partes da comunicação (campo destinatarios: nome e polo A = ativo, P = passivo). */
function partiesOf(it: any): string {
  const list: { nome?: string; polo?: string }[] = it.destinatarios ?? [];
  const names = (polo: string) => list.filter((d) => d.polo === polo && d.nome).map((d) => d.nome!.trim());
  const ativo = names("A"), passivo = names("P"), outros = list.filter((d) => d.polo !== "A" && d.polo !== "P" && d.nome).map((d) => d.nome!.trim());
  const side = (l: string[]) => (l.length > 2 ? `${l.slice(0, 2).join(", ")} e outros` : l.join(", "));
  if (ativo.length && passivo.length) return `${side(ativo)} x ${side(passivo)}`;
  return side([...ativo, ...passivo, ...outros]);
}
/**
 * Busca as publicações de uma OAB entre duas datas. O período é dividido em janelas
 * de 30 dias, e cada janela é paginada até completar o total ("count") que a API informa.
 */
async function fetchDjen(oab: string, uf: string, from: string, to: string) {
  const items: any[] = [];
  const end = new Date(`${to}T12:00:00Z`);
  for (let winStart = new Date(`${from}T12:00:00Z`); winStart <= end; winStart = new Date(winStart.getTime() + 30 * 864e5)) {
    const winEnd = new Date(Math.min(winStart.getTime() + 29 * 864e5, end.getTime()));
    let got = 0, retries = 0;
    for (let page = 1; page <= 50; page++) {
      const url = new URL(DJEN_URL);
      url.search = new URLSearchParams({
        numeroOab: oab, ufOab: uf, dataDisponibilizacaoInicio: ymd(winStart), dataDisponibilizacaoFim: ymd(winEnd), pagina: String(page), itensPorPagina: "100",
      }).toString();
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (res.status === 429 && retries < 3) { retries++; await sleep(5000 * retries); page--; continue; }
      if (!res.ok) throw new Error(`DJEN respondeu ${res.status}`);
      const body = await res.json();
      const list = body.items ?? body.content ?? body.data ?? [];
      items.push(...list);
      got += list.length;
      const total = Number(body.count ?? 0);
      // Para quando a página vem vazia ou quando já veio tudo o que a API diz ter.
      if (!list.length || (total ? got >= total : list.length < 100)) break;
      await sleep(400);
    }
    await sleep(300);
  }
  return items;
}

async function syncDjen(ws: string, days = 30, full = false) {
  const [terms, intimations, processes, users, settings] = await Promise.all([
    getCollection(ws, "monitoredTerms"), getCollection(ws, "intimations"), getCollection(ws, "processes"),
    getCollection(ws, "users"), getSettings(ws),
  ]);
  const known = new Set(intimations.map((i) => i.id));
  const byNumber = new Map(processes.filter((p) => p.number).map((p) => [digits(p.number), p]));
  const owner = users.find((u) => u.role === "Gestor" && u.active !== false) ?? users[0];
  const funnels: any[] = settings?.funnels ?? [];
  const judicial = funnels.find((f) => f.name === "Judicial") ?? funnels[0];
  // Tipo de ação: decidido por processo, pela classe/assunto/partes/órgão da publicação (ver _shared/actionType.ts).
  // Antes usava sempre o primeiro grupo e o primeiro tipo da tabela ("Reparação de danos (trânsito)").
  const table = ensureUnclassified(settings?.actionGroups ?? [], settings?.actionTypes ?? []);
  let usedUnclassified = false;
  const classify = (it: any, partiesList: { nome: string; polo?: string }[], extraTexts: string[] = []): Classification => {
    const c = classifyAction({
      className: it.nomeClasse, orgao: it.nomeOrgao, court: it.siglaTribunal, parties: partiesList,
      texts: [stripHtml(it.texto ?? ""), ...extraTexts],
    }, table.actionGroups, table.actionTypes);
    if (c.typeId === UNCLASSIFIED_TYPE_ID) usedUnclassified = true;
    return c;
  };
  const typeLabel = (c: Classification) => table.actionTypes.find((t: any) => t.id === c.typeId)?.name ?? "A classificar";

  const newIntimations: Doc[] = [];
  const touched = new Map<string, Doc>(); // processos e intimações já existentes que ganharam as partes
  const intimationById = new Map(intimations.map((i) => [i.id, i]));
  const backfill = (it: any, id: string) => {
    const list = (it.destinatarios ?? []).filter((d: any) => d?.nome).map((d: any) => ({ nome: String(d.nome).trim(), polo: d.polo ?? "" }));
    if (!list.length) return;
    const parties = partiesOf(it);
    const old = intimationById.get(id);
    if (old && !old.partesList?.length) touched.set(`i:${id}`, { ...old, partes: old.partes || parties, partesList: list });
    const proc = byNumber.get(digits(String(it.numeroprocessocommascara ?? it.numero_processo ?? "")));
    if (proc && !proc.contactIds?.length && !proc.partiesList?.length) {
      const next = { ...proc, parties: proc.parties || parties, partiesList: list };
      byNumber.set(digits(proc.number), next);
      touched.set(`p:${proc.id}`, next);
    }
  };
  const newProcesses: Doc[] = [];
  const updatedTerms: Doc[] = [];
  const summary: { oab: string; found: number; novas: number; error?: string }[] = [];
  const today = new Date();

  for (const term of terms.filter((t) => t.kind === "OAB" && t.oabNumber && t.oabUf)) {
    // Repete os 2 últimos dias da busca anterior, para não perder publicações tardias.
    // Busca de histórico (full) ignora a última busca e volta "days" dias.
    const start = term.lastSyncAt && !full ? new Date(new Date(term.lastSyncAt).getTime() - 2 * 864e5) : new Date(today.getTime() - days * 864e5);
    try {
      const items = await fetchDjen(digits(term.oabNumber), String(term.oabUf).toUpperCase(), ymd(start), ymd(today));
      let novas = 0;
      for (const it of items) {
        const id = `djen_${it.id ?? it.hash}`;
        if (known.has(id)) {
          // Já recebida: aproveita para completar as partes de processos e intimações antigos.
          backfill(it, id);
          continue;
        }
        // Comunicação cancelada pelo tribunal não entra.
        if (it.ativo === false || it.data_cancelamento) continue;
        known.add(id);
        const parties = partiesOf(it);
        const partiesList = (it.destinatarios ?? []).filter((d: any) => d?.nome).map((d: any) => ({ nome: String(d.nome).trim(), polo: d.polo ?? "" }));
        const raw = it.numeroprocessocommascara ?? it.numero_processo ?? it.numeroProcesso ?? "";
        const number = maskCNJ(String(raw));
        let proc = byNumber.get(digits(number));
        if (proc && proc.typeReview) {
          // Processo ainda "A classificar": a publicação nova pode trazer a pista que faltava.
          const texts = intimations.filter((i) => i.processId === proc!.id).map((i) => String(i.text ?? "")).slice(-5);
          const c = classify(it, proc.partiesList?.length ? proc.partiesList : partiesList, texts);
          if (c.sure) {
            proc = {
              ...proc, actionGroupId: c.groupId, actionTypeId: c.typeId, typeReview: false, typeReason: c.reason,
              history: [...(proc.history ?? []), { id: `h_tipo_${Date.now()}`, date: nowIso(), text: `Tipo de ação classificado: ${typeLabel(c)} (${c.reason})` }],
            };
            byNumber.set(digits(number), proc);
            touched.set(`p:${proc.id}`, proc);
          }
        }
        if (!proc && digits(number).length === 20 && judicial) {
          const c = classify(it, partiesList);
          proc = {
            id: `pr_djen_${digits(number)}`, number, contactIds: [], opposingParty: "", actionGroupId: c.groupId, actionTypeId: c.typeId,
            typeReview: !c.sure, typeReason: c.reason,
            funnelId: judicial.id, stageId: judicial.stages?.[0]?.id ?? "", responsibleId: owner?.id ?? "", court: it.siglaTribunal ?? "", value: 0,
            status: "ativo", createdAt: nowIso(), movements: [], documents: [], unreadHistory: true, needsReview: true,
            className: it.nomeClasse ?? undefined, orgao: it.nomeOrgao ?? undefined,
            parties: parties || undefined,
            partiesList: partiesList.length ? partiesList : undefined,
            history: [{ id: `h_${Date.now()}_${novas}`, date: nowIso(), text: `Cadastrado automaticamente a partir de publicação no DJEN (OAB ${term.oabUf} ${term.oabNumber})${parties ? `. Partes: ${parties}` : ""}. Tipo de ação: ${typeLabel(c)}${c.sure ? "" : " (revisar)"} – ${c.reason}` }],
          };
          byNumber.set(digits(number), proc);
          newProcesses.push(proc);
        }
        const published = it.data_disponibilizacao ?? it.dataDisponibilizacao ?? ymd(today);
        newIntimations.push({
          id, processId: proc?.id, number, court: it.siglaTribunal ?? "", publishedAt: new Date(`${String(published).slice(0, 10)}T12:00:00-03:00`).toISOString(),
          text: stripHtml(it.texto ?? ""), responsibleId: proc?.responsibleId ?? owner?.id, status: "nova", source: "djen",
          oab: `${term.oabUf} ${term.oabNumber}`, orgao: it.nomeOrgao ?? "", link: it.link ?? "", partes: parties, partesList: partiesList,
          tipo: [it.tipoComunicacao, it.tipoDocumento].filter(Boolean).join(" · "), className: it.nomeClasse ?? "",
        });
        novas++;
      }
      updatedTerms.push({ ...term, lastSyncAt: nowIso(), lastCount: novas, lastError: null });
      summary.push({ oab: `${term.oabUf} ${term.oabNumber}`, found: items.length, novas });
    } catch (e) {
      updatedTerms.push({ ...term, lastError: (e as Error).message, lastErrorAt: nowIso() });
      summary.push({ oab: `${term.oabUf} ${term.oabNumber}`, found: 0, novas: 0, error: (e as Error).message });
    }
  }

  // "A classificar" precisa existir na tabela de Tipos de ação para aparecer nas telas e filtros.
  if (usedUnclassified && table.changed && settings) {
    await putRecords(ws, "settings", [{ ...settings, id: "main", actionGroups: table.actionGroups, actionTypes: table.actionTypes }]);
  }
  await putRecords(ws, "processes", [...newProcesses, ...[...touched].filter(([k]) => k.startsWith("p:")).map(([, v]) => v)]);
  await putRecords(ws, "intimations", [...touched].filter(([k]) => k.startsWith("i:")).map(([, v]) => v));
  // Prazo automático: cada intimação nova vira uma tarefa de prazo (ou "Conferir prazo") e, se houver, de audiência.
  const prazoTasks: Doc[] = [];
  let prazosSeguros = 0;
  for (const intim of newIntimations) {
    const proc = intim.processId ? (byNumber.get(digits(intim.number)) ?? processes.find((p) => p.id === intim.processId)) : undefined;
    const { tarefas, resumo } = tarefasDaIntimacao(
      { id: intim.id, text: intim.text, publishedAt: intim.publishedAt, court: intim.court, number: intim.number, processId: intim.processId },
      { responsibleId: proc?.responsibleId ?? owner?.id, contactId: proc?.contactIds?.[0], taskTypes: settings?.taskTypes ?? [], now: nowIso() },
    );
    intim.prazo = resumo;
    if (resumo.seguro) prazosSeguros++;
    prazoTasks.push(...tarefas);
  }
  await putRecords(ws, "intimations", newIntimations);
  await putRecords(ws, "tasks", prazoTasks);
  await putRecords(ws, "monitoredTerms", updatedTerms);
  if (newIntimations.length) {
    await putRecords(ws, "notifications", [{
      id: `n_djen_${Date.now()}`, title: `${newIntimations.length} nova(s) intimação(ões) no DJEN${newProcesses.length ? `, ${newProcesses.length} processo(s) novo(s) para revisar` : ""}. Prazos: ${prazosSeguros} calculado(s)${newIntimations.length - prazosSeguros ? `, ${newIntimations.length - prazosSeguros} para conferir` : ""} — veja em Atividades`,
      createdAt: nowIso(), read: false, link: "/intimacoes",
    }]);
    // Aviso no celular de quem ativou (só a contagem: nada de nomes ou números de processo).
    try {
      await sendPush(admin, ws, "intimacoes", {
        title: newIntimations.length === 1 ? "Nova intimação" : `${newIntimations.length} novas intimações`,
        body: `Publicada(s) no DJEN${prazosSeguros ? `, ${prazosSeguros} prazo(s) já calculado(s)` : ""}. Confira em Intimações.`,
        url: "#/intimacoes", tag: "djen",
      });
    } catch (e) { console.error("push:", (e as Error).message); }
  }
  return { intimacoes: newIntimations.length, processosNovos: newProcesses.length, partesCompletadas: [...touched.keys()].filter((k) => k.startsWith("p:")).length, oabs: summary, processIds: newProcesses.map((p) => p.id) };
}

// ---------- DataJud ----------
const parseDataHora = (s: string) => {
  if (/^\d{14}$/.test(s)) return new Date(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T${s.slice(8, 10)}:${s.slice(10, 12)}:${s.slice(12, 14)}-03:00`).toISOString();
  const d = new Date(s);
  return isNaN(d.getTime()) ? nowIso() : d.toISOString();
};

async function fetchDatajud(number: string) {
  const alias = datajudAlias(number);
  if (!alias) return { hits: [], alias: null };
  const res = await fetch(`${DATAJUD_URL}/${alias}/_search`, {
    method: "POST",
    headers: { Authorization: `APIKey ${DATAJUD_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: { match: { numeroProcesso: digits(number) } }, size: 10 }),
  });
  if (res.status === 429) throw new Error("DataJud limitou as consultas. Tente mais tarde.");
  if (!res.ok) throw new Error(`DataJud respondeu ${res.status}`);
  const body = await res.json();
  return { hits: (body.hits?.hits ?? []).map((h: any) => h._source), alias };
}

async function syncDatajud(ws: string, opts: { processIds?: string[]; limit?: number }) {
  const [processes, settings] = await Promise.all([getCollection(ws, "processes"), getSettings(ws)]);
  const table = ensureUnclassified(settings?.actionGroups ?? [], settings?.actionTypes ?? []);
  let list = processes.filter((p) => p.status !== "arquivado" && datajudAlias(p.number ?? ""));
  if (opts.processIds?.length) list = processes.filter((p) => opts.processIds!.includes(p.id) && datajudAlias(p.number ?? ""));
  // Primeiro os nunca consultados, depois os consultados há mais tempo.
  list.sort((a, b) => (a.capturedAt ?? "").localeCompare(b.capturedAt ?? ""));
  list = list.slice(0, opts.limit ?? 40);

  const updated: Doc[] = [];
  const result = { consultados: 0, atualizados: 0, naoEncontrados: [] as string[], erros: [] as string[] };
  for (const p of list) {
    try {
      const { hits } = await fetchDatajud(p.number);
      result.consultados++;
      if (!hits.length) {
        result.naoEncontrados.push(p.number);
        updated.push({ ...p, capturedAt: nowIso(), datajudFound: false });
        continue;
      }
      const seen = new Set<string>();
      const fromDatajud: Doc[] = [];
      for (const h of hits) {
        for (const m of h.movimentos ?? []) {
          const date = parseDataHora(m.dataHora ?? "");
          const key = `${m.codigo}_${date}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const extra = (m.complementosTabelados ?? []).map((c: any) => c.nome ?? c.descricao).filter(Boolean).join("; ");
          fromDatajud.push({ id: `dj_${key}`, date, text: `${m.nome ?? "Movimentação"}${extra ? ` (${extra})` : ""}`, source: "datajud" });
        }
      }
      const manual = (p.movements ?? []).filter((m: Doc) => !String(m.id).startsWith("dj_"));
      const before = (p.movements ?? []).filter((m: Doc) => String(m.id).startsWith("dj_")).length;
      const first = hits[0];
      const next: Doc = {
        ...p,
        movements: [...manual, ...fromDatajud].sort((a, b) => a.date.localeCompare(b.date)),
        capturedAt: nowIso(),
        datajudFound: true,
        court: p.court || first.tribunal || "",
        className: first.classe?.nome ?? p.className,
        orgao: first.orgaoJulgador?.nome ?? p.orgao,
        subjects: (first.assuntos ?? []).flat().map((a: any) => a?.nome).filter(Boolean),
        filedAt: p.filedAt ?? (first.dataAjuizamento ? parseDataHora(first.dataAjuizamento) : undefined),
      };
      // Processo "A classificar": os assuntos do DataJud costumam resolver (ex.: "Auxílio-Doença Previdenciário").
      if (p.typeReview) {
        const c = classifyAction({ className: next.className, subjects: next.subjects, orgao: next.orgao, court: next.court, parties: p.partiesList, partiesText: p.parties }, table.actionGroups, table.actionTypes);
        if (c.sure) {
          next.actionGroupId = c.groupId;
          next.actionTypeId = c.typeId;
          next.typeReview = false;
          next.typeReason = c.reason;
          next.history = [...(next.history ?? p.history ?? []), { id: `h_tipo_${Date.now()}`, date: nowIso(), text: `Tipo de ação classificado pelo DataJud: ${table.actionTypes.find((t: any) => t.id === c.typeId)?.name} (${c.reason})` }];
          next.unreadHistory = true;
        }
      }
      if (fromDatajud.length > before) {
        next.unreadHistory = true;
        next.history = [...(next.history ?? p.history ?? []), { id: `h_dj_${Date.now()}`, date: nowIso(), text: `${fromDatajud.length - before} andamento(s) novo(s) pelo DataJud` }];
        result.atualizados++;
      }
      updated.push(next);
    } catch (e) {
      result.erros.push(`${p.number}: ${(e as Error).message}`);
    }
    await sleep(250);
  }
  await putRecords(ws, "processes", updated);
  return result;
}

// ---------- entrada ----------
async function isMember(userId: string, ws: string) {
  const { data } = await admin.from("members").select("user_id").eq("workspace_id", ws).eq("user_id", userId).maybeSingle();
  return !!data;
}

// ---------- busca automática ao entrar no sistema ----------
const AUTO_MIN_INTERVAL_MIN = 15; // não repete se alguém buscou há pouco (colega que acabou de entrar)
const AUTO_LOCK_MIN = 3; // duas pessoas entrando juntas: só uma busca roda

/** Chamada por quem acabou de entrar. Busca no DJEN só o que é novo desde a última busca. */
async function autoDjen(ws: string): Promise<{ skipped?: string; lastSyncAt?: string; djen?: Awaited<ReturnType<typeof syncDjen>> }> {
  const terms = (await getCollection(ws, "monitoredTerms")).filter((t) => t.kind === "OAB" && t.oabNumber && t.oabUf);
  if (!terms.length) return { skipped: "sem-oab" };
  const last = terms.map((t) => t.lastSyncAt).filter(Boolean).sort().at(-1) as string | undefined;
  if (last && Date.now() - new Date(last).getTime() < AUTO_MIN_INTERVAL_MIN * 60e3) return { skipped: "recente", lastSyncAt: last };

  if (!(await acquireLock(ws, "djen"))) return { skipped: "em-andamento", lastSyncAt: last };
  try {
    return { djen: await syncDjen(ws, 30) };
  } finally {
    await releaseLock(ws, "djen");
  }
}

/** Trava atômica: só uma busca por vez. O banco só insere se a linha não existir (ON CONFLICT DO NOTHING). */
async function acquireLock(ws: string, name: string, retry = true): Promise<boolean> {
  const row = { workspace_id: ws, collection: "_locks", id: name, data: { id: name, at: nowIso() }, client_id: "servidor-tribunais", updated_at: nowIso() };
  const { data, error } = await admin.from("records").upsert(row, { onConflict: "workspace_id,collection,id", ignoreDuplicates: true }).select("id");
  if (error) throw error;
  if (data?.length) return true;
  // Trava de uma busca que foi interrompida no meio: expira depois de alguns minutos.
  const { data: cur } = await admin.from("records").select("data").eq("workspace_id", ws).eq("collection", "_locks").eq("id", name).maybeSingle();
  const at = (cur?.data as Doc | undefined)?.at as string | undefined;
  if (retry && (!at || Date.now() - new Date(at).getTime() > AUTO_LOCK_MIN * 60e3)) {
    await releaseLock(ws, name);
    return acquireLock(ws, name, false);
  }
  return false;
}

async function releaseLock(ws: string, name: string) {
  await admin.from("records").delete().eq("workspace_id", ws).eq("collection", "_locks").eq("id", name);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));

    if (body.action === "cron") {
      if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return json({ error: "não autorizado" }, 401);
      const { data: wss } = await admin.from("workspaces").select("id");
      const out: Record<string, unknown> = {};
      for (const w of wss ?? []) {
        // Mesma trava da busca ao entrar: se alguém estiver buscando agora, não repete.
        let djen: unknown = { skipped: "em-andamento" };
        if (await acquireLock(w.id, "djen")) {
          try { djen = await syncDjen(w.id, 7); } finally { await releaseLock(w.id, "djen"); }
        }
        const datajud = await syncDatajud(w.id, { limit: 60 });
        out[w.id] = { djen, datajud };
      }
      return json(out);
    }

    const jwt = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    const { data: auth } = await admin.auth.getUser(jwt);
    if (!auth?.user) return json({ error: "Entre no sistema para buscar nos tribunais." }, 401);
    const ws = String(body.workspaceId ?? "");
    if (!ws || !(await isMember(auth.user.id, ws))) return json({ error: "Sem acesso a este escritório." }, 403);

    const days = Math.min(365, Math.max(1, Number(body.days) || 30));
    const full = body.full === true;
    if (body.action === "auto") return json(await autoDjen(ws));
    if (body.action === "djen") return json({ djen: await syncDjen(ws, days, full) });
    if (body.action === "datajud") return json({ datajud: await syncDatajud(ws, { processIds: body.processIds, limit: body.processIds?.length ? 20 : 40 }) });
    if (body.action === "sync") {
      const djen = await syncDjen(ws, days, full);
      const datajud = await syncDatajud(ws, { limit: 30 });
      return json({ djen, datajud });
    }
    return json({ error: "ação desconhecida" }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});

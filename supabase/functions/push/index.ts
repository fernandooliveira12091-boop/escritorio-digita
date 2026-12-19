// Função "push" (Supabase Edge Function): notificações no celular e no computador.
//   { action: "chave" }                     chave pública para o aparelho se inscrever (sem login)
//   { action: "testar", workspaceId }       envia um aviso de teste para os aparelhos de quem está logado
//   { action: "cron" } + x-cron-secret      a cada 10 min (pg_cron): prazos fatais do dia e lembretes de compromissos
// Sigilo: os avisos nunca levam nome de cliente, parte, título da tarefa ou número de processo.
import { createClient } from "npm:@supabase/supabase-js@2.117.3";
import { onlyOnce, sendPush, vapid } from "../_shared/push.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "http://localhost", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "-", { auth: { persistSession: false } });
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";
const TZ = "America/Sao_Paulo";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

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

const dia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const hora = (d: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(d);
const horaDoDia = (d: Date) => Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }).format(d));
const OFFSET_MIN: Record<string, number> = { "15min": 15, "1h": 60, "1d": 1440 };
const JANELA_MIN = 20; // o agendamento roda a cada 10 min; a janela cobre um atraso eventual

export interface Aviso { kind: "compromissos" | "prazos"; key: string; authIds: string[]; payload: { title: string; body: string; url: string; tag: string } }

/** Decide quais lembretes enviar agora (função pura, testável). */
export function planejar(ws: string, tasks: Doc[], users: Doc[], settings: Doc | undefined, now: Date): Aviso[] {
  const authOf = new Map(users.filter((u) => u.authId && u.active !== false).map((u) => [u.id, u.authId as string]));
  const tipos = new Map(((settings?.taskTypes ?? []) as { id: string; name: string }[]).map((t) => [t.id, t.name]));
  const pend = tasks.filter((t) => t.status !== "concluida");
  const avisos: Aviso[] = [];

  // 1. Compromissos com lembrete (15 min, 1 h ou 1 dia antes).
  for (const t of pend) {
    const off = OFFSET_MIN[t.reminder]; const quando = new Date(t.date);
    if (!off || isNaN(quando.getTime())) continue;
    const avisar = quando.getTime() - off * 60_000;
    if (now.getTime() < avisar || now.getTime() - avisar > JANELA_MIN * 60_000) continue;
    const quem = [...new Set((t.responsibleIds ?? []).map((id: string) => authOf.get(id)).filter(Boolean))] as string[];
    if (!quem.length) continue;
    const tipo = tipos.get(t.typeId) ?? "Compromisso";
    const amanha = dia(quando) !== dia(now);
    avisos.push({
      kind: "compromissos", key: `c:${ws}:${t.id}:${t.date}:${t.reminder}`, authIds: quem,
      payload: { title: "Lembrete de compromisso", body: `${tipo} ${amanha ? "amanhã" : "hoje"} às ${hora(quando)}.`, url: "#/agenda", tag: `c${t.id}` },
    });
  }

  // 2. Prazos fatais: um resumo por pessoa, uma vez por dia, a partir das 8h (até as 20h).
  const h = horaDoDia(now);
  if (h >= 8 && h < 20) {
    const hoje = dia(now); const amanha = dia(new Date(now.getTime() + 86_400_000));
    const conta = new Map<string, { hoje: number; amanha: number }>();
    for (const t of pend) {
      if (!t.deadline) continue;
      const d = dia(new Date(t.deadline));
      if (d !== hoje && d !== amanha) continue;
      for (const a of new Set((t.responsibleIds ?? []).map((id: string) => authOf.get(id)).filter(Boolean) as string[])) {
        const c = conta.get(a) ?? { hoje: 0, amanha: 0 };
        if (d === hoje) c.hoje++; else c.amanha++;
        conta.set(a, c);
      }
    }
    for (const [a, c] of conta) {
      const partes = [c.hoje ? `${c.hoje} vence(m) hoje` : "", c.amanha ? `${c.amanha} vence(m) amanhã` : ""].filter(Boolean);
      avisos.push({
        kind: "prazos", key: `p:${ws}:${a}:${hoje}`, authIds: [a],
        payload: { title: c.hoje ? "Prazo fatal hoje" : "Prazo fatal amanhã", body: `${partes.join(" e ")}. Confira em Atividades.`, url: "#/atividades", tag: "prazos" },
      });
    }
  }
  return avisos;
}

async function lembretes(ws: string, now = new Date()) {
  const [tasks, users, settingsRows] = await Promise.all([getCollection(ws, "tasks"), getCollection(ws, "users"), getCollection(ws, "settings")]);
  const out = { compromissos: 0, prazos: 0 };
  for (const a of planejar(ws, tasks, users, settingsRows[0], now)) {
    if (!(await onlyOnce(admin, a.key))) continue;
    out[a.kind] += (await sendPush(admin, ws, a.kind, a.payload, a.authIds)).enviados;
  }
  return out;
}

if (import.meta.main) Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === "chave") return json({ publicKey: (await vapid(admin)).publicKey });

    if (body.action === "cron") {
      if (!CRON_SECRET || req.headers.get("x-cron-secret") !== CRON_SECRET) return json({ error: "não autorizado" }, 401);
      const { data: subs } = await admin.from("push_subscriptions").select("workspace_id");
      const out: Record<string, unknown> = {};
      for (const ws of new Set((subs ?? []).map((s) => s.workspace_id as string))) {
        try { out[ws] = await lembretes(ws); } catch (e) { out[ws] = { erro: (e as Error).message }; }
      }
      await admin.from("push_sent").delete().lt("sent_at", new Date(Date.now() - 40 * 86_400_000).toISOString());
      return json(out);
    }

    const jwt = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    const { data: auth } = await admin.auth.getUser(jwt);
    if (!auth?.user) return json({ error: "Entre no sistema para usar as notificações." }, 401);
    const ws = String(body.workspaceId ?? "");
    const { data: member } = await admin.from("members").select("user_id").eq("workspace_id", ws).eq("user_id", auth.user.id).maybeSingle();
    if (!ws || !member) return json({ error: "Sem acesso a este escritório." }, 403);

    if (body.action === "testar") {
      const r = await sendPush(admin, ws, "teste", { title: "Escritório Digital", body: "Notificações ativadas neste aparelho.", url: "#/home", tag: "teste" }, [auth.user.id]);
      return json(r);
    }
    return json({ error: "ação desconhecida" }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});

// Envio de notificações push (Web Push com chaves VAPID), usado pelas funções "push" e "tribunais".
// Sigilo: o texto do aviso aparece na tela bloqueada, então nunca leva nome de cliente, parte ou número de processo.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2.117.3";
import { ApplicationServer, exportApplicationServerKey, exportVapidKeys, generateVapidKeys, importVapidKeys, PushMessageError, Urgency } from "jsr:@negrel/webpush@0.5.0";

export type PushKind = "intimacoes" | "prazos" | "compromissos" | "teste";
export interface PushPayload { title: string; body: string; url: string; tag?: string }

const SITE = Deno.env.get("SITE_URL") ?? "https://escritorio.fernandooliveiraadvogado.com.br/";
let cached: { app: ApplicationServer; publicKey: string } | null = null;

/** Chaves do servidor: criadas uma única vez e guardadas numa tabela que só o servidor lê. */
export async function vapid(admin: SupabaseClient) {
  if (cached) return cached;
  const { data } = await admin.from("push_keys").select("public_key, private_jwk").eq("id", "main").maybeSingle();
  let jwk = data?.private_jwk as Awaited<ReturnType<typeof exportVapidKeys>> | undefined;
  let publicKey = data?.public_key as string | undefined;
  if (!jwk || !publicKey) {
    const keys = await generateVapidKeys({ extractable: true });
    jwk = await exportVapidKeys(keys);
    publicKey = await exportApplicationServerKey(keys);
    // "ignoreDuplicates": se duas chamadas criarem ao mesmo tempo, vale a primeira gravada.
    await admin.from("push_keys").upsert({ id: "main", public_key: publicKey, private_jwk: jwk }, { onConflict: "id", ignoreDuplicates: true });
    const again = await admin.from("push_keys").select("public_key, private_jwk").eq("id", "main").single();
    jwk = again.data!.private_jwk; publicKey = again.data!.public_key;
  }
  const app = await ApplicationServer.new({ contactInformation: SITE, vapidKeys: await importVapidKeys(jwk!, { extractable: false }) });
  cached = { app, publicKey: publicKey! };
  return cached;
}

/**
 * Envia para os aparelhos do escritório que aceitaram este tipo de aviso.
 * authIds: só estas pessoas (login); sem a lista, todos os membros inscritos.
 */
export async function sendPush(admin: SupabaseClient, ws: string, kind: PushKind, payload: PushPayload, authIds?: string[]) {
  let q = admin.from("push_subscriptions").select("endpoint, p256dh, auth, user_id").eq("workspace_id", ws);
  if (kind !== "teste") q = q.eq(kind, true);
  if (authIds) { if (!authIds.length) return { enviados: 0, removidos: 0, falhas: 0 }; q = q.in("user_id", authIds); }
  const { data: subs, error } = await q;
  if (error) throw error;
  if (!subs?.length) return { enviados: 0, removidos: 0, falhas: 0 };
  const { app } = await vapid(admin);
  let enviados = 0, removidos = 0, falhas = 0;
  const text = JSON.stringify(payload);
  await Promise.all(subs.map(async (s) => {
    try {
      await app.subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } })
        .pushTextMessage(text, { ttl: 60 * 60 * 24, urgency: kind === "compromissos" || kind === "prazos" ? Urgency.High : Urgency.Normal, topic: payload.tag?.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined });
      enviados++;
      await admin.from("push_subscriptions").update({ last_ok_at: new Date().toISOString() }).eq("endpoint", s.endpoint);
    } catch (e) {
      // Aparelho desinstalou o app ou revogou a permissão: remove a inscrição.
      if (e instanceof PushMessageError && (e.isGone() || e.response.status === 404)) {
        removidos++;
        await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      } else falhas++;
    }
  }));
  return { enviados, removidos, falhas };
}

/** Marca um aviso como enviado. Devolve false se já tinha sido (evita repetir o mesmo lembrete). */
export async function onlyOnce(admin: SupabaseClient, key: string) {
  const { data, error } = await admin.from("push_sent").insert({ key }).select("key");
  if (error) { if (error.code === "23505") return false; throw error; }
  return !!data?.length;
}

import { create } from "zustand";
import { callFunction } from "./functions";

export interface DjenResult { intimacoes: number; processosNovos: number; partesCompletadas?: number; oabs: { oab: string; found: number; novas: number; error?: string }[] }
export interface DatajudResult { consultados: number; atualizados: number; naoEncontrados: string[]; erros: string[] }

const call = <T,>(body: Record<string, unknown>) => callFunction<T>("tribunais", body, "A busca nos tribunais funciona no sistema online, com login.");

/** Busca no DJEN. full = histórico dos últimos "days" dias; sem full, só o que é novo desde a última busca. */
export const buscarIntimacoes = (days = 30, full = false) => call<{ djen: DjenResult; datajud: DatajudResult }>({ action: "sync", days, full });
export const atualizarAndamentos = (processIds: string[]) => call<{ datajud: DatajudResult }>({ action: "datajud", processIds });

// ---------- busca automática ao entrar ----------
export interface AutoDjenState {
  status: "idle" | "running" | "done" | "skipped" | "error";
  at?: string;
  result?: DjenResult;
  skipped?: "sem-oab" | "recente" | "em-andamento";
  lastSyncAt?: string;
  error?: string;
}
export const useAutoDjen = create<AutoDjenState>(() => ({ status: "idle" }));

let started = false;
/**
 * Roda uma vez por entrada no sistema, em segundo plano (não atrasa a abertura).
 * O servidor pula se alguém buscou há menos de 15 minutos ou se a busca já está rodando.
 */
export async function autoBuscarDjen(onNews?: (r: DjenResult) => void) {
  if (started) return;
  started = true;
  useAutoDjen.setState({ status: "running", at: new Date().toISOString() });
  try {
    const r = await call<{ djen?: DjenResult; skipped?: AutoDjenState["skipped"]; lastSyncAt?: string }>({ action: "auto" });
    if (r.djen) {
      useAutoDjen.setState({ status: "done", at: new Date().toISOString(), result: r.djen });
      if (r.djen.intimacoes > 0) onNews?.(r.djen);
    } else {
      useAutoDjen.setState({ status: "skipped", at: new Date().toISOString(), skipped: r.skipped, lastSyncAt: r.lastSyncAt });
    }
  } catch (e) {
    useAutoDjen.setState({ status: "error", at: new Date().toISOString(), error: (e as Error).message });
  }
}

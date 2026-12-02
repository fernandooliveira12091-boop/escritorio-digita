// Prazos: a regra fica em supabase/functions/_shared/prazos.ts (a mesma usada pelo servidor).
import { somarDiasUteis } from "../../supabase/functions/_shared/prazos.ts";

export { calcularPrazo, tarefasDaIntimacao, diaUtil, brDate, ymdBrasilia, type CalculoPrazo, type ResumoPrazo } from "../../supabase/functions/_shared/prazos.ts";

/** Prazo em dias úteis (CPC, arts. 219 e 224) com o calendário do TJDFT: exclui o dia do começo. */
export const addBusinessDays = (start: string, days: number) => somarDiasUteis(start.slice(0, 10), days, "tjdft");

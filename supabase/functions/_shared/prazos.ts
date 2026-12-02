// Prazos processuais a partir de intimações do DJEN. Sem dependências: roda no servidor (Deno), no navegador e no Node.
//
// Regras (conferir sempre — a tarefa traz o cálculo para revisão):
// - Disponibilização no DJEN em D; publicação = 1º dia útil seguinte (Lei 11.419/2006, art. 4º, § 3º; CPC, art. 224, § 2º);
// - o prazo começa no 1º dia útil após a publicação (art. 4º, § 4º; CPC, art. 224, § 3º): exclui-se o dia da publicação;
// - contagem em dias úteis (CPC, art. 219); recesso de 20/12 a 20/01 suspende os prazos (CPC, art. 220).
// Princípio: na dúvida, o prazo vence ANTES, nunca depois. Por isso só contam como feriado os que são certos
// para o tribunal e o ano; sem a portaria do ano, só os feriados nacionais.

export type Ymd = string; // "2026-12-01"

const pad = (n: number) => String(n).padStart(2, "0");
const toUtc = (d: Ymd) => { const [y, m, day] = d.slice(0, 10).split("-").map(Number); return new Date(Date.UTC(y, m - 1, day)); };
const fmt = (d: Date): Ymd => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
export const addDaysYmd = (d: Ymd, n: number): Ymd => { const x = toUtc(d); x.setUTCDate(x.getUTCDate() + n); return fmt(x); };
export const brDate = (d: Ymd) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher). */
function easter(year: number): Ymd {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Feriados nacionais (Leis 662/1949, 6.802/1980, 14.759/2023) + Sexta-feira Santa + Dia da Justiça (Lei 1.408/1951). */
function nacionais(year: number): Record<Ymd, string> {
  const p = easter(year);
  return {
    [`${year}-01-01`]: "Confraternização Universal", [addDaysYmd(p, -2)]: "Sexta-feira Santa", [`${year}-04-21`]: "Tiradentes",
    [`${year}-05-01`]: "Dia do Trabalho", [`${year}-09-07`]: "Independência", [`${year}-10-12`]: "Nossa Senhora Aparecida",
    [`${year}-11-02`]: "Finados", [`${year}-11-15`]: "Proclamação da República", [`${year}-11-20`]: "Consciência Negra",
    [`${year}-12-08`]: "Dia da Justiça", [`${year}-12-25`]: "Natal",
  };
}

/** Justiça Federal (Lei 5.010/1966, art. 62): Semana Santa (quarta a domingo), Carnaval, 11/08, 01 e 02/11, 08/12. */
function justicaFederal(year: number): Record<Ymd, string> {
  const p = easter(year);
  const out: Record<Ymd, string> = { ...nacionais(year) };
  for (let i = -4; i <= 0; i++) out[addDaysYmd(p, i)] = "Semana Santa";
  out[addDaysYmd(p, -48)] = "Carnaval"; out[addDaysYmd(p, -47)] = "Carnaval";
  out[`${year}-08-11`] = "Dia do Magistrado"; out[`${year}-11-01`] = "Todos os Santos";
  return out;
}

/** TJDFT: portarias publicadas (só entram anos com portaria conferida). */
const TJDFT: Record<number, Record<Ymd, string>> = {
  // Portaria Conjunta 105, de 17/12/2025, art. 2º.
  2026: {
    "2026-01-01": "Confraternização Universal", "2026-02-16": "Carnaval", "2026-02-17": "Carnaval", "2026-02-18": "Quarta-feira de Cinzas",
    "2026-04-01": "Semana Santa", "2026-04-02": "Semana Santa", "2026-04-03": "Sexta-feira da Paixão", "2026-04-04": "Semana Santa", "2026-04-05": "Páscoa",
    "2026-04-20": "Ponto facultativo", "2026-04-21": "Tiradentes", "2026-05-01": "Dia do Trabalho", "2026-06-04": "Corpus Christi", "2026-06-05": "Ponto facultativo",
    "2026-08-10": "Ponto facultativo", "2026-08-11": "Dia do Magistrado", "2026-09-07": "Independência do Brasil", "2026-10-12": "Nossa Senhora Aparecida",
    "2026-10-30": "Dia do Servidor Público (transferido)", "2026-11-01": "Todos os Santos", "2026-11-02": "Finados", "2026-11-15": "Proclamação da República",
    "2026-11-20": "Consciência Negra", "2026-12-07": "Ponto facultativo", "2026-12-08": "Dia da Justiça", "2026-12-24": "Véspera de Natal",
    "2026-12-25": "Natal", "2026-12-31": "Véspera de Ano-Novo",
  },
};

export type Calendario = "tjdft" | "federal" | "nacional";
/** Qual calendário de feriados usar pelo tribunal (sigla do DJEN, ex.: TJDFT, TRF1). */
export const calendarioDoTribunal = (court?: string): Calendario => {
  const c = String(court ?? "").toUpperCase().replace(/\s/g, "");
  if (c.startsWith("TJDF")) return "tjdft";
  if (/^TRF\d|^JF|^JUSTIÇAFEDERAL|^STJ$|^STF$|^TNU$/.test(c)) return "federal";
  return "nacional";
};

const cache = new Map<string, Record<Ymd, string>>();
function feriados(cal: Calendario, year: number): { lista: Record<Ymd, string>; conferido: boolean } {
  const k = `${cal}-${year}`;
  if (cal === "tjdft" && TJDFT[year]) return { lista: TJDFT[year], conferido: true };
  if (!cache.has(k)) cache.set(k, cal === "federal" ? justicaFederal(year) : nacionais(year));
  // Justiça Federal tem os feriados em lei; TJDFT sem portaria do ano e demais tribunais: só os nacionais (prazo vence antes).
  return { lista: cache.get(k)!, conferido: cal !== "tjdft" };
}

export const emRecesso = (d: Ymd) => { const md = d.slice(5, 10); return md >= "12-20" || md <= "01-20"; };
const weekday = (d: Ymd) => toUtc(d).getUTCDay();

export function diaUtil(d: Ymd, cal: Calendario = "nacional") {
  const w = weekday(d);
  if (w === 0 || w === 6 || emRecesso(d)) return false;
  return !feriados(cal, Number(d.slice(0, 4))).lista[d];
}
export const proximoDiaUtil = (d: Ymd, cal: Calendario = "nacional") => { let x = addDaysYmd(d, 1); while (!diaUtil(x, cal)) x = addDaysYmd(x, 1); return x; };
export const diaUtilAnterior = (d: Ymd, cal: Calendario = "nacional") => { let x = addDaysYmd(d, -1); while (!diaUtil(x, cal)) x = addDaysYmd(x, -1); return x; };

/** Soma N dias úteis excluindo o dia de início (CPC, art. 224). */
export function somarDiasUteis(inicio: Ymd, n: number, cal: Calendario = "nacional"): Ymd {
  let d = inicio.slice(0, 10);
  for (let k = 0; k < n; ) { d = addDaysYmd(d, 1); if (diaUtil(d, cal)) k++; }
  return d;
}
/** Volta N dias úteis (prazo de segurança). */
export function subtrairDiasUteis(fim: Ymd, n: number, cal: Calendario = "nacional"): Ymd {
  let d = fim;
  for (let k = 0; k < n; ) { d = addDaysYmd(d, -1); if (diaUtil(d, cal)) k++; }
  return d;
}

// ---------- leitura do texto ----------
const n0 = (s: string) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ");
const NUM: Record<string, number> = {
  um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12,
  treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30,
  quarenta: 40, sessenta: 60, noventa: 90,
};
const parseNum = (s: string) => (/^\d+$/.test(s) ? Number(s) : NUM[s] ?? NaN);

export interface PrazoNoTexto { dias?: number; corridos?: boolean; horas?: number; trecho: string }
/** Encontra prazos escritos no texto ("no prazo de 15 (quinze) dias", "em 5 dias úteis", "prazo de 48 horas"). */
export function prazosNoTexto(texto: string): PrazoNoTexto[] {
  const t = n0(texto);
  const out: PrazoNoTexto[] = [];
  const re = /(prazo(?: legal| comum| sucessivo)? de|no prazo de|dentro de|em ate|em|por) (\d{1,3}|[a-z]+)(?: ?\((?:[a-z ]+|\d{1,3})\))? (dias?(?: uteis| corridos)?|horas?)/g;
  for (const m of t.matchAll(re)) {
    const v = parseNum(m[2]);
    if (!Number.isFinite(v) || v <= 0 || v > 365) continue;
    // "em 15 dias" sem a palavra prazo por perto pode ser outra coisa (ex.: "em 30 dias o processo foi..."): exige contexto.
    const around = t.slice(Math.max(0, (m.index ?? 0) - 80), (m.index ?? 0) + m[0].length + 80);
    if (!/^prazo|no prazo/.test(m[1]) && !/prazo|manifest|intim|apresent|junt|recolh|cumpr|comprov|regulariz|emend|recurso|contrarraz|replica|impugn/.test(around)) continue;
    const trecho = t.slice(Math.max(0, (m.index ?? 0) - 60), (m.index ?? 0) + m[0].length + 60).trim();
    if (m[3].startsWith("hora")) out.push({ horas: v, trecho });
    else out.push({ dias: v, corridos: /corridos/.test(m[3]), trecho });
  }
  return out;
}

export interface Audiencia { data: Ymd; hora?: string; trecho: string }
/** "audiência ... designada para o dia 10/02/2027, às 14h30" */
export function audienciaNoTexto(texto: string): Audiencia | undefined {
  const t = n0(texto);
  const m = t.match(/audiencia[^.]{0,160}?(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[^.\d]{0,20}?(\d{1,2})(?:h|:)(\d{2})?)?/);
  if (!m) return undefined;
  const data = `${m[3]}-${pad(Number(m[2]))}-${pad(Number(m[1]))}`;
  if (Number.isNaN(toUtc(data).getTime())) return undefined;
  const hora = m[4] ? `${pad(Number(m[4]))}:${m[5] ?? "00"}` : undefined;
  return { data, hora, trecho: t.slice(Math.max(0, (m.index ?? 0)), (m.index ?? 0) + m[0].length + 20).trim() };
}

// ---------- cálculo completo ----------
export interface CalculoPrazo {
  /** true = prazo em dias encontrado e contado; false = precisa de conferência humana. */
  seguro: boolean;
  dias?: number;
  disponibilizacao: Ymd;
  publicacao: Ymd;
  inicio: Ymd;
  vencimento?: Ymd;
  /** Data da tarefa: 2 dias úteis antes do vencimento (prazo de segurança). */
  lembrete?: Ymd;
  calendario: Calendario;
  feriadosConferidos: boolean;
  motivo: string;
  passos: string[];
  audiencia?: Audiencia;
}

export function calcularPrazo(texto: string, disponibilizacao: Ymd, court?: string): CalculoPrazo {
  const cal = calendarioDoTribunal(court);
  const disp = disponibilizacao.slice(0, 10);
  const natural = proximoDiaUtil(disp, cal);
  // Disponibilizada no recesso (ou às vésperas dele): pelo lado seguro, o 1º dia útil depois de 20/01
  // já conta como 1º dia do prazo (publicação considerada em 20/01).
  const passouRecesso = emRecesso(disp) || emRecesso(addDaysYmd(natural, -1));
  const publicacao = passouRecesso ? `${natural.slice(0, 4)}-01-20` : natural;
  const inicio = proximoDiaUtil(publicacao, cal);
  const ano = Number(disp.slice(0, 4));
  const conferidos = feriados(cal, ano).conferido && feriados(cal, ano + 1).conferido;
  const calNome = cal === "tjdft" ? "TJDFT" : cal === "federal" ? "Justiça Federal (Lei 5.010/66)" : "feriados nacionais";
  const base = [
    `Disponibilizada no DJEN em ${brDate(disp)}.`,
    `Publicação considerada em ${brDate(publicacao)}${passouRecesso ? " (recesso forense: CPC, art. 220)" : ""}; o prazo começa em ${brDate(inicio)}.`,
  ];
  const audiencia = audienciaNoTexto(texto);
  const achados = prazosNoTexto(texto);
  const emDias = achados.filter((a) => a.dias && !a.corridos);
  const resto = { disponibilizacao: disp, publicacao, inicio, calendario: cal, feriadosConferidos: conferidos, audiencia };

  if (!emDias.length) {
    const motivo = achados.some((a) => a.horas) ? "prazo em horas: conferir (contado minuto a minuto)"
      : achados.some((a) => a.corridos) ? "prazo em dias corridos: conferir"
      : "o texto não informa o prazo em dias";
    return { seguro: false, ...resto, motivo, passos: [...base, `Prazo não identificado com segurança: ${motivo}.`] };
  }
  // Mais de um prazo no texto: usa o MENOR (vence antes) e avisa.
  const dias = Math.min(...emDias.map((a) => a.dias!));
  const vencimento = somarDiasUteis(publicacao, dias, cal);
  const lembrete = subtrairDiasUteis(vencimento, 2, cal) < inicio ? inicio : subtrairDiasUteis(vencimento, 2, cal);
  const outros = [...new Set(emDias.map((a) => a.dias!))].filter((d) => d !== dias);
  return {
    seguro: true, dias, vencimento, lembrete, ...resto,
    motivo: `prazo de ${dias} dia(s) no texto`,
    passos: [
      ...base,
      `Prazo de ${dias} dia(s) útil(eis) (CPC, art. 219), contando a partir de ${brDate(inicio)}.`,
      `Vencimento: ${brDate(vencimento)}. Feriados: ${calNome}${conferidos ? "" : " — portaria do ano ainda não cadastrada: contados só os feriados nacionais, então a data pode estar ANTES do vencimento real (lado seguro); confira a portaria"}.`,
      ...(outros.length ? [`O texto cita também prazo(s) de ${outros.join(", ")} dia(s): foi usado o menor.`] : []),
    ],
  };
}

// ---------- tarefas a partir da intimação ----------
export interface IntimacaoBase { id: string; text: string; publishedAt: string; court?: string; number?: string; processId?: string; tipo?: string }
export interface TipoTarefa { id: string; name: string; points: number }
/** Formato de Task do sistema (src/types). */
export interface TarefaGerada {
  id: string; title: string; typeId: string; contactId?: string; processId?: string; responsibleIds: string[];
  date: string; deadline?: string; priority: boolean; favorite: boolean; read: boolean; points: number;
  description: string; reminder: "nenhum" | "15min" | "1h" | "1d"; status: "pendente"; createdAt: string;
}
export interface ResumoPrazo { seguro: boolean; dias?: number; vencimento?: Ymd; lembrete?: Ymd; motivo: string; taskId: string; audiencia?: Ymd }

/** Data da disponibilização (fuso de Brasília) a partir do publishedAt gravado. */
export const ymdBrasilia = (iso: string): Ymd => new Date(new Date(iso).getTime() - 3 * 3600e3).toISOString().slice(0, 10);
const at = (d: Ymd, hhmm: string) => new Date(`${d}T${hhmm}:00-03:00`).toISOString();

export function tarefasDaIntimacao(
  i: IntimacaoBase,
  ctx: { responsibleId?: string; contactId?: string; taskTypes: TipoTarefa[]; now: string },
): { tarefas: TarefaGerada[]; resumo: ResumoPrazo; calculo: CalculoPrazo } {
  const calc = calcularPrazo(i.text, ymdBrasilia(i.publishedAt), i.court);
  const tipoPrazo = ctx.taskTypes.find((t) => /prazo/i.test(t.name)) ?? ctx.taskTypes[0];
  const tipoAud = ctx.taskTypes.find((t) => /audi[eê]ncia/i.test(t.name)) ?? tipoPrazo;
  const proc = i.number ? ` – processo ${i.number}` : "";
  const trecho = prazosNoTexto(i.text).find((p) => p.dias === calc.dias)?.trecho;
  const desc = [
    calc.seguro ? "Prazo calculado automaticamente a partir da intimação do DJEN. CONFIRA antes de protocolar." : "O sistema não identificou o prazo com segurança. Leia a intimação e defina o prazo.",
    "",
    ...calc.passos,
    ...(calc.seguro && calc.vencimento ? [`Tarefa marcada para ${brDate(calc.lembrete!)} (2 dias úteis antes do vencimento).`] : []),
    "",
    trecho ? `Trecho: "…${trecho}…"` : "",
    `Intimação: ${i.text.slice(0, 1500)}`,
  ].join("\n");
  const base = {
    contactId: ctx.contactId, processId: i.processId, responsibleIds: ctx.responsibleId ? [ctx.responsibleId] : [],
    favorite: false, read: false, status: "pendente" as const, createdAt: ctx.now,
  };
  const taskId = `tk_prazo_${i.id}`;
  const tarefas: TarefaGerada[] = [calc.seguro
    ? { ...base, id: taskId, title: `Prazo de ${calc.dias} dias úteis – vence ${brDate(calc.vencimento!)}${proc}`, typeId: tipoPrazo?.id ?? "",
        date: at(calc.lembrete!, "09:00"), deadline: at(calc.vencimento!, "23:59"), priority: true, points: tipoPrazo?.points ?? 0, description: desc, reminder: "1d" }
    : { ...base, id: taskId, title: `Conferir prazo da intimação${proc}`, typeId: tipoPrazo?.id ?? "",
        date: at(calc.inicio, "09:00"), priority: true, points: tipoPrazo?.points ?? 0, description: desc, reminder: "1h" }];
  if (calc.audiencia) {
    tarefas.push({ ...base, id: `tk_aud_${i.id}`, title: `Audiência – ${brDate(calc.audiencia.data)}${calc.audiencia.hora ? ` às ${calc.audiencia.hora}` : ""}${proc}`,
      typeId: tipoAud?.id ?? "", date: at(calc.audiencia.data, calc.audiencia.hora ?? "09:00"), priority: true, points: tipoAud?.points ?? 0,
      description: `Audiência identificada na intimação do DJEN. CONFIRA data, hora e forma (presencial/virtual).\n\nTrecho: "${calc.audiencia.trecho}"\n\nIntimação: ${i.text.slice(0, 1500)}`, reminder: "1d" });
  }
  return {
    tarefas, calculo: calc,
    resumo: { seguro: calc.seguro, dias: calc.dias, vencimento: calc.vencimento, lembrete: calc.lembrete, motivo: calc.motivo, taskId, audiencia: calc.audiencia?.data },
  };
}

// Pré-análise do CNIS: regras programadas (sem IA) sobre os dados extraídos do extrato.
// A IA só LÊ o PDF (função "cnis"); tudo o que é calculado aqui é determinístico e testável.
// É um RASCUNHO para o advogado conferir: na dúvida, aponta pendência ou cenário em vez de decidir.
//
// Base legal usada (conferir sempre):
// - Lei 8.213/1991: art. 15 (período de graça e perda da qualidade, § 4º), art. 25 e 26 (carência), art. 27, II
//   (contribuinte individual: carência a partir da 1ª contribuição sem atraso), art. 27-A (metade da carência após perda);
// - EC 103/2019: art. 195, § 14 da CF (competência abaixo do mínimo não conta a partir de 13/11/2019),
//   arts. 15, 16, 17, 18, 20 (transição) e art. 19 (regra permanente);
// - benefício por incapacidade intercalado com contribuições conta como tempo e carência (Lei 8.213, art. 55, II; STF Tema 1125).

export type Ymd = string; // "2024-03-15"
export type TipoFiliado =
  | "empregado" | "domestico" | "avulso" | "contribuinte_individual" | "facultativo" | "mei" | "segurado_especial" | "outro";

export interface Vinculo {
  id: string;
  origem: string; // empresa ou "Recolhimento"
  tipo: TipoFiliado;
  inicio: Ymd;
  fim?: Ymd;
  /** Mês da última remuneração (yyyy-mm), quando o vínculo está sem data de fim. */
  ultimaRemuneracao?: string;
  indicadores: string[];
}
export interface Recolhimento {
  competencia: string; // "2024-03"
  tipo: TipoFiliado;
  dataPagamento?: Ymd;
  salarioContribuicao?: number;
  indicadores: string[];
}
export interface Beneficio {
  especie: string; // "31 - Auxílio por incapacidade temporária"
  nb?: string;
  inicio: Ymd;
  fim?: Ymd;
}
export interface CnisDados {
  nome?: string;
  nascimento?: Ymd;
  nit?: string;
  vinculos: Vinculo[];
  recolhimentos: Recolhimento[];
  beneficios: Beneficio[];
}

export interface OpcoesAnalise {
  dataFato: Ymd; // DER, parto, óbito, início da incapacidade...
  sexo?: "F" | "M";
  nascimento?: Ymd;
}

// ---------- datas ----------
const pad = (n: number) => String(n).padStart(2, "0");
const parts = (d: Ymd) => d.slice(0, 10).split("-").map(Number) as [number, number, number];
const toUtc = (d: Ymd) => { const [y, m, day] = parts(d); return Date.UTC(y, m - 1, day); };
export const fmtYmd = (t: number): Ymd => { const d = new Date(t); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
export const br = (d?: Ymd) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : "—");
const DAY = 864e5;
/** Mês como número sequencial (ano*12 + mês-1). */
export const mes = (d: string) => { const [y, m] = d.slice(0, 7).split("-").map(Number); return y * 12 + (m - 1); };
export const ym = (n: number) => `${Math.floor(n / 12)}-${pad((n % 12) + 1)}`;
export const brYm = (n: number) => `${pad((n % 12) + 1)}/${Math.floor(n / 12)}`;
const primeiroDia = (n: number): Ymd => `${ym(n)}-01`;
const ultimoDia = (n: number): Ymd => fmtYmd(Date.UTC(Math.floor(n / 12), (n % 12) + 1, 0));
const minY = (a: Ymd, b: Ymd) => (a < b ? a : b);
const REFORMA: Ymd = "2019-11-13";
const MES_REFORMA = mes("2019-11");

export function idadeEm(nascimento: Ymd, data: Ymd): number {
  const [ny, nm, nd] = parts(nascimento);
  const [y, m, d] = parts(data);
  return y - ny - (m < nm || (m === nm && d < nd) ? 1 : 0);
}
/** Idade em anos com fração (para pontos). */
const idadeDecimal = (nascimento: Ymd, data: Ymd) => (toUtc(data) - toUtc(nascimento)) / (365.25 * DAY);

/** Dias → anos, meses e dias (contagem aproximada: 365 dias = 1 ano, 30 dias = 1 mês). */
export function amd(dias: number) {
  const a = Math.floor(dias / 365); const r = dias - a * 365;
  return { anos: a, meses: Math.floor(r / 30), dias: r % 30 };
}
export const amdTexto = (dias: number) => { const t = amd(dias); return `${t.anos} ano(s), ${t.meses} mês(es) e ${t.dias} dia(s)`; };

// ---------- intervalos ----------
type Intervalo = [number, number]; // timestamps UTC inclusivos
function unir(list: Intervalo[]): Intervalo[] {
  const s = [...list].filter(([a, b]) => b >= a).sort((x, y) => x[0] - y[0]);
  const out: Intervalo[] = [];
  for (const [a, b] of s) {
    const last = out.at(-1);
    if (last && a <= last[1] + DAY) last[1] = Math.max(last[1], b); else out.push([a, b]);
  }
  return out;
}
const diasDe = (list: Intervalo[]) => unir(list).reduce((n, [a, b]) => n + Math.round((b - a) / DAY) + 1, 0);
const cortar = (list: Intervalo[], ate: Ymd): Intervalo[] => list.map(([a, b]) => [a, Math.min(b, toUtc(ate))] as Intervalo).filter(([a, b]) => b >= a);

const EMPREGO: TipoFiliado[] = ["empregado", "domestico", "avulso"];
const RECOLHE: TipoFiliado[] = ["contribuinte_individual", "facultativo", "mei"];
const INCAPACIDADE = /^\s*(31|32|91|92)\b|incapacidade|aux[ií]lio[- ]doen|invalidez/i;
const ACIDENTE = /^\s*(36|94)\b|aux[ií]lio[- ]acidente/i;
/** Indicadores de pendência no CNIS (vínculo/remuneração extemporânea, irregular, sem comprovação). */
const PENDENTE = /^(PEXT|AEXT|PVIN|AVRC|PRPPS|PADM|IREM-INDPEND)/i;

export type Severidade = "alerta" | "info";
export interface Pendencia { severidade: Severidade; texto: string }

export interface PeriodoLinha { origem: string; tipo: TipoFiliado | "beneficio"; inicio: Ymd; fim: Ymd; conta: boolean; nota?: string }

export interface CenarioGraca { rotulo: string; mantemAte: Ymd; cobreFato: boolean; hipotese: boolean; base: string }

export interface ResultadoQualidade {
  situacao: "em_atividade" | "em_beneficio" | "periodo_de_graca" | "perdida" | "sem_contribuicao";
  texto: string;
  ultimaContribuicao?: string; // "MM/AAAA"
  cenarios: CenarioGraca[];
}

export interface RegraAposentadoria { regra: string; requisito: string; cumpre: boolean; quando?: Ymd; nota?: string }

export interface ResultadoCnis {
  dataFato: Ymd;
  idade?: number;
  tempoDias: number;
  tempoTexto: string;
  tempoAteReformaDias: number;
  carencia: number;
  carenciaDesdeRefiliacao: number;
  /** Com os vínculos/competências pendentes (extemporâneos etc.) somados. */
  comPendentes: { tempoDias: number; carencia: number };
  qualidade: ResultadoQualidade;
  linha: PeriodoLinha[];
  lacunas: { inicio: Ymd; fim: Ymd; meses: number }[];
  pendencias: Pendencia[];
  aposentadoria?: RegraAposentadoria[];
  beneficios: { beneficio: string; exigencia: string; situacao: string }[];
  ressalvas: string[];
}

// ---------- análise ----------
export function analisarCnis(d: CnisDados, o: OpcoesAnalise): ResultadoCnis {
  const fato = o.dataFato.slice(0, 10);
  const mesFato = mes(fato);
  const pend: Pendencia[] = [];
  const linha: PeriodoLinha[] = [];

  const tempo: Intervalo[] = [];
  const tempoPend: Intervalo[] = [];
  const meses = new Map<number, TipoFiliado | "beneficio">(); // competências válidas para carência
  const mesesPend = new Set<number>();
  const mesesEspecial = new Set<number>();

  // 1) Vínculos de emprego: cada dia conta para tempo; cada mês tocado conta para carência.
  for (const v of d.vinculos) {
    if (!v.inicio || v.inicio > fato) continue;
    if (v.tipo === "segurado_especial") {
      const fim = minY(v.fim ?? fato, fato);
      for (let m = mes(v.inicio); m <= mes(fim); m++) mesesEspecial.add(m);
      linha.push({ origem: v.origem, tipo: v.tipo, inicio: v.inicio, fim, conta: false, nota: "segurado especial: conta para benefícios rurais; para tempo urbano depende de prova/indenização" });
      continue;
    }
    if (!EMPREGO.includes(v.tipo)) continue; // recolhimentos vêm pela lista própria
    let fim = v.fim;
    if (!fim) {
      if (v.ultimaRemuneracao) fim = ultimoDia(mes(v.ultimaRemuneracao));
      else { fim = fato; pend.push({ severidade: "alerta", texto: `Vínculo "${v.origem}" sem data de fim: considerado ativo até ${br(fato)}. Confirme.` }); }
    }
    fim = minY(fim, fato);
    const pendente = v.indicadores.some((i) => PENDENTE.test(i));
    if (v.indicadores.some((i) => /MENOR-MIN/i.test(i))) {
      pend.push({ severidade: "alerta", texto: `Vínculo "${v.origem}" tem competências com remuneração abaixo do mínimo (PREC-MENOR-MIN): após 13/11/2019 elas só contam se complementadas ou agrupadas. A conta abaixo considerou o vínculo inteiro; confira as competências no extrato.` });
    }
    const iv: Intervalo = [toUtc(v.inicio), toUtc(fim)];
    if (pendente) {
      tempoPend.push(iv);
      for (let m = mes(v.inicio); m <= mes(fim); m++) mesesPend.add(m);
      pend.push({ severidade: "alerta", texto: `Vínculo "${v.origem}" (${br(v.inicio)} a ${br(fim)}) com indicador ${v.indicadores.filter((i) => PENDENTE.test(i)).join(", ")}: o INSS pode não computar sem prova (CTPS, recibos, ficha de registro). Fora da conta principal.` });
    } else {
      tempo.push(iv);
      for (let m = mes(v.inicio); m <= mes(fim); m++) if (!meses.has(m)) meses.set(m, v.tipo);
    }
    linha.push({ origem: v.origem, tipo: v.tipo, inicio: v.inicio, fim, conta: !pendente, nota: pendente ? "pendente de comprovação" : undefined });
  }

  // 2) Recolhimentos (contribuinte individual, facultativo, MEI).
  const recs = d.recolhimentos.filter((r) => r.competencia && mes(r.competencia) <= mesFato).sort((a, b) => mes(a.competencia) - mes(b.competencia));
  const vencimento = (comp: string) => `${ym(mes(comp) + 1)}-15`;
  const emAtraso = (r: Recolhimento) => !!r.dataPagamento && r.dataPagamento > vencimento(r.competencia);
  const primeiraEmDia = recs.find((r) => !emAtraso(r));
  let abaixo = 0, atrasoAntes = 0;
  for (const r of recs) {
    const m = mes(r.competencia);
    const abaixoMin = m >= MES_REFORMA && r.indicadores.some((i) => /PREC-MENOR-MIN|MENOR-MIN/i.test(i));
    const pendente = r.indicadores.some((i) => PENDENTE.test(i));
    if (abaixoMin) { abaixo++; continue; } // não conta para tempo nem carência (CF, art. 195, § 14)
    const iv: Intervalo = [toUtc(primeiroDia(m)), Math.min(toUtc(ultimoDia(m)), toUtc(fato))];
    if (pendente) { tempoPend.push(iv); mesesPend.add(m); continue; }
    tempo.push(iv);
    // Carência: contribuições em atraso anteriores à 1ª paga em dia não contam (Lei 8.213, art. 27, II).
    if (emAtraso(r) && primeiraEmDia && m < mes(primeiraEmDia.competencia)) { atrasoAntes++; mesesPend.add(m); continue; }
    if (emAtraso(r) && !primeiraEmDia) { atrasoAntes++; mesesPend.add(m); continue; }
    if (!meses.has(m)) meses.set(m, r.tipo);
  }
  if (abaixo) pend.push({ severidade: "alerta", texto: `${abaixo} competência(s) após a Reforma com recolhimento abaixo do mínimo (indicador PREC-MENOR-MIN): não contam para tempo nem carência até serem complementadas, agrupadas ou utilizadas (EC 103/2019).` });
  if (atrasoAntes) pend.push({ severidade: "alerta", texto: `${atrasoAntes} competência(s) de contribuinte individual/facultativo pagas em atraso antes da 1ª paga em dia: contam para tempo, mas não para carência (Lei 8.213, art. 27, II).` });
  if (recs.length) {
    // Agrupa recolhimentos contínuos para a linha do tempo.
    let ini = mes(recs[0].competencia), ant = ini, tipo = recs[0].tipo;
    const flush = (a: number, b: number, t: TipoFiliado) => linha.push({ origem: t === "facultativo" ? "Facultativo" : t === "mei" ? "MEI" : "Contribuinte individual", tipo: t, inicio: primeiroDia(a), fim: minY(ultimoDia(b), fato), conta: true });
    for (const r of recs.slice(1)) {
      const m = mes(r.competencia);
      if (m === ant + 1 && r.tipo === tipo) { ant = m; continue; }
      if (m === ant) continue;
      flush(ini, ant, tipo); ini = ant = m; tipo = r.tipo;
    }
    flush(ini, ant, tipo);
  }

  // 3) Benefícios: incapacidade intercalada com contribuições conta como tempo e carência.
  const temContribAntes = (m: number) => [...meses.keys()].some((x) => x < m);
  const temContribDepois = (m: number) => [...meses.keys()].some((x) => x > m);
  const beneficiosAtivos: Beneficio[] = [];
  let fimIncapacidade: Ymd | undefined;
  for (const b of d.beneficios) {
    if (!b.inicio || b.inicio > fato) continue;
    const fim = minY(b.fim ?? fato, fato);
    if (!b.fim || b.fim >= fato) beneficiosAtivos.push(b);
    if (INCAPACIDADE.test(b.especie)) {
      if (b.fim && b.fim < fato && (!fimIncapacidade || b.fim > fimIncapacidade)) fimIncapacidade = b.fim;
      const mi = mes(b.inicio), mf = mes(fim);
      const intercalado = temContribAntes(mi) && temContribDepois(mf);
      if (intercalado) {
        tempo.push([toUtc(b.inicio), toUtc(fim)]);
        for (let m = mi; m <= mf; m++) if (!meses.has(m)) meses.set(m, "beneficio");
      } else {
        pend.push({ severidade: "info", texto: `Benefício "${b.especie}" (${br(b.inicio)} a ${br(fim)}) não está intercalado com contribuições: não entrou como tempo/carência. Se houver contribuição depois, passa a contar (Tema 1125/STF).` });
      }
      linha.push({ origem: b.especie, tipo: "beneficio", inicio: b.inicio, fim, conta: intercalado, nota: intercalado ? "intercalado: conta" : "não intercalado" });
    } else {
      linha.push({ origem: b.especie, tipo: "beneficio", inicio: b.inicio, fim, conta: false });
    }
  }

  // 4) Totais.
  const tempoDias = diasDe(tempo);
  const tempoAteReformaDias = diasDe(cortar(tempo, REFORMA));
  const listaMeses = [...meses.keys()].filter((m) => m <= mesFato).sort((a, b) => a - b);
  const carencia = listaMeses.length;
  const carenciaPend = new Set([...listaMeses, ...[...mesesPend].filter((m) => m <= mesFato)]).size;

  // 5) Qualidade de segurado (art. 15): percorre as contribuições e acha perdas no caminho.
  const ultimoTipo = (m: number) => meses.get(m);
  const graca = (m: number, contadas: number) => (ultimoTipo(m) === "facultativo" ? 6 : 12) + (ultimoTipo(m) !== "facultativo" && contadas >= 120 ? 12 : 0);
  let contadas = 0, desdeRefiliacao = 0, perdas = 0;
  for (let i = 0; i < listaMeses.length; i++) {
    if (i > 0) {
      const ant = listaMeses[i - 1];
      // Mantém a qualidade se a competência seguinte for até ant + graça + 1 (paga até o dia 15 do mês seguinte).
      if (listaMeses[i] > ant + graca(ant, contadas) + 1) { perdas++; contadas = 0; desdeRefiliacao = 0; }
    }
    contadas++; desdeRefiliacao++;
  }
  const qualidade = avaliarQualidade(fato, mesFato, listaMeses, ultimoTipo, contadas, tempo, beneficiosAtivos, fimIncapacidade, recs);
  if (perdas) pend.push({ severidade: "info", texto: `Houve ${perdas} perda(s) da qualidade de segurado no histórico. Após a perda, benefícios por incapacidade, salário-maternidade e auxílio-reclusão exigem metade da carência desde a nova filiação (Lei 8.213, art. 27-A): ${desdeRefiliacao} contribuição(ões) desde a última refiliação.` });

  // 6) Lacunas maiores que 1 mês entre contribuições.
  const lacunas: ResultadoCnis["lacunas"] = [];
  for (let i = 1; i < listaMeses.length; i++) {
    const g = listaMeses[i] - listaMeses[i - 1] - 1;
    if (g >= 1) lacunas.push({ inicio: primeiroDia(listaMeses[i - 1] + 1), fim: ultimoDia(listaMeses[i] - 1), meses: g });
  }
  if (mesesEspecial.size) pend.push({ severidade: "info", texto: `${mesesEspecial.size} mês(es) como segurado especial (rural): não somados ao tempo urbano. Para aposentadoria rural/híbrida, analise à parte.` });

  const idade = o.nascimento ? idadeEm(o.nascimento, fato) : undefined;
  const aposentadoria = o.sexo && o.nascimento
    ? regrasAposentadoria({ sexo: o.sexo, nascimento: o.nascimento, der: fato, tempoDias, tempoAteReformaDias, carencia, filiadoAntesReforma: listaMeses.some((m) => m < MES_REFORMA) })
    : undefined;

  return {
    dataFato: fato, idade, tempoDias, tempoTexto: amdTexto(tempoDias), tempoAteReformaDias,
    carencia, carenciaDesdeRefiliacao: desdeRefiliacao,
    comPendentes: { tempoDias: diasDe([...tempo, ...tempoPend]), carencia: carenciaPend },
    qualidade, linha: linha.sort((a, b) => a.inicio.localeCompare(b.inicio)), lacunas, pendencias: pend,
    aposentadoria,
    beneficios: requisitosBeneficios(carencia, qualidade, d, fato),
    ressalvas: [
      "Rascunho automático a partir do CNIS: confira cada vínculo com CTPS, carnês e o próprio extrato antes de usar.",
      "Tempo contado em dias corridos (aproximado: 365 dias = 1 ano). Não calcula atividade especial, rural para tempo urbano, professor, pessoa com deficiência nem tempo de serviço militar/RPPS.",
      "Período de graça por desemprego (+12 meses) depende de prova; está mostrado como hipótese.",
    ],
  };
}

function avaliarQualidade(
  fato: Ymd, mesFato: number, listaMeses: number[], tipoDe: (m: number) => TipoFiliado | "beneficio" | undefined, contadas: number,
  tempo: Intervalo[], ativos: Beneficio[], fimIncapacidade: Ymd | undefined, recs: Recolhimento[],
): ResultadoQualidade {
  const tFato = toUtc(fato);
  const emBeneficio = ativos.find((b) => !ACIDENTE.test(b.especie));
  if (emBeneficio) return { situacao: "em_beneficio", texto: `Em gozo de benefício (${emBeneficio.especie}) na data do fato: mantém a qualidade sem limite de prazo (Lei 8.213, art. 15, I).`, cenarios: [] };
  if (unir(tempo).some(([a, b]) => a <= tFato && tFato <= b) && listaMeses.includes(mesFato)) {
    return { situacao: "em_atividade", texto: `Contribuindo na data do fato (${br(fato)}): segurado(a) em atividade.`, cenarios: [] };
  }
  const anteriores = listaMeses.filter((m) => m < mesFato);
  const ultimo = anteriores.at(-1);
  const baseIncap = fimIncapacidade ? mes(fimIncapacidade) : undefined;
  if (ultimo === undefined && baseIncap === undefined) return { situacao: "sem_contribuicao", texto: "Nenhuma contribuição antes da data do fato.", cenarios: [] };

  // Perda no dia 16 do 2º mês após o fim do prazo (art. 15, § 4º): mantém até o dia 15 do mês base + N + 2.
  const ate = (base: number, n: number): Ymd => `${ym(base + n + 2)}-15`;
  const cen: CenarioGraca[] = [];
  const tipoUltimo = ultimo !== undefined ? tipoDe(ultimo) : undefined;
  const facultativo = tipoUltimo === "facultativo";
  if (ultimo !== undefined) {
    const base = facultativo ? 6 : 12;
    cen.push({ rotulo: facultativo ? "Facultativo: 6 meses" : "Regra geral: 12 meses", mantemAte: ate(ultimo, base), cobreFato: fato <= ate(ultimo, base), hipotese: false, base: `última contribuição ${brYm(ultimo)}` });
    if (!facultativo && contadas >= 120) cen.push({ rotulo: "+12 meses: mais de 120 contribuições sem perda", mantemAte: ate(ultimo, 24), cobreFato: fato <= ate(ultimo, 24), hipotese: false, base: `${contadas} contribuições seguidas sem perda` });
    if (!facultativo && EMPREGO.includes(tipoUltimo as TipoFiliado)) {
      const n = contadas >= 120 ? 36 : 24;
      cen.push({ rotulo: `+12 meses por desemprego involuntário (total ${n})`, mantemAte: ate(ultimo, n), cobreFato: fato <= ate(ultimo, n), hipotese: true, base: "exige prova do desemprego (SINE, seguro-desemprego ou outros meios aceitos)" });
    }
  }
  // Contribuiu como facultativo depois de deixar uma atividade obrigatória: os 12 meses contados do fim
  // da atividade obrigatória também podem ser alegados (tese; conferir).
  if (facultativo) {
    const obrig = anteriores.filter((m) => { const t = tipoDe(m); return t && t !== "facultativo" && t !== "beneficio"; }).at(-1);
    if (obrig !== undefined) {
      const n = contadas >= 120 ? 24 : 12;
      cen.push({ rotulo: `${n} meses após a última atividade obrigatória`, mantemAte: ate(obrig, n), cobreFato: fato <= ate(obrig, n), hipotese: true, base: `última contribuição como segurado(a) obrigatório(a) em ${brYm(obrig)}; tese a conferir` });
    }
  }
  if (baseIncap !== undefined && (ultimo === undefined || baseIncap >= ultimo)) {
    cen.push({ rotulo: "12 meses após cessar benefício por incapacidade", mantemAte: ate(baseIncap, 12), cobreFato: fato <= ate(baseIncap, 12), hipotese: false, base: `benefício cessado em ${br(fimIncapacidade)} (art. 15, II)` });
  }
  void recs;
  const certo = cen.filter((c) => !c.hipotese).some((c) => c.cobreFato);
  const hipotese = cen.some((c) => c.hipotese && c.cobreFato);
  return {
    situacao: certo ? "periodo_de_graca" : "perdida",
    texto: certo
      ? `Na data do fato (${br(fato)}) estava no período de graça: mantinha a qualidade de segurado(a).`
      : hipotese
        ? `Pela regra geral, a qualidade já tinha sido perdida em ${br(fato)}, mas pode ser mantida se houver prova de desemprego involuntário.`
        : `Na data do fato (${br(fato)}) a qualidade de segurado(a) já tinha sido perdida.`,
    ultimaContribuicao: ultimo !== undefined ? brYm(ultimo) : undefined,
    cenarios: cen,
  };
}

// ---------- aposentadoria: EC 103/2019 ----------
interface EntradaApos { sexo: "F" | "M"; nascimento: Ymd; der: Ymd; tempoDias: number; tempoAteReformaDias: number; carencia: number; filiadoAntesReforma: boolean }
const anosDe = (dias: number) => dias / 365.25;

export function regrasAposentadoria(e: EntradaApos): RegraAposentadoria[] {
  const F = e.sexo === "F";
  const req = F ? 30 : 35;
  const t2019 = anosDe(e.tempoAteReformaDias);
  const falta2019 = Math.max(0, req - t2019);
  const ano = (d: Ymd) => Number(d.slice(0, 4));
  const pontos = (y: number) => Math.min(F ? 100 : 105, (F ? 86 : 96) + Math.max(0, y - 2019));
  const idadeMin16 = (y: number) => Math.min(F ? 62 : 65, (F ? 56 : 61) + 0.5 * Math.max(0, y - 2019));
  const idade18 = (y: number) => (F ? Math.min(62, 60 + 0.5 * Math.max(0, y - 2019)) : 65);

  // Projeção: continua contribuindo depois da DER (cada dia a mais soma tempo e idade).
  type Teste = (data: Ymd, idade: number, tempo: number, carencia: number) => boolean;
  const projetar = (teste: Teste): Ymd | undefined => {
    for (let k = 0; k <= 12 * 30; k++) {
      const t = Date.UTC(ano(e.der), Number(e.der.slice(5, 7)) - 1 + k, Number(e.der.slice(8, 10)));
      const data = fmtYmd(t);
      const extraDias = Math.round((t - toUtc(e.der)) / DAY);
      if (teste(data, idadeDecimal(e.nascimento, data), anosDe(e.tempoDias + extraDias), e.carencia + k)) return data;
    }
    return undefined;
  };
  const regra = (nome: string, requisito: string, teste: Teste, nota?: string): RegraAposentadoria => {
    const agora = teste(e.der, idadeDecimal(e.nascimento, e.der), anosDe(e.tempoDias), e.carencia);
    return { regra: nome, requisito, cumpre: agora, quando: agora ? e.der : projetar(teste), nota };
  };
  const out: RegraAposentadoria[] = [];

  // Direito adquirido até 13/11/2019.
  const idade2019 = idadeEm(e.nascimento, REFORMA);
  const adqTempo = t2019 >= req;
  const adqIdade = idade2019 >= (F ? 60 : 65) && e.carencia >= 180 && t2019 >= 15;
  out.push({ regra: "Direito adquirido (até 13/11/2019)", requisito: `${req} anos de contribuição ou ${F ? 60 : 65} anos de idade + 180 contribuições até 13/11/2019`, cumpre: adqTempo || adqIdade, quando: adqTempo || adqIdade ? REFORMA : undefined, nota: adqTempo ? "por tempo de contribuição (regras anteriores à Reforma)" : adqIdade ? "por idade (regras anteriores à Reforma)" : undefined });

  if (e.filiadoAntesReforma) {
    out.push(regra("Transição por pontos (art. 15)", `${req} anos de contribuição + pontos (idade + tempo) da tabela: ${pontos(ano(e.der))} em ${ano(e.der)}`,
      (d, i, t, c) => t >= req && c >= 180 && i + t >= pontos(ano(d))));
    out.push(regra("Transição por idade mínima progressiva (art. 16)", `${req} anos de contribuição + idade mínima: ${idadeMin16(ano(e.der))} anos em ${ano(e.der)}`,
      (d, i, t, c) => t >= req && c >= 180 && i >= idadeMin16(ano(d))));
    if (t2019 > req - 2) {
      out.push(regra("Transição com pedágio de 50% (art. 17)", `${req} anos + pedágio de ${(falta2019 * 0.5 * 12).toFixed(0)} mês(es) (50% do que faltava em 13/11/2019), sem idade mínima; com fator previdenciário`,
        (_d, _i, t, c) => c >= 180 && t >= req + falta2019 * 0.5));
    } else {
      out.push({ regra: "Transição com pedágio de 50% (art. 17)", requisito: `só para quem tinha mais de ${req - 2} anos de contribuição em 13/11/2019`, cumpre: false, nota: `tinha ${t2019.toFixed(1)} anos em 13/11/2019` });
    }
    out.push(regra("Transição com pedágio de 100% (art. 20)", `${F ? 57 : 60} anos de idade + ${req} anos + pedágio de ${(falta2019 * 12).toFixed(0)} mês(es) (100% do que faltava em 13/11/2019)`,
      (_d, i, t, c) => c >= 180 && i >= (F ? 57 : 60) && t >= req + falta2019));
    out.push(regra("Transição da aposentadoria por idade (art. 18)", `${idade18(ano(e.der))} anos de idade + 15 anos de contribuição + 180 contribuições`,
      (d, i, t, c) => i >= idade18(ano(d)) && t >= 15 && c >= 180));
  }
  out.push(regra("Regra permanente (art. 19)", `${F ? 62 : 65} anos de idade + ${F ? 15 : 20} anos de contribuição${e.filiadoAntesReforma && !F ? " (para filiados antes da Reforma, a transição do art. 18 exige 15 anos)" : ""}`,
    (_d, i, t, c) => i >= (F ? 62 : 65) && t >= (F ? 15 : 20) && c >= 180));
  return out;
}

// ---------- requisitos por benefício (referência, não decisão) ----------
function requisitosBeneficios(carencia: number, q: ResultadoQualidade, d: CnisDados, fato: Ymd) {
  const segurado = q.situacao === "em_atividade" || q.situacao === "em_beneficio" || q.situacao === "periodo_de_graca";
  const qual = segurado ? "qualidade mantida" : q.situacao === "perdida" ? "qualidade perdida (ver cenários)" : "sem contribuições";
  const tiposNoFato = new Set(d.vinculos.filter((v) => v.inicio <= fato && (!v.fim || v.fim >= fato)).map((v) => v.tipo));
  return [
    { beneficio: "Auxílio por incapacidade / aposentadoria por incapacidade", exigencia: "qualidade de segurado na data de início da incapacidade + 12 contribuições (dispensada em acidente de qualquer natureza e doenças da lista)", situacao: `${qual}; ${carencia} contribuição(ões) ${carencia >= 12 ? "≥ 12" : "< 12"}` },
    { beneficio: "Salário-maternidade", exigencia: "qualidade de segurada na data do parto. Empregada, doméstica e avulsa: sem carência. Contribuinte individual, facultativa e segurada especial: a exigência de 10 contribuições foi afastada pelo STF (ADI 2110); confira a regra vigente para o caso", situacao: `${qual}${tiposNoFato.size ? `; na data: ${[...tiposNoFato].join(", ")}` : ""}` },
    { beneficio: "Pensão por morte (do segurado falecido)", exigencia: "qualidade de segurado do falecido na data do óbito (sem carência). Para cônjuge/companheiro(a) receber por mais de 4 meses: 18 contribuições e 2 anos de casamento/união", situacao: `${qual}; ${carencia} contribuição(ões) ${carencia >= 18 ? "≥ 18" : "< 18"}` },
    { beneficio: "Auxílio-reclusão", exigencia: "qualidade de segurado + 24 contribuições + baixa renda", situacao: `${qual}; ${carencia} contribuição(ões) ${carencia >= 24 ? "≥ 24" : "< 24"}` },
    { beneficio: "BPC/LOAS", exigencia: "benefício assistencial: não depende de contribuições (idade 65+ ou deficiência + baixa renda)", situacao: "não se aplica a carência" },
  ];
}

// ---------- resumo em texto (para colar no parecer/petição) ----------
export function resumoTexto(r: ResultadoCnis, nome?: string): string {
  const L = [
    `PRÉ-ANÁLISE DO CNIS${nome ? ` – ${nome}` : ""} (rascunho para conferência)`,
    `Data de referência: ${br(r.dataFato)}${r.idade !== undefined ? ` · idade: ${r.idade} anos` : ""}`,
    "",
    `Tempo de contribuição: ${r.tempoTexto} (até 13/11/2019: ${amdTexto(r.tempoAteReformaDias)})`,
    `Carência: ${r.carencia} contribuição(ões)${r.comPendentes.carencia !== r.carencia ? ` (${r.comPendentes.carencia} com os períodos pendentes)` : ""}`,
    `Qualidade de segurado: ${r.qualidade.texto}`,
    ...r.qualidade.cenarios.map((c) => `  - ${c.rotulo}: mantém até ${br(c.mantemAte)}${c.cobreFato ? " (cobre a data)" : ""}${c.hipotese ? " [hipótese]" : ""}`),
    "",
    ...(r.pendencias.length ? ["Pendências:", ...r.pendencias.map((p) => `  - ${p.texto}`), ""] : []),
    ...(r.aposentadoria ? ["Aposentadoria (EC 103/2019):", ...r.aposentadoria.map((a) => `  - ${a.regra}: ${a.cumpre ? "CUMPRE" : a.quando ? `cumpriria em ${br(a.quando)} se continuar contribuindo` : "não cumpre"}`), ""] : []),
    ...r.ressalvas.map((x) => `Obs.: ${x}`),
  ];
  return L.join("\n");
}

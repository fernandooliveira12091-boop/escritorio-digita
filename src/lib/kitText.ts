// Textos do kit do cliente: procuração, declaração de hipossuficiência e contrato de honorários.
// Funções puras (sem React nem JSZip): recebem os dados do formulário e devolvem os parágrafos.

export type Sexo = "F" | "M";
export type EstadoCivil = "" | "solteiro" | "casado" | "divorciado" | "viuvo" | "separado" | "uniao";

export interface KitCliente {
  nome: string;
  sexo: Sexo;
  nacionalidade: string;
  estadoCivil: EstadoCivil;
  profissao: string;
  nascimento: string; // yyyy-MM-dd
  naturalidade: string;
  filiacao: string;
  rg: string;
  rgOrgao: string;
  cpf: string;
  nit: string;
  endereco: string;
  cep: string;
  telefone: string;
  email: string;
}

export type BaseHonorarios = "total" | "atrasados";

export interface KitCaso {
  beneficioId: string;
  /** Trecho da Cláusula Primeira, ex.: "à concessão do benefício de SALÁRIO-MATERNIDADE". */
  objeto: string;
  /** Nome curto usado na Cláusula Segunda, ex.: "salário-maternidade". */
  nomeBeneficio: string;
  condicao: string;
  fato: string;
  percentual: number;
  base: BaseHonorarios;
  parcelas: number;
  documentos: string;
  cidade: string;
  data: string; // yyyy-MM-dd
  advogadoIds: string[];
}

export interface KitAdvogado {
  id: string;
  nome: string;
  sexo: Sexo;
  estadoCivil: EstadoCivil;
  oab: string;
  telefone: string;
  email: string;
}

export interface KitEscritorio {
  advogados: KitAdvogado[];
  /** Advogado que assina o contrato como CONTRATADO. */
  contratadoId: string;
  contratadoRg: string;
  contratadoCpf: string;
  endereco: string;
  /** Dados bancários e PIX para o pagamento dos honorários. */
  banco: string;
}

export const DEFAULT_ESCRITORIO: KitEscritorio = {
  advogados: [
    { id: "adv_fernando", nome: "FERNANDO PEREIRA OLIVEIRA", sexo: "M", estadoCivil: "solteiro", oab: "OAB/DF nº 70.620", telefone: "(61) 98137-0815", email: "fernandoolliveiradv@gmail.com" },
    { id: "adv_marciele", nome: "MARCIELE DA SILVA CUNHA", sexo: "F", estadoCivil: "solteiro", oab: "OAB/DF nº 72.727", telefone: "(61) 999733-5640", email: "marcielecunhaadv@gmail.com" },
  ],
  contratadoId: "adv_fernando",
  contratadoRg: "",
  contratadoCpf: "",
  endereco: "Qd 35 Sul – Lote 17, Águas Claras – DF, CEP 71931-180",
  banco: "",
};

export const EMPTY_CLIENTE: KitCliente = {
  nome: "", sexo: "F", nacionalidade: "", estadoCivil: "", profissao: "", nascimento: "", naturalidade: "", filiacao: "",
  rg: "", rgOrgao: "", cpf: "", nit: "", endereco: "", cep: "", telefone: "", email: "",
};

export interface Beneficio {
  id: string;
  label: string;
  objeto: string;
  nome: string;
  base: BaseHonorarios;
  parcelas: number;
  documentos: string;
  condicaoDica: string;
  fatoDica: string;
}

const DOC_BASE = "documentos pessoais, comprovante de residência";

export const BENEFICIOS: Beneficio[] = [
  { id: "maternidade", label: "Salário-maternidade", objeto: "à concessão do benefício de SALÁRIO-MATERNIDADE", nome: "salário-maternidade", base: "total", parcelas: 0,
    documentos: `${DOC_BASE}, certidão de nascimento da criança e documentos que comprovem a qualidade de segurada`,
    condicaoDica: "segurada especial (pescadora artesanal)", fatoDica: "do nascimento de sua filha, Maria, ocorrido em 29/07/2026" },
  { id: "incapacidade", label: "Auxílio por incapacidade temporária (auxílio-doença)", objeto: "à concessão do benefício de AUXÍLIO POR INCAPACIDADE TEMPORÁRIA", nome: "auxílio por incapacidade temporária", base: "total", parcelas: 0,
    documentos: `${DOC_BASE}, CTPS, laudos, exames, atestados e receitas médicas`,
    condicaoDica: "segurado empregado", fatoDica: "da incapacidade para o trabalho decorrente de hérnia de disco" },
  { id: "invalidez", label: "Aposentadoria por incapacidade permanente", objeto: "à concessão do benefício de APOSENTADORIA POR INCAPACIDADE PERMANENTE", nome: "aposentadoria por incapacidade permanente", base: "atrasados", parcelas: 0,
    documentos: `${DOC_BASE}, CTPS, laudos, exames, atestados e receitas médicas`,
    condicaoDica: "segurado empregado", fatoDica: "da incapacidade total e permanente para o trabalho" },
  { id: "acidente", label: "Auxílio-acidente", objeto: "à concessão do benefício de AUXÍLIO-ACIDENTE", nome: "auxílio-acidente", base: "atrasados", parcelas: 0,
    documentos: `${DOC_BASE}, CTPS, CAT (se houver), boletim de ocorrência, laudos e exames médicos`,
    condicaoDica: "segurado empregado", fatoDica: "das sequelas do acidente sofrido em 10/03/2025" },
  { id: "idade", label: "Aposentadoria por idade", objeto: "à concessão do benefício de APOSENTADORIA POR IDADE", nome: "aposentadoria por idade", base: "atrasados", parcelas: 0,
    documentos: `${DOC_BASE}, CTPS, carnês e comprovantes de contribuição e extrato do CNIS`,
    condicaoDica: "segurada urbana", fatoDica: "" },
  { id: "rural", label: "Aposentadoria por idade rural", objeto: "à concessão do benefício de APOSENTADORIA POR IDADE RURAL", nome: "aposentadoria por idade rural", base: "atrasados", parcelas: 0,
    documentos: `${DOC_BASE}, autodeclaração de segurado especial, documentos da atividade rural (CAF/DAP, notas, contratos, ITR) e extrato do CNIS`,
    condicaoDica: "segurada especial (trabalhadora rural)", fatoDica: "" },
  { id: "tempo", label: "Aposentadoria (tempo de contribuição / regras de transição)", objeto: "à concessão de APOSENTADORIA (pela regra permanente ou de transição mais vantajosa da Emenda Constitucional nº 103/2019)", nome: "aposentadoria", base: "atrasados", parcelas: 0,
    documentos: `${DOC_BASE}, CTPS, carnês e comprovantes de contribuição, PPP e laudos de atividade especial (se houver) e extrato do CNIS`,
    condicaoDica: "", fatoDica: "" },
  { id: "bpc_idoso", label: "BPC/LOAS — pessoa idosa", objeto: "à concessão do BENEFÍCIO DE PRESTAÇÃO CONTINUADA (BPC/LOAS) à pessoa idosa", nome: "benefício de prestação continuada", base: "atrasados", parcelas: 0,
    documentos: `${DOC_BASE}, inscrição atualizada no CadÚnico e documentos de todos os membros do grupo familiar`,
    condicaoDica: "", fatoDica: "" },
  { id: "bpc_deficiencia", label: "BPC/LOAS — pessoa com deficiência", objeto: "à concessão do BENEFÍCIO DE PRESTAÇÃO CONTINUADA (BPC/LOAS) à pessoa com deficiência", nome: "benefício de prestação continuada", base: "atrasados", parcelas: 0,
    documentos: `${DOC_BASE}, inscrição atualizada no CadÚnico, documentos do grupo familiar, laudos, exames e relatórios médicos`,
    condicaoDica: "", fatoDica: "" },
  { id: "pensao", label: "Pensão por morte", objeto: "à concessão do benefício de PENSÃO POR MORTE", nome: "pensão por morte", base: "atrasados", parcelas: 0,
    documentos: `${DOC_BASE}, certidão de óbito, documentos do(a) falecido(a) e provas do vínculo (certidão de casamento, união estável ou nascimento)`,
    condicaoDica: "dependente (cônjuge/companheira)", fatoDica: "do falecimento de seu companheiro, João, ocorrido em 05/05/2026" },
  { id: "reclusao", label: "Auxílio-reclusão", objeto: "à concessão do benefício de AUXÍLIO-RECLUSÃO", nome: "auxílio-reclusão", base: "atrasados", parcelas: 0,
    documentos: `${DOC_BASE}, certidão de recolhimento prisional e provas da dependência`,
    condicaoDica: "dependente", fatoDica: "" },
  { id: "revisao", label: "Revisão de benefício", objeto: "à revisão do benefício previdenciário recebido", nome: "revisão do benefício", base: "atrasados", parcelas: 0,
    documentos: `${DOC_BASE}, carta de concessão, extrato do CNIS e documentos que comprovem os períodos e salários não considerados`,
    condicaoDica: "", fatoDica: "" },
  { id: "outro", label: "Outro (escrever)", objeto: "", nome: "", base: "total", parcelas: 0,
    documentos: `${DOC_BASE}`,
    condicaoDica: "", fatoDica: "" },
];

export function casoDoBeneficio(b: Beneficio, prev?: Partial<KitCaso>): KitCaso {
  return {
    beneficioId: b.id, objeto: b.objeto, nomeBeneficio: b.nome, condicao: "", fato: "", percentual: prev?.percentual ?? 30,
    base: b.base, parcelas: b.parcelas, documentos: b.documentos, cidade: prev?.cidade ?? "Brasília-DF",
    data: prev?.data ?? hojeIso(), advogadoIds: prev?.advogadoIds ?? DEFAULT_ESCRITORIO.advogados.map((a) => a.id),
  };
}

export function hojeIso(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ---------- utilidades de texto ----------
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const UNID = ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const DEZ = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];

/** Número por extenso de 0 a 100 (masculino). */
export function extenso(n: number): string {
  n = Math.round(n);
  if (n === 100) return "cem";
  if (n < 0 || n > 100) return String(n);
  if (n < 20) return UNID[n];
  const d = Math.floor(n / 10), u = n % 10;
  return u ? `${DEZ[d]} e ${UNID[u]}` : DEZ[d];
}

export const dataBr = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso);
export function dataExtenso(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso;
  return `${Number(iso.slice(8, 10))} de ${MESES[Number(iso.slice(5, 7)) - 1]} de ${iso.slice(0, 4)}`;
}

export function fmtCpf(v: string) {
  const d = v.replace(/\D/g, "");
  return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : v.trim();
}

const ESTADO: Record<Exclude<EstadoCivil, "">, [string, string]> = {
  solteiro: ["solteira", "solteiro"], casado: ["casada", "casado"], divorciado: ["divorciada", "divorciado"],
  viuvo: ["viúva", "viúvo"], separado: ["separada judicialmente", "separado judicialmente"], uniao: ["em união estável", "em união estável"],
};
export const ESTADOS_CIVIS: { id: EstadoCivil; label: string }[] = [
  { id: "", label: "Não informar" }, { id: "solteiro", label: "Solteiro(a)" }, { id: "casado", label: "Casado(a)" },
  { id: "uniao", label: "União estável" }, { id: "divorciado", label: "Divorciado(a)" }, { id: "separado", label: "Separado(a) judicialmente" }, { id: "viuvo", label: "Viúvo(a)" },
];

const g = (s: Sexo, f: string, m: string) => (s === "F" ? f : m);
const estadoCivil = (s: Sexo, e: EstadoCivil) => (e ? ESTADO[e][s === "F" ? 0 : 1] : "");

/** "na Rua...", "no Setor...", "em ..." conforme a primeira palavra do endereço. */
export function preposicaoEndereco(end: string) {
  const w = end.trim().split(/[\s,.]+/)[0]?.toLowerCase() ?? "";
  const fem = ["rua", "r", "avenida", "av", "travessa", "tv", "rodovia", "quadra", "qd", "estrada", "praça", "alameda", "vila", "chácara", "fazenda", "colônia", "comunidade", "vicinal", "linha", "área", "qn", "qs", "qr", "qnm", "qnn", "qno", "qnp", "qnq", "qnr", "qe", "qi", "ql", "sqn", "sqs", "shin", "shis"];
  const masc = ["setor", "conjunto", "condomínio", "cond", "povoado", "sítio", "assentamento", "residencial", "loteamento", "bairro", "lote", "núcleo", "beco", "largo", "parque", "jardim", "distrito", "acampamento", "km"];
  if (fem.includes(w)) return "na";
  if (masc.includes(w)) return "no";
  return "em";
}

const ok = (v: string) => v.trim().length > 0;
const LACUNA = "__________";
const val = (v: string) => (ok(v) ? v.trim() : LACUNA);

/** Run de texto: string = normal; [string] = negrito. */
export type Run = string | [string];
export interface Para { k: string; runs: Run[] }
export interface DocGerado { nome: string; arquivo: "procuracao" | "declaracao" | "contrato"; paras: Para[]; faltando: string[] }

function faltandoCliente(c: KitCliente, extra: (keyof KitCliente)[] = []) {
  const label: Partial<Record<keyof KitCliente, string>> = { nome: "nome", cpf: "CPF", endereco: "endereço", rg: "RG", nit: "NIT" };
  return (["nome", "cpf", "endereco", ...extra] as (keyof KitCliente)[]).filter((k) => !ok(String(c[k] ?? ""))).map((k) => label[k] ?? k);
}

function partesQualificacao(c: KitCliente, o: { nascimento?: boolean; naturalidade?: boolean; filiacao?: boolean; nit?: boolean; contato?: boolean }) {
  const s = c.sexo;
  const p: string[] = [ok(c.nacionalidade) ? c.nacionalidade.trim() : g(s, "brasileira", "brasileiro")];
  if (c.estadoCivil) p.push(estadoCivil(s, c.estadoCivil));
  if (ok(c.profissao)) p.push(c.profissao.trim());
  if (o.nascimento && ok(c.nascimento)) p.push(`${g(s, "nascida", "nascido")} em ${dataBr(c.nascimento)}`);
  if (o.naturalidade && ok(c.naturalidade)) p.push(`natural de ${c.naturalidade.trim()}`);
  if (o.filiacao && ok(c.filiacao)) p.push(`${g(s, "filha", "filho")} de ${c.filiacao.trim()}`);
  if (ok(c.rg)) p.push(`${g(s, "portadora", "portador")} do RG nº ${c.rg.trim()}${ok(c.rgOrgao) ? ` ${c.rgOrgao.trim()}` : ""}`);
  p.push(`${g(s, "inscrita", "inscrito")} no CPF sob o nº ${ok(c.cpf) ? fmtCpf(c.cpf) : LACUNA}${o.nit && ok(c.nit) ? ` e no NIT sob o nº ${c.nit.trim()}` : ""}`);
  const end = ok(c.endereco) ? `${preposicaoEndereco(c.endereco)} ${c.endereco.trim()}` : `em ${LACUNA}`;
  p.push(`residente e ${g(s, "domiciliada", "domiciliado")} ${end}${ok(c.cep) ? `, CEP ${c.cep.trim()}` : ""}`);
  if (o.contato && ok(c.telefone)) p.push(`telefone celular ${c.telefone.trim()}`);
  if (o.contato && ok(c.email)) p.push(`endereço eletrônico: ${c.email.trim()}`);
  return p;
}

const assinatura = (k: { sign: string; signSub: string }, nome: string, sub: string): Para[] => [
  { k: k.sign, runs: [[val(nome).toUpperCase()]] },
  { k: k.signSub, runs: [sub] },
];

// ---------- procuração ----------
export function procuracao(c: KitCliente, caso: KitCaso, esc: KitEscritorio): DocGerado {
  const advs = esc.advogados.filter((a) => caso.advogadoIds.includes(a.id));
  const um = advs.length === 1;
  const da = g(c.sexo, "da outorgante", "do outorgante");
  const outorgados: Run[] = [[um ? (advs[0].sexo === "F" ? "OUTORGADA: " : "OUTORGADO: ") : "OUTORGADOS: "]];
  advs.forEach((a, i) => {
    if (i) outorgados.push("; ");
    outorgados.push([a.nome.toUpperCase()]);
    const parts = [g(a.sexo, "brasileira", "brasileiro"), estadoCivil(a.sexo, a.estadoCivil), g(a.sexo, "advogada", "advogado"),
      `${g(a.sexo, "inscrita", "inscrito")} na ${a.oab}`, ok(a.telefone) ? `telefone profissional ${a.telefone}` : "", ok(a.email) ? `endereço eletrônico: ${a.email}` : ""].filter(Boolean);
    outorgados.push(`, ${parts.join(", ").replace(/, (endereço eletrônico)/, " e $1")}`);
  });
  outorgados.push(".");
  const paras: Para[] = [
    { k: "title", runs: [["PROCURAÇÃO"]] },
    { k: "intro", runs: [["Pelo presente instrumento particular de mandato por mim abaixo assinado:"]] },
    { k: "party", runs: [["OUTORGANTE: "], [val(c.nome).toUpperCase()], `, ${partesQualificacao(c, { nascimento: true, naturalidade: true, filiacao: true, nit: true }).join(", ")}.`] },
    { k: "party", runs: outorgados },
    { k: "heading", runs: [["PODERES GERAIS"]] },
    { k: "body", runs: ["Por este instrumento particular de mandato, constituo ", [um ? g(advs[0].sexo, "a patrona acima qualificada", "o patrono acima qualificado") : "os patronos acima qualificados"], `, conferindo-${um ? "lhe" : "lhes"} poderes para o foro em geral, com as cláusulas `, ["ad judicia et extra"], `, podendo atuar administrativa e judicialmente, em qualquer juízo, instância ou Tribunal, bem como perante as repartições públicas federais, estaduais e municipais, ficando ${um ? g(advs[0].sexo, "autorizada", "autorizado") : "autorizados"} a substabelecer, com ou sem reserva de poderes, e a praticar todos os atos necessários e convenientes ao bom e fiel cumprimento do presente mandato, postulando tudo o que for necessário em nome e na defesa dos interesses ${da}.`] },
    { k: "heading2", runs: [["PODERES ESPECÍFICOS"]] },
    { k: "body", runs: [`Outrossim, confiro ${um ? g(advs[0].sexo, "à advogada constituída", "ao advogado constituído") : "aos advogados constituídos"} poderes especiais para confessar, reconhecer a procedência do pedido, transigir, renunciar ao direito sobre o qual se funda a ação, receber e dar quitação, levantar e sacar alvarás, firmar compromissos, assinar declaração de hipossuficiência econômica, retirar autos de cartórios judiciais e de repartições públicas, inclusive podendo substabelecer, no todo ou em parte, com ou sem reserva de iguais poderes, dando tudo por bom, firme e valioso, nos termos do artigo 105 do Código de Processo Civil.`] },
    { k: "date", runs: [`${caso.cidade.trim() || "Brasília-DF"}, ${dataExtenso(caso.data)}.`] },
    ...assinatura({ sign: "sign", signSub: "signSub" }, c.nome, `CPF nº ${ok(c.cpf) ? fmtCpf(c.cpf) : LACUNA}`),
  ];
  const faltando = faltandoCliente(c);
  if (!advs.length) faltando.push("advogado(s) outorgado(s)");
  return { nome: "Procuração", arquivo: "procuracao", paras, faltando };
}

// ---------- declaração de hipossuficiência ----------
export function declaracao(c: KitCliente, caso: KitCaso): DocGerado {
  const s = c.sexo;
  const paras: Para[] = [
    { k: "blank", runs: [] },
    { k: "title", runs: [["DECLARAÇÃO DE HIPOSSUFICIÊNCIA"]] },
    { k: "blank", runs: [] },
    { k: "body", runs: ["Eu, ", [val(c.nome).toUpperCase()], `, ${partesQualificacao(c, { contato: true }).join(", ")}, `, ["DECLARO"], ", para todos os fins de direito e sob as penas da lei, ser pobre na acepção jurídica da palavra, não podendo arcar com as custas e despesas processuais sem prejuízo do próprio sustento e do de minha família, para fins de pleitear os ", ["BENEFÍCIOS DA GRATUIDADE DA JUSTIÇA"], ", previstos no inciso LXXIV do art. 5º da Constituição Federal, c/c o art. 98 do Código de Processo Civil."] },
    { k: "body", runs: [`A presente declaração é feita sob as penas da Lei nº 13.105/2015 e da Lei nº 7.115/83, estando ${g(s, "a declarante ciente", "o declarante ciente")} de que, em caso de falsidade, ficará ${g(s, "sujeita", "sujeito")} às sanções criminais, civis e administrativas previstas na legislação própria.`] },
    { k: "blank", runs: [] },
    { k: "date", runs: [`${caso.cidade.trim() || "Brasília-DF"}, ${dataExtenso(caso.data)}.`] },
    { k: "blank", runs: [] },
    { k: "blank", runs: [] },
    { k: "line", runs: ["_______________________________________________________"] },
    ...assinatura({ sign: "sign", signSub: "signSub" }, c.nome, `CPF ${ok(c.cpf) ? fmtCpf(c.cpf) : LACUNA}`),
  ];
  return { nome: "Declaração de hipossuficiência", arquivo: "declaracao", paras, faltando: faltandoCliente(c) };
}

// ---------- contrato de honorários ----------
export function baseHonorariosTexto(caso: KitCaso) {
  const pct = `${caso.percentual}% (${extenso(caso.percentual)} por cento)`;
  const nome = caso.nomeBeneficio.trim() || "benefício";
  if (caso.base === "total") return { pct, texto: `${pct} sobre o valor total efetivamente recebido em razão do benefício de ${nome}, incluindo parcelas pagas, valores atrasados, correção monetária e juros`, credito: "de cada parcela do benefício" };
  const n = Math.max(0, Math.round(caso.parcelas || 0));
  const extra = n ? `, acrescido do valor das ${n} (${extenso(n).replace(/^um$/, "uma").replace(/dois$/, "duas")}) primeiras parcelas mensais pagas após a implantação do benefício` : "";
  return {
    pct,
    texto: `${pct} sobre o valor dos atrasados recebidos em razão do benefício de ${nome}, assim entendidas as parcelas vencidas até a implantação do benefício, incluindo correção monetária e juros${extra}`,
    credito: n ? "dos valores atrasados e de cada uma das parcelas mensais incluídas na base de cálculo" : "dos valores atrasados",
  };
}

export function contrato(c: KitCliente, caso: KitCaso, esc: KitEscritorio): DocGerado {
  const s = c.sexo;
  const A = g(s, "a", "o"), Ac = g(s, "A", "O"), AO = g(s, "à", "ao"), DA = g(s, "da", "do"), PELA = g(s, "pela", "pelo");
  const adv = esc.advogados.find((a) => a.id === esc.contratadoId) ?? esc.advogados[0];
  const as = adv?.sexo ?? "M";
  const ADV = { o: g(as, "a", "o"), O: g(as, "A", "O"), ao: g(as, "à", "ao"), do: g(as, "da", "do") };
  const CONTRATADO = g(as, "CONTRATADA", "CONTRATADO");
  const h = baseHonorariosTexto(caso);
  const banco = esc.banco.trim() ? `mediante depósito ou transferência bancária na seguinte conta: ${esc.banco.trim()}, ou diretamente ${ADV.ao} ${CONTRATADO}` : `mediante depósito ou transferência bancária na conta indicada ${ADV.do === "da" ? "pela" : "pelo"} ${CONTRATADO}, ou diretamente ${ADV.ao} ${CONTRATADO}`;
  const objeto = caso.objeto.trim() || LACUNA;
  const naoExito = caso.beneficioId === "revisao" ? "caso a revisão não seja obtida" : "caso o benefício não seja concedido";
  const clausula = (titulo: string, resto: string): Para => ({ k: "body", runs: [[titulo], resto] });
  const item = (t: string): Para => ({ k: "item", runs: [t] });

  const paras: Para[] = [
    { k: "title", runs: [["CONTRATO DE PRESTAÇÃO DE SERVIÇOS E HONORÁRIOS ADVOCATÍCIOS"]] },
    { k: "intro", runs: ["Pelo presente instrumento particular de contrato:"] },
    { k: "body", runs: [
      [val(adv?.nome ?? "").toUpperCase()],
      `, ${g(as, "inscrita", "inscrito")} na ${adv?.oab ?? LACUNA}, ${g(as, "portadora", "portador")} do RG ${val(esc.contratadoRg)} e do CPF n° ${ok(esc.contratadoCpf) ? fmtCpf(esc.contratadoCpf) : LACUNA}, endereço eletrônico: ${adv?.email ?? LACUNA}, com escritório profissional à ${val(esc.endereco)}, ${g(as, "doravante denominada", "doravante denominado")} ${CONTRATADO}, convenciona e contrata com `,
      [val(c.nome).toUpperCase()],
      `, ${partesQualificacao(c, {}).join(", ")}, ${g(s, "doravante denominada", "doravante denominado")} CONTRATANTE, o seguinte:`,
    ] },
    clausula("CLÁUSULA PRIMEIRA", ` – ${ADV.O} ${CONTRATADO} compromete-se a prestar serviços advocatícios visando ${objeto} ${AO} CONTRATANTE${ok(caso.condicao) ? `, na condição de ${caso.condicao.trim()}` : ""}${ok(caso.fato) ? `, em razão ${caso.fato.trim().replace(/^em razão\s+/i, "")}` : ""}. A atuação será realizada, em primeiro lugar, na via administrativa, mediante requerimento e acompanhamento do benefício perante o Instituto Nacional do Seguro Social – INSS, incluindo o cumprimento de exigências e a interposição de recursos perante o Conselho de Recursos da Previdência Social – CRPS, quando cabíveis. Somente se for o caso, diante do indeferimento, da demora injustificada na análise ou da concessão em valor inferior ao devido, ${ADV.o} ${CONTRATADO} promoverá a judicialização da demanda, com o ajuizamento e acompanhamento da ação competente perante a Justiça Federal ou o Juizado Especial Federal.`),
    clausula("PARÁGRAFO ÚNICO", " – Estão incluídas no objeto deste contrato a fase de cumprimento de sentença e a expedição de Requisição de Pequeno Valor (RPV) ou precatório. Não estão incluídos outros benefícios previdenciários ou assistenciais, ações autônomas ou quaisquer outros processos, que dependerão de contratação específica."),
    clausula("CLÁUSULA SEGUNDA", ` – DOS HONORÁRIOS ADVOCATÍCIOS – Em contraprestação aos serviços profissionais ora pactuados, ${A} CONTRATANTE pagará ${ADV.ao} ${CONTRATADO}, exclusivamente a título de honorários de êxito, o percentual de ${h.texto}. O mesmo percentual de ${h.pct} permanecerá aplicável caso seja necessária a judicialização da demanda, não havendo cobrança adicional de honorários contratuais em razão da mudança para a via judicial. Nada será devido a título de honorários contratuais ${naoExito}.`),
    clausula("PARÁGRAFO PRIMEIRO", ` – Na via administrativa, os honorários serão pagos em até 5 (cinco) dias úteis após o crédito ${h.credito} na conta ${DA} CONTRATANTE, ${banco}.`),
    clausula("PARÁGRAFO SEGUNDO", ` – Na via judicial, ${A} CONTRATANTE autoriza desde já o destaque dos honorários contratuais diretamente na RPV ou no precatório, nos termos do art. 22, § 4º, da Lei nº 8.906/94, juntando-se aos autos o presente contrato.`),
    clausula("PARÁGRAFO TERCEIRO", ` – Os honorários de sucumbência eventualmente fixados judicialmente, inclusive em grau recursal, pertencem exclusivamente ${ADV.ao} ${CONTRATADO}, nos termos dos arts. 22 e 23 da Lei nº 8.906/94.`),
    clausula("CLÁUSULA TERCEIRA", ` – Não estão incluídas nos honorários eventuais despesas processuais e extraprocessuais, tais como custas, certidões, cópias e deslocamentos, que, se houver, deverão ser suportadas ${PELA} CONTRATANTE, mediante prestação de contas quando solicitada, ressalvados os benefícios da gratuidade da justiça, caso deferidos.`),
    clausula("CLÁUSULA QUARTA", ` – Os honorários previstos na Cláusula Segunda poderão ser considerados (a critério ${ADV.do} ${CONTRATADO}) automaticamente vencidos e imediatamente exigíveis, calculados sobre o valor total do benefício concedido ou a conceder, sendo passíveis de execução, sem prévia notificação ou interpelação judicial, e resguardado o direito aos honorários de sucumbência, acrescidos de multa contratual de 20% (vinte por cento), juros de mora de 1% (um por cento) ao mês e atualização monetária pelo índice INPC nos seguintes casos:`),
    item("a) recebimento de valores do benefício sem o repasse dos honorários no prazo previsto;"),
    item(`b) acordo realizado sem anuência ${ADV.do} ${CONTRATADO};`),
    item(`c) desistência do requerimento ou abandono da ação ${PELA} CONTRATANTE após a atuação ${ADV.do} ${CONTRATADO};`),
    clausula("CLÁUSULA QUINTA", ` – Fica ${ADV.o} ${CONTRATADO} ${g(as, "autorizada", "autorizado")} desde já a fazer a retenção de seus honorários quando do recebimento de valores devidos ${AO} CONTRATANTE, advindos de êxito da demanda ou de acordo, ainda que parcial.`),
    clausula("CLÁUSULA SEXTA", ` – São OBRIGAÇÕES ${DA.toUpperCase()} CONTRATANTE:`),
    item(`a) fornecer, com veracidade, as informações e a documentação necessárias ao requerimento e ao andamento do processo, tais como ${caso.documentos.trim().replace(/[.;]+$/, "") || "documentos pessoais e comprovante de residência"};`),
    item(`b) comunicar imediatamente ${ADV.ao} ${CONTRATADO} qualquer comunicação recebida do INSS, inclusive pela plataforma Meu INSS;`),
    item(`c) informar ${ADV.ao} ${CONTRATADO} o crédito de cada parcela do benefício e comparecer pessoalmente a atendimentos, entrevistas, perícias, justificações administrativas ou audiências, quando ${g(s, "convocada", "convocado")};`),
    item(`d) não celebrar acordo nem desistir do requerimento sem a ciência ${ADV.do} ${CONTRATADO};`),
    item(`e) informar ${ADV.ao} ${CONTRATADO}, antes do requerimento, eventual vínculo de emprego, outra fonte de renda, recolhimento previdenciário ou recebimento de outro benefício.`),
    clausula("CLÁUSULA SÉTIMA", ` – DA VIGÊNCIA E CONTINUIDADE DA PRESTAÇÃO DOS SERVIÇOS – ${ADV.O} ${CONTRATADO} obriga-se a promover a defesa dos interesses ${DA} CONTRATANTE no requerimento e na demanda objeto deste contrato, com diligência e dedicação, permanecendo ${g(as, "responsável", "responsável")} pelo acompanhamento processual até a decisão final e, havendo concessão, condenação ou acordo, até o efetivo recebimento dos valores, respeitados os limites deste instrumento.`),
    clausula("PARÁGRAFO ÚNICO", " – A obrigação de acompanhamento processual não se limita ao prazo de pagamento dos honorários contratados, permanecendo vigente até a conclusão da demanda, salvo rescisão por justa causa, revogação do mandato, acordo entre as partes ou impossibilidade legal de continuidade da atuação."),
    clausula("CLÁUSULA OITAVA", ` – DO USO DE FERRAMENTAS DE INTELIGÊNCIA ARTIFICIAL – ${Ac} CONTRATANTE declara-se ${g(s, "ciente", "ciente")} de que ${ADV.o} ${CONTRATADO} poderá utilizar ferramentas de inteligência artificial como apoio às atividades objeto deste contrato, tais como pesquisa de legislação e jurisprudência, organização de documentos e informações, elaboração de minutas e revisão de textos, com a finalidade de conferir maior agilidade e eficiência à prestação dos serviços.`),
    clausula("PARÁGRAFO PRIMEIRO", ` – O uso dessas ferramentas tem caráter exclusivamente auxiliar e não substitui a análise, o juízo profissional e a atuação pessoal ${ADV.do} ${CONTRATADO}, que revisará e validará todo o conteúdo antes de sua utilização, permanecendo integral e pessoalmente ${g(as, "responsável", "responsável")} pelas peças, orientações e decisões estratégicas, nos termos da Lei nº 8.906/94 e do Código de Ética e Disciplina da OAB.`),
    clausula("PARÁGRAFO SEGUNDO", ` – ${ADV.O} ${CONTRATADO} compromete-se a preservar o sigilo profissional e a proteção dos dados pessoais ${DA} CONTRATANTE, em conformidade com a Lei nº 13.709/2018 (Lei Geral de Proteção de Dados), utilizando apenas ferramentas que ofereçam condições adequadas de segurança e confidencialidade e nelas inserindo somente as informações estritamente necessárias, anonimizadas sempre que possível.`),
    clausula("PARÁGRAFO TERCEIRO", ` – O uso de ferramentas de inteligência artificial não gera custo adicional ${AO} CONTRATANTE nem altera os honorários pactuados neste instrumento.`),
    clausula("PARÁGRAFO QUARTO", ` – Em observância às recomendações do Conselho Federal da OAB sobre o uso de inteligência artificial generativa na prática jurídica, ${A} CONTRATANTE poderá, a qualquer tempo, manifestar por escrito sua oposição ao uso dessas ferramentas em seu caso, hipótese em que ${ADV.o} ${CONTRATADO} se absterá de utilizá-las, mantidas as demais condições deste contrato.`),
    clausula("CLÁUSULA NONA", " – Pelo pactuado neste contrato obrigam-se as partes e seus sucessores."),
    clausula("CLÁUSULA DÉCIMA", ` – ${Ac} CONTRATANTE fica ${g(s, "obrigada", "obrigado")} a, sempre que houver mudança de endereço, telefone ou e-mail, comunicar imediatamente ${ADV.o} ${CONTRATADO}.`),
    clausula("CLÁUSULA DÉCIMA PRIMEIRA", " – A inobservância, por qualquer das partes, das obrigações previstas neste instrumento poderá acarretar sua rescisão, independentemente de notificação judicial, observados os direitos decorrentes dos serviços já prestados."),
    clausula("PARÁGRAFO ÚNICO", ` – Caso a rescisão ocorra por iniciativa ${ADV.do} ${CONTRATADO} sem justa causa, serão analisados os serviços efetivamente realizados até a data do encerramento, podendo haver restituição proporcional dos valores pagos ${PELA} CONTRATANTE, quando cabível.`),
    clausula("CLÁUSULA DÉCIMA SEGUNDA", " – Para dirimir qualquer questão oriunda do presente contrato, as partes elegem o foro de Brasília-DF, com renúncia expressa de qualquer outro, por mais privilegiado que seja."),
    { k: "body", runs: ["E, por estarem assim justos e contratados, dispensam a presença de testemunhas, com fulcro no art. 24 da Lei nº 8.906/94 c/c o art. 784, XII, do CPC/15, e assinam o presente em duas vias de igual teor e forma, para que produza todos os seus efeitos de direito."] },
    { k: "date", runs: [`${caso.cidade.trim() || "Brasília-DF"}, ${dataExtenso(caso.data)}.`] },
    ...assinatura({ sign: "sign", signSub: "signSub" }, c.nome, `CPF nº ${ok(c.cpf) ? fmtCpf(c.cpf) : LACUNA}`),
    { k: "spacer", runs: [] },
    ...assinatura({ sign: "sign", signSub: "signSub" }, adv?.nome ?? "", adv?.oab.replace(/nº/, "n°") ?? ""),
  ];
  const faltando = faltandoCliente(c);
  if (!ok(caso.objeto)) faltando.push("objeto do contrato");
  if (!ok(esc.contratadoCpf)) faltando.push("CPF do advogado (Dados do escritório)");
  if (!ok(esc.contratadoRg)) faltando.push("RG do advogado (Dados do escritório)");
  if (!ok(esc.banco)) faltando.push("conta para pagamento (Dados do escritório)");
  return { nome: "Contrato de honorários", arquivo: "contrato", paras, faltando };
}

/** Texto corrido, para a pré-visualização. */
export const textoDoDoc = (d: DocGerado) => d.paras.map((p) => p.runs.map((r) => (typeof r === "string" ? r : r[0])).join("")).join("\n");

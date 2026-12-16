import { callFunction } from "./functions";
import { uid } from "./format";
import type { CnisDados, Recolhimento, TipoFiliado, Vinculo, Beneficio } from "../../supabase/functions/_shared/cnis.ts";

export { analisarCnis, resumoTexto, amdTexto, br, brYm, type CnisDados, type ResultadoCnis, type TipoFiliado } from "../../supabase/functions/_shared/cnis.ts";

export const TIPO_LABEL: Record<TipoFiliado, string> = {
  empregado: "Empregado", domestico: "Doméstico", avulso: "Avulso", contribuinte_individual: "Contribuinte individual",
  facultativo: "Facultativo", mei: "MEI", segurado_especial: "Segurado especial", outro: "Outro",
};

export const FATOS = [
  { id: "der", label: "Data do pedido (DER)" },
  { id: "parto", label: "Data do parto" },
  { id: "incapacidade", label: "Início da incapacidade" },
  { id: "obito", label: "Data do óbito" },
  { id: "prisao", label: "Data da prisão" },
  { id: "hoje", label: "Hoje" },
] as const;

const vazio = (s?: string) => (s && s.trim() ? s.trim() : undefined);
const dataOk = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);
const compOk = (s?: string) => (s && /^\d{4}-\d{2}/.test(s) ? s.slice(0, 7) : undefined);

/** Converte o que a IA devolveu (strings vazias, campos soltos) para o formato do motor de regras. */
export function normalizar(raw: Record<string, unknown>): CnisDados & { observacoes?: string } {
  const r = raw as {
    nome?: string; nascimento?: string; nit?: string; observacoes?: string;
    vinculos?: (Partial<Vinculo> & { fim?: string; ultimaRemuneracao?: string })[];
    recolhimentos?: (Partial<Recolhimento> & { dataPagamento?: string })[];
    beneficios?: Partial<Beneficio>[];
  };
  return {
    nome: vazio(r.nome), nascimento: dataOk(r.nascimento), nit: vazio(r.nit), observacoes: vazio(r.observacoes),
    vinculos: (r.vinculos ?? []).filter((v) => dataOk(v.inicio)).map((v) => ({
      id: uid("vin"), origem: vazio(v.origem) ?? "Sem nome", tipo: (v.tipo as TipoFiliado) ?? "outro",
      inicio: dataOk(v.inicio)!, fim: dataOk(v.fim), ultimaRemuneracao: compOk(v.ultimaRemuneracao), indicadores: (v.indicadores ?? []).filter(Boolean),
    })),
    recolhimentos: (r.recolhimentos ?? []).filter((x) => compOk(x.competencia)).map((x) => ({
      competencia: compOk(x.competencia)!, tipo: (x.tipo as TipoFiliado) ?? "contribuinte_individual",
      dataPagamento: dataOk(x.dataPagamento), salarioContribuicao: x.salarioContribuicao || undefined, indicadores: (x.indicadores ?? []).filter(Boolean),
    })),
    beneficios: (r.beneficios ?? []).filter((b) => dataOk(b.inicio)).map((b) => ({
      especie: vazio(b.especie) ?? "Benefício", nb: vazio(b.nb), inicio: dataOk(b.inicio)!, fim: dataOk(b.fim),
    })),
  };
}

const fileToBase64 = (f: File) => new Promise<string>((resolve, reject) => {
  const fr = new FileReader();
  fr.onload = () => resolve(String(fr.result).replace(/^data:[^,]+,/, ""));
  fr.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
  fr.readAsDataURL(f);
});

/** Envia o PDF à função "cnis" (a IA extrai; o PDF não é guardado). */
export async function lerCnisPdf(file: File) {
  if (file.type && file.type !== "application/pdf") throw new Error("Envie o CNIS em PDF (baixado do Meu INSS).");
  if (file.size > 8 * 1024 * 1024) throw new Error("PDF grande demais (máximo 8 MB).");
  const pdf = await fileToBase64(file);
  const r = await callFunction<{ dados: Record<string, unknown> }>("cnis", { pdf }, "A leitura do CNIS pela IA funciona no sistema online, com login. Aqui dá para digitar os vínculos.");
  return normalizar(r.dados);
}

/** Expande um período de recolhimentos (ex.: 01/2020 a 12/2021) em competências. */
export function expandirRecolhimentos(de: string, ate: string, tipo: TipoFiliado, emDia: boolean): Recolhimento[] {
  const out: Recolhimento[] = [];
  let [y, m] = de.split("-").map(Number);
  const [ya, ma] = ate.split("-").map(Number);
  for (let k = 0; k < 600 && (y < ya || (y === ya && m <= ma)); k++) {
    const comp = `${y}-${String(m).padStart(2, "0")}`;
    const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
    out.push({ competencia: comp, tipo, indicadores: [], dataPagamento: `${ny}-${String(nm).padStart(2, "0")}-${emDia ? "10" : "28"}` });
    m++; if (m > 12) { m = 1; y++; }
  }
  return out;
}

/** Exemplo fictício para o modo demonstração. */
export function exemploCnis(): CnisDados {
  return {
    nome: "MARIA EXEMPLO DA SILVA", nascimento: "1992-06-14", nit: "000.00000.00-0",
    vinculos: [
      { id: uid("vin"), origem: "COMERCIAL EXEMPLO LTDA", tipo: "empregado", inicio: "2014-02-03", fim: "2019-08-30", indicadores: [] },
      { id: uid("vin"), origem: "SUPERMERCADO FICTÍCIO S/A", tipo: "empregado", inicio: "2020-03-02", fim: "2024-05-17", indicadores: [] },
      { id: uid("vin"), origem: "PADARIA MODELO ME", tipo: "empregado", inicio: "2012-01-10", fim: "2012-12-20", indicadores: ["PEXT"] },
    ],
    recolhimentos: expandirRecolhimentos("2024-08", "2024-12", "facultativo", true)
      .map((r) => (r.competencia === "2024-10" ? { ...r, indicadores: ["PREC-MENOR-MIN"] } : r)),
    beneficios: [{ especie: "31 - Auxílio por incapacidade temporária", inicio: "2022-04-11", fim: "2022-07-30" }],
  };
}

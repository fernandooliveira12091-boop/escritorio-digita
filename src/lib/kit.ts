import JSZip from "jszip";
import { KIT_STYLES } from "./kitStyles.ts";
import type { DocGerado, Run } from "./kitText.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function run(r: Run, base: string) {
  const bold = typeof r !== "string";
  const text = bold ? r[0] : r;
  const rpr = bold ? base.replace(/(<w:rFonts[^>]*\/>)?/, (m) => `${m}<w:b/><w:bCs/>`) : base;
  return `<w:r><w:rPr>${rpr}</w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
}

/** Monta o corpo do documento com a formatação do modelo original do escritório. */
export function corpoXml(doc: DocGerado) {
  const styles = KIT_STYLES[doc.arquivo] as Record<string, { p: string; r: string }>;
  return doc.paras.map((p) => {
    const st = styles[p.k] ?? styles.body;
    return `<w:p>${st.p}${p.runs.map((r) => run(r, st.r)).join("")}</w:p>`;
  }).join("");
}

/** Abre o modelo com o papel timbrado (cabeçalho e rodapé) e coloca o texto no corpo. */
export async function gerarDocx(doc: DocGerado): Promise<Blob> {
  const res = await fetch(`./modelos-docx/${doc.arquivo}.docx`, { cache: "no-cache" });
  if (!res.ok) throw new Error("Não foi possível carregar o papel timbrado. Recarregue a página e tente de novo.");
  const zip = await JSZip.loadAsync(await res.arrayBuffer());
  const file = zip.file("word/document.xml");
  if (!file) throw new Error("Modelo do papel timbrado inválido.");
  const xml = await file.async("string");
  if (!xml.includes("{{CORPO}}")) throw new Error("Modelo do papel timbrado inválido.");
  zip.file("word/document.xml", xml.replace("{{CORPO}}", corpoXml(doc)));
  return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", compression: "DEFLATE" });
}

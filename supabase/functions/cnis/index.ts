// Função "cnis" (Supabase Edge Function): lê o PDF do CNIS com o Claude e devolve os dados em formato fixo.
// Só EXTRAI (vínculos, recolhimentos, benefícios, indicadores). Os cálculos (carência, qualidade de segurado,
// tempo, EC 103) são feitos no sistema por regras programadas (_shared/cnis.ts).
// O PDF não é guardado: é lido nesta chamada e descartado.
import Anthropic from "npm:@anthropic-ai/sdk@0.135.0";
import { createClient } from "npm:@supabase/supabase-js@2.117.3";

const env = (k: string) => (Deno.env.get(k) ?? "").trim();
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const MODEL = "claude-opus-5-5";
const MAX_PDF_BYTES = 8 * 1024 * 1024;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const TIPOS = ["empregado", "domestico", "avulso", "contribuinte_individual", "facultativo", "mei", "segurado_especial", "outro"];
const str = { type: "string" };
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["nome", "nascimento", "nit", "vinculos", "recolhimentos", "beneficios", "observacoes"],
  properties: {
    nome: str,
    nascimento: { type: "string", description: "AAAA-MM-DD, ou vazio" },
    nit: str,
    vinculos: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        required: ["origem", "tipo", "inicio", "fim", "ultimaRemuneracao", "indicadores"],
        properties: {
          origem: { type: "string", description: "Nome do empregador/origem do vínculo" },
          tipo: { type: "string", enum: TIPOS },
          inicio: { type: "string", description: "AAAA-MM-DD" },
          fim: { type: "string", description: "AAAA-MM-DD, ou vazio se o extrato não informa" },
          ultimaRemuneracao: { type: "string", description: "AAAA-MM da última remuneração, ou vazio" },
          indicadores: { type: "array", items: str },
        },
      },
    },
    recolhimentos: {
      type: "array",
      description: "Uma linha por competência de contribuinte individual, facultativo ou MEI",
      items: {
        type: "object", additionalProperties: false,
        required: ["competencia", "tipo", "dataPagamento", "salarioContribuicao", "indicadores"],
        properties: {
          competencia: { type: "string", description: "AAAA-MM" },
          tipo: { type: "string", enum: ["contribuinte_individual", "facultativo", "mei", "outro"] },
          dataPagamento: { type: "string", description: "AAAA-MM-DD, ou vazio" },
          salarioContribuicao: { type: "number", description: "Valor em reais; 0 se não informado" },
          indicadores: { type: "array", items: str },
        },
      },
    },
    beneficios: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        required: ["especie", "nb", "inicio", "fim"],
        properties: {
          especie: { type: "string", description: "Código e nome da espécie, ex.: 31 - Auxílio por incapacidade temporária" },
          nb: str,
          inicio: { type: "string", description: "AAAA-MM-DD (DIB)" },
          fim: { type: "string", description: "AAAA-MM-DD (DCB), ou vazio se ativo" },
        },
      },
    },
    observacoes: { type: "string", description: "O que não foi possível ler com segurança (páginas ilegíveis, campos cortados), ou vazio" },
  },
};

const INSTRUCOES = `Você extrai dados do Extrato Previdenciário (CNIS) do INSS para um escritório de advocacia. Copie o que está no documento; não interprete, não calcule e não complete o que não aparece.

Regras:
- Datas no formato AAAA-MM-DD; competências no formato AAAA-MM. Campo ausente = string vazia.
- vinculos: uma linha por vínculo do quadro de relações previdenciárias. "tipo" pelo "Tipo Filiado no Vínculo":
  Empregado ou Agente Público → empregado; Empregado Doméstico → domestico; Trabalhador Avulso → avulso;
  Contribuinte Individual → contribuinte_individual; Facultativo → facultativo; Microempreendedor Individual/MEI → mei;
  Segurado Especial → segurado_especial; outros → outro.
  Linhas de "Benefício" NÃO são vínculos: vão em beneficios.
- recolhimentos: liste CADA competência de contribuinte individual, facultativo e MEI que aparecer nas tabelas de contribuições/recolhimentos, com data de pagamento, salário de contribuição e indicadores daquela competência.
  NÃO liste as remunerações mensais de empregados.
- indicadores: copie exatamente as siglas (ex.: PEXT, PREC-MENOR-MIN, IREC-LC123, AVRC-DEF, PREM-EXT). Se um vínculo de emprego tiver competências com PREC-MENOR-MIN, inclua "PREC-MENOR-MIN" nos indicadores do vínculo.
- Se algo estiver ilegível ou cortado, diga em observacoes.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const jwt = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    const { data: auth } = await admin.auth.getUser(jwt);
    if (!auth?.user) return json({ error: "Entre no sistema para ler o CNIS." }, 401);
    const ws = String(body.workspaceId ?? "");
    const { data: member } = await admin.from("members").select("user_id").eq("workspace_id", ws).eq("user_id", auth.user.id).maybeSingle();
    if (!member) return json({ error: "Sem acesso a este escritório." }, 403);

    const pdf = String(body.pdf ?? "").replace(/^data:application\/pdf;base64,/, "").replace(/\s/g, "");
    if (!pdf) return json({ error: "Envie o PDF do CNIS." }, 400);
    if (pdf.length * 0.75 > MAX_PDF_BYTES) return json({ error: "PDF grande demais (máximo 8 MB)." }, 400);
    if (!env("ANTHROPIC_API_KEY")) return json({ error: "Falta a chave da IA (segredo ANTHROPIC_API_KEY)." }, 400);

    const client = new Anthropic({ apiKey: env("ANTHROPIC_API_KEY") });
    // Streaming: o CNIS pode ter muitas competências e a resposta ser longa.
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 64000,
      betas: ["server-side-fallback-2026-07-01"],
      // @ts-ignore parâmetro de fallback do lado do servidor (forma "default")
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      system: INSTRUCOES,
      messages: [{
        role: "user",
        content: [
          { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdf } },
          { type: "text", text: "Extraia os dados deste CNIS no formato pedido." },
        ],
      }],
    } as never);
    const msg = await stream.finalMessage();
    if (msg.stop_reason === "refusal") return json({ error: "A IA não conseguiu ler este documento. Digite os vínculos manualmente." }, 422);
    if (msg.stop_reason === "max_tokens") return json({ error: "O extrato é longo demais para ler de uma vez. Divida o PDF por períodos e envie em partes." }, 422);
    const text = msg.content.filter((b: { type: string }) => b.type === "text").map((b: { type: string; text?: string }) => b.text ?? "").join("");
    let dados: unknown;
    try { dados = JSON.parse(text); } catch { return json({ error: "A leitura veio em formato inesperado. Tente de novo." }, 502); }
    return json({ dados });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return json({ error: "A Anthropic recusou a chave da IA (ANTHROPIC_API_KEY). Gere outra no console e atualize o segredo no GitHub." }, 502);
    if (e instanceof Anthropic.RateLimitError) return json({ error: "Muitas leituras ao mesmo tempo. Tente em 1 minuto." }, 429);
    if (e instanceof Anthropic.APIError) return json({ error: `A IA respondeu com erro ${e.status}. Tente de novo.` }, 502);
    return json({ error: (e as Error).message }, 500);
  }
});

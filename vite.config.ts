import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

// Gera o sw.js a cada build: a lista só tem arquivos fixos (código, estilos, ícones e logotipo).
// A versão muda quando qualquer arquivo muda, o que dispara o aviso "Nova versão disponível".
function serviceWorker(): Plugin {
  const ESTATICOS = /^(pwa\/.*\.png|logo(-mono)?(-dark)?\.png|favicon-32\.png|manifest\.webmanifest)$/;
  return {
    name: "escritorio-service-worker",
    apply: "build",
    generateBundle(_opts, bundle) {
      const files = Object.keys(bundle).filter((f) => /\.(js|css|woff2?)$/.test(f) && f.startsWith("assets/"));
      const walk = (d: string, base = ""): string[] => readdirSync(d).flatMap((n) => statSync(join(d, n)).isDirectory() ? walk(join(d, n), `${base}${n}/`) : [`${base}${n}`]);
      const pub = walk("public").filter((f) => ESTATICOS.test(f));
      const precache = ["index.html", ...files, ...pub].sort();
      const h = createHash("sha256");
      for (const f of files) { const c = bundle[f]; h.update(f); h.update("code" in c ? c.code : String(c.source)); }
      for (const f of pub) h.update(readFileSync(join("public", f)));
      h.update(readFileSync("src/sw/sw-template.js"));
      const version = h.digest("hex").slice(0, 12);
      const code = readFileSync("src/sw/sw-template.js", "utf8").replace("__VERSION__", version).replace("__PRECACHE__", JSON.stringify(precache));
      this.emitFile({ type: "asset", fileName: "sw.js", source: code });
      this.emitFile({ type: "asset", fileName: "versao.json", source: JSON.stringify({ version }) });
    },
  };
}

export default defineConfig({
  plugins: [react(), serviceWorker()],
  base: "./",
  build: {
    rollupOptions: {
      output: {
        // Todos os arquivos com "impressão digital" no nome: a cada atualização o endereço muda
        // e o navegador baixa a versão nova, em vez de continuar com a cópia antiga guardada.
        entryFileNames: "assets/app-[hash].js",
        // Nome com "impressão digital": depois de uma atualização, o navegador nunca mistura arquivos de versões diferentes.
        chunkFileNames: "assets/[name]-[hash].js",
        // Bibliotecas grandes em arquivos próprios: ficam guardadas no navegador entre uma atualização e outra.
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return;
          if (/recharts|d3-|victory/.test(id)) return "graficos";
          if (/@supabase/.test(id)) return "supabase";
          if (/jszip|pizzip|docxtemplater|mammoth|html2pdf|jspdf|html2canvas/.test(id)) return "documentos";
          if (/react-dom|react-router|scheduler|\/react\//.test(id)) return "react";
          return "bibliotecas";
        },
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});

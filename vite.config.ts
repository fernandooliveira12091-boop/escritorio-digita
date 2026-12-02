import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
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

import { lazy, type ComponentType } from "react";

const RELOAD_KEY = "escritorio-digital-recarregou-versao";

/**
 * Carrega uma tela só quando ela é aberta (o sistema abre mais rápido).
 * Se o arquivo da tela não existir mais — o sistema foi atualizado enquanto estava aberto —,
 * recarrega a página uma vez para pegar a versão nova, em vez de mostrar erro.
 */
export function lazyPage<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      const mod = await load();
      try { sessionStorage.removeItem(RELOAD_KEY); } catch { /* armazenamento indisponível */ }
      return mod;
    } catch (error) {
      let reloaded = false;
      try { reloaded = sessionStorage.getItem(RELOAD_KEY) === "1"; } catch { /* armazenamento indisponível */ }
      if (!reloaded) {
        try { sessionStorage.setItem(RELOAD_KEY, "1"); } catch { /* armazenamento indisponível */ }
        window.location.reload();
        return new Promise<never>(() => {}); // a página está recarregando
      }
      throw error;
    }
  });
}

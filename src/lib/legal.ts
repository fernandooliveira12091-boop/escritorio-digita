// Páginas públicas de privacidade (arquivos estáticos em public/, fora do sistema e do login).
// O sistema sempre roda na raiz do site (rotas depois do "#"), então "./privacidade/" aponta para a página certa.
export const PRIVACY_URL = "./privacidade/";
export const DATA_DELETION_URL = "./exclusao-de-dados/";

/**
 * Endereços digitados depois do "#" (ex.: …/#/privacidade, …/#/processos/politica-de-privacidade)
 * não existem no sistema e caíam no Painel ou no login. Leva direto para a página pública.
 * Devolve true se redirecionou.
 */
export function redirectLegalHash(): boolean {
  const h = decodeURIComponent(window.location.hash).toLowerCase();
  const target = /exclus[aã]o|excluir-dados|data-deletion/.test(h) ? DATA_DELETION_URL
    : /privacidade|privacy|pol[ií]tica/.test(h) ? PRIVACY_URL : null;
  if (!target) return false;
  window.location.replace(new URL(target, window.location.origin + window.location.pathname).href);
  return true;
}

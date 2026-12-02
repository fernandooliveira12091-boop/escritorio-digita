import { create } from "zustand";
import { cloudMode } from "./supabase";
import { useCurrentUser } from "../store/useStore";

/** Papel no escritório lido do servidor (tabela members). Só o dono tem "owner". */
export const useMembership = create<{ isOwner: boolean }>(() => ({ isOwner: false }));

/**
 * O que a pessoa logada pode fazer. Espelha as regras do banco (supabase/schema.sql):
 * - financeiro: dono do escritório, ou cadastro ativo com "Acesso financeiro";
 * - administrar usuários (papel, acesso financeiro, e-mail, ativar/desativar): dono, Gestor ou Administrador.
 * O banco é quem garante; aqui só escondemos o que daria erro ao gravar.
 */
export function usePermissions() {
  const me = useCurrentUser();
  const ownerOnServer = useMembership((s) => s.isOwner);
  // Demonstração (sem servidor): o Gestor faz o papel do dono.
  const isOwner = cloudMode ? ownerOnServer : me.role === "Gestor";
  const active = me.active !== false;
  return {
    isOwner,
    canFinance: isOwner || (active && me.financeAccess),
    canAdmin: isOwner || (active && (me.role === "Gestor" || me.role === "Administrador")),
  };
}

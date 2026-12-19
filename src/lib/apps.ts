import {
  BarChart3, Bell, Briefcase, Calendar, FileSearch, FileSignature, Handshake, ListChecks, Megaphone, MessagesSquare, Scale, Sparkles, Users, Wallet,
  type LucideIcon,
} from "lucide-react";

/** Tom do ícone na Central: dourado (jurídico), prata (relacionamento) ou esmeralda (financeiro). */
export type AppTone = "gold" | "silver" | "emerald";

export interface AppModule {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Palavras extras para a busca da Central. */
  keywords: string;
  /** Exige acesso ao financeiro. */
  finance?: boolean;
}

export interface AppGroup {
  id: string;
  label: string;
  tone: AppTone;
  apps: AppModule[];
}

/** Módulos do sistema, na ordem da Central de aplicações. As rotas são as mesmas de antes. */
export const APP_GROUPS: AppGroup[] = [
  {
    id: "juridico", label: "Operação jurídica", tone: "gold",
    apps: [
      { to: "/agenda", label: "Agenda", icon: Calendar, keywords: "calendário compromissos audiências" },
      { to: "/atividades", label: "Atividades", icon: ListChecks, keywords: "tarefas prazos" },
      { to: "/processos", label: "Processos", icon: Scale, keywords: "ações datajud djen" },
      { to: "/intimacoes", label: "Intimações", icon: Bell, keywords: "publicações djen prazos oab" },
      { to: "/cnis", label: "Análise CNIS", icon: FileSearch, keywords: "inss previdenciário carência tempo de contribuição" },
      { to: "/modelos", label: "Modelos e IA", icon: Sparkles, keywords: "documentos procuração contrato declaração kit agentes" },
    ],
  },
  {
    id: "clientes", label: "Clientes e relacionamento", tone: "silver",
    apps: [
      { to: "/crm", label: "CRM", icon: Briefcase, keywords: "funil oportunidades negócios" },
      { to: "/atendimento", label: "Atendimento", icon: MessagesSquare, keywords: "whatsapp conversas agentes" },
      { to: "/contatos", label: "Contatos", icon: Users, keywords: "clientes pessoas" },
      { to: "/contratos", label: "Contratos", icon: FileSignature, keywords: "honorários" },
      { to: "/campanhas", label: "Campanhas", icon: Megaphone, keywords: "anúncios marketing origem" },
      { to: "/parceiros", label: "Parceiros", icon: Handshake, keywords: "indicação correspondentes" },
    ],
  },
  {
    id: "financeiro", label: "Gestão financeira", tone: "emerald",
    apps: [
      { to: "/financeiro", label: "Financeiro", icon: Wallet, keywords: "receitas despesas contas caixa", finance: true },
      { to: "/relatorios", label: "Relatórios", icon: BarChart3, keywords: "indicadores desempenho gráficos" },
    ],
  },
];

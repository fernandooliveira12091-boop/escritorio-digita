import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthGate } from "./components/auth/AuthGate";
import { Layout } from "./components/layout/Layout";
import { lazyPage } from "./lib/lazyPage";

// Cada tela é carregada só quando é aberta.
const Agenda = lazyPage(() => import("./pages/Agenda"));
const Aplicacoes = lazyPage(() => import("./pages/Aplicacoes"));
const Atendimento = lazyPage(() => import("./pages/Atendimento"));
const Atividades = lazyPage(() => import("./pages/Atividades"));
const Campanhas = lazyPage(() => import("./pages/Campanhas"));
const Configuracoes = lazyPage(() => import("./pages/Configuracoes"));
const Contatos = lazyPage(() => import("./pages/Contatos"));
const Perfil = lazyPage(() => import("./pages/Conta").then((m) => ({ default: m.Perfil })));
const Suporte = lazyPage(() => import("./pages/Conta").then((m) => ({ default: m.Suporte })));
const Crm = lazyPage(() => import("./pages/Crm"));
const Contratos = lazyPage(() => import("./pages/Contratos"));
const AgentesAtendimento = lazyPage(() => import("./pages/AgentesAtendimento"));
const Financeiro = lazyPage(() => import("./pages/Financeiro"));
const Home = lazyPage(() => import("./pages/Home"));
const Intimacoes = lazyPage(() => import("./pages/Intimacoes"));
const Modelos = lazyPage(() => import("./pages/Modelos"));
const Parceiros = lazyPage(() => import("./pages/Parceiros"));
const ProcessoDetalhe = lazyPage(() => import("./pages/ProcessoDetalhe"));
const Processos = lazyPage(() => import("./pages/Processos"));
const Cnis = lazyPage(() => import("./pages/Cnis"));
const Relatorios = lazyPage(() => import("./pages/Relatorios"));

// HashRouter: funciona em qualquer hospedagem estática, sem configurar o servidor.
export default function App() {
  return (
    <AuthGate>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="/home" element={<Home />} />
            <Route path="/aplicacoes" element={<Aplicacoes />} />
            <Route path="/agenda" element={<Agenda />} />
            <Route path="/atividades" element={<Atividades />} />
            <Route path="/crm" element={<Crm />} />
            <Route path="/contratos" element={<Contratos />} />
            <Route path="/atendimento" element={<Atendimento />} />
            <Route path="/atendimento/agentes" element={<AgentesAtendimento />} />
            <Route path="/campanhas" element={<Campanhas />} />
            <Route path="/contatos" element={<Contatos />} />
            <Route path="/processos" element={<Processos />} />
            <Route path="/processos/:id" element={<ProcessoDetalhe />} />
            <Route path="/cnis" element={<Cnis />} />
            <Route path="/intimacoes" element={<Intimacoes />} />
            <Route path="/parceiros" element={<Parceiros />} />
            <Route path="/modelos" element={<Modelos section="agentes" />} />
            <Route path="/modelos/agentes/:agentId" element={<Modelos section="agentes" />} />
            <Route path="/modelos/meus" element={<Modelos section="meus" />} />
            <Route path="/modelos/biblioteca" element={<Modelos section="biblioteca" />} />
            <Route path="/financeiro" element={<Financeiro />} />
            <Route path="/relatorios" element={<Relatorios />} />
            <Route path="/configuracoes" element={<Configuracoes />} />
            <Route path="/suporte" element={<Suporte />} />
            <Route path="/perfil" element={<Perfil />} />
            <Route path="*" element={<Navigate to="/home" replace />} />
          </Route>
        </Routes>
      </HashRouter>
    </AuthGate>
  );
}

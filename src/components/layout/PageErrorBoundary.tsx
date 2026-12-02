import { Component, type ReactNode } from "react";
import { RotateCw, WifiOff } from "lucide-react";

/**
 * Se uma tela não carregar (sem internet, ou o sistema foi atualizado com a página aberta),
 * mostra um aviso no lugar da tela, mantendo o menu, em vez de deixar a página em branco.
 */
export class PageErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("Falha ao abrir a tela:", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="surface mx-auto mt-10 max-w-md space-y-3 p-6 text-center">
        <WifiOff size={28} className="mx-auto text-amber-600" aria-hidden />
        <h1 className="h2">Não foi possível abrir esta tela</h1>
        <p className="muted text-sm">Confira a conexão com a internet. Se o sistema acabou de ser atualizado, recarregar resolve.</p>
        <button className="btn-primary mx-auto" onClick={() => window.location.reload()}><RotateCw size={16} /> Recarregar</button>
      </div>
    );
  }
}

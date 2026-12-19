import { Suspense, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { Outlet, useLocation } from "react-router-dom";
import { useUi } from "../../store/ui";
import { useStore } from "../../store/useStore";
import { ModalHost } from "../modals/ModalHost";
import { BackButton, SwipeBack } from "./BackNav";
import { InstallGuide, UpdateBanner } from "../PwaUi";
import { Header, SyncBadge } from "./Header";
import { PageErrorBoundary } from "./PageErrorBoundary";

function Toast() {
  const toast = useUi((s) => s.toast);
  if (!toast) return null;
  return (
    <div role="status" className="fixed bottom-[calc(24px+env(safe-area-inset-bottom))] left-1/2 z-[60] -translate-x-1/2 rounded-lg bg-ink px-4 py-2.5 text-sm font-medium text-white shadow-lg dark:bg-white dark:text-ink">
      {toast}
    </div>
  );
}

export function Layout() {
  const { theme } = useUi();
  const location = useLocation();
  const log = useStore((s) => s.log);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);
  useEffect(() => {
    log(`Acessou ${location.pathname}`);
    window.scrollTo(0, 0);
  }, [location.pathname, log]);

  return (
    <div className="safe-x flex min-h-full flex-col">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[70] focus:rounded focus:bg-surface focus:px-3 focus:py-2">Pular para o conteúdo</a>
      <Header />
      <div className="flex min-w-0 flex-1 flex-col">
        <main id="conteudo" className="mx-auto w-full max-w-[1600px] flex-1 space-y-6 px-4 pb-12 pt-6 sm:px-8 sm:pt-8">
          {/* key: ao trocar de tela, um erro anterior não fica preso na tela nova */}
          <BackButton />
          <PageErrorBoundary key={location.pathname}>
            <Suspense fallback={<p className="muted flex items-center gap-2 py-10 text-sm" role="status"><Loader2 size={16} className="animate-spin" /> Carregando…</p>}>
              <Outlet />
            </Suspense>
          </PageErrorBoundary>
        </main>
        <footer className="safe-bottom border-t border-line dark:border-white/10">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs sm:px-8">
            <span className="muted flex items-center gap-3"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald" aria-hidden /> Escritório Digital</span><SyncBadge /></span>
            <span className="muted">Fernando Oliveira · Advocacia</span>
          </div>
        </footer>
      </div>
      <SwipeBack />
      <UpdateBanner />
      <InstallGuide />
      <ModalHost />
      <Toast />
    </div>
  );
}

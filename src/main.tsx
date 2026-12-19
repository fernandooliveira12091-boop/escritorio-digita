import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { redirectLegalHash } from "./lib/legal";
import { setupPwa } from "./lib/pwa";

// …/#/privacidade e variações: vai para a página pública antes de abrir o sistema (sem exigir login).
if (!redirectLegalHash()) {
  setupPwa();
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

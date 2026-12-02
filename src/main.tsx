import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";
import { redirectLegalHash } from "./lib/legal";

// …/#/privacidade e variações: vai para a página pública antes de abrir o sistema (sem exigir login).
if (!redirectLegalHash()) ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

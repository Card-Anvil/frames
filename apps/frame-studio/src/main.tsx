import { Provider } from "@cardanvil/studio-ui/provider";
import { Toaster } from "@cardanvil/studio-ui/toaster";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "#/App";
import { reactErrorHandlers, startSentry } from "#/sentry";
import { startUpdateChecks } from "#/stores/updates";
import { system } from "#/theme";

startSentry();
startUpdateChecks();

const root = document.getElementById("root");
if (!root) {
  throw new Error("index.html has no #root element");
}

createRoot(root, reactErrorHandlers).render(
  <StrictMode>
    <Provider system={system}>
      <App />
      <Toaster />
    </Provider>
  </StrictMode>,
);

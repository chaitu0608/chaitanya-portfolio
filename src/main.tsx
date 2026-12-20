import { createRoot } from "react-dom/client";
import { inject } from "@vercel/analytics";
import App from "./App.tsx";
import "lenis/dist/lenis.css";
import "./index.css";

if (import.meta.env.PROD && !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) inject();

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element not found");
}

createRoot(rootElement).render(<App />);

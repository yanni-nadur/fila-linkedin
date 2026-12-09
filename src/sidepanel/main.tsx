// -- IMPORTS

import "@fontsource/literata/600.css";
import "@fontsource/public-sans/400.css";
import "@fontsource/public-sans/600.css";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

// -- STATEMENTS

let rootElement = document.getElementById("root");
if (rootElement === null)
{
    throw new Error("Painel sem raiz.");
}
createRoot(rootElement).render(<App />);

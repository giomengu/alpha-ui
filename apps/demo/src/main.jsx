import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import ExamplesGallery from "./ExamplesGallery";

const root = createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
    <ExamplesGallery />
  </React.StrictMode>
);

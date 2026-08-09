import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// strictPort is deliberate: without it Vite silently moves to the next free
// port, and whoever assumed the original port ends up inspecting a different
// app — or nothing. Fail loudly instead. Override with PORT to run a second
// instance alongside the shared one (see the benchmark skill).
const port = Number(process.env.PORT) || 5175;

export default defineConfig({
  plugins: [react()],
  server: { port, strictPort: true },
  preview: { port, strictPort: true },
});

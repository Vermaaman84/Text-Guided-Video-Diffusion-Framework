import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Proxy API calls to the FastAPI backend during development
      "/upload": "http://localhost:8000",
      "/process": "http://localhost:8000",
      "/result": "http://localhost:8000",
      "/download": "http://localhost:8000",
      "/health": "http://localhost:8000",
    },
  },
});

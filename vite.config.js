import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

const supabaseSettings = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "VITE_SUPABASE_URL",
  "VITE_SUPABASE_ANON_KEY",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
];

export default defineConfig(({ mode }) => {
  // Prints which settings the build can see, names only, never the values.
  // Vercel shows this line in the build log.
  if (mode === "production") {
    const env = loadEnv(mode, process.cwd(), ["VITE_", "NEXT_PUBLIC_"]);
    const state = supabaseSettings.map(name => `${name}=${env[name] ? "set" : "empty"}`);
    console.log(`[env] ${state.join(" ")}`);
  }

  return {
    plugins: [react()],
    envPrefix: ["VITE_", "NEXT_PUBLIC_"],
  };
});

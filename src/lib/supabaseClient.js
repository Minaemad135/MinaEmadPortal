import { createClient } from "@supabase/supabase-js";
import { config } from "./supabase.js";

export const supabase = createClient(config.url, config.anonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

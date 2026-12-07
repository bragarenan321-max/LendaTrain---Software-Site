"use client";
import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import type { Database } from "@/lib/supabase/tipos-banco";

let cliente: ReturnType<typeof createBrowserClient<Database>> | null = null;
export function criarClienteNavegador() {
  if (!cliente) cliente = createBrowserClient<Database>(SUPABASE_URL, SUPABASE_KEY);
  return cliente;
}

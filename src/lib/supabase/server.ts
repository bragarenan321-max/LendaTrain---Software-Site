import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";
import type { Database } from "@/lib/supabase/tipos-banco";

/**
 * Cliente do administrador (usa o login guardado em cookies; as regras RLS do banco
 * só liberam dados para administradores).
 * Em Server Components os cookies não podem ser gravados; `aoRenovar` avisa quando o
 * login foi renovado para que a página possa redirecionar a uma rota que grave os cookies.
 */
export async function criarClienteAdmin(aoRenovar?: () => void) {
  const cookieStore = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(lista) {
        try {
          lista.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          aoRenovar?.();
        }
      },
    },
  });
}

/** Cliente sem login, usado pelo servidor para as funções do aluno (protegidas pelo código do link). */
let clienteAluno: ReturnType<typeof createPlainClient<Database>> | null = null;
export function criarClienteAluno() {
  if (!clienteAluno) {
    clienteAluno = createPlainClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return clienteAluno;
}

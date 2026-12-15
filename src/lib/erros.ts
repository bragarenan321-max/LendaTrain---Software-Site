import "server-only";
import { criarClienteAluno } from "@/lib/supabase/server";

/**
 * Guarda um erro no banco para a aba Dev (diagnóstico diário).
 * Nunca derruba a tela: se o registro falhar, só ignora.
 */
export async function registrarErro(origem: string, mensagem: string, detalhe?: string | null, caminho?: string | null) {
  try {
    await criarClienteAluno().rpc("registrar_erro", {
      p_origem: origem,
      p_mensagem: mensagem,
      p_detalhe: detalhe ?? undefined,
      p_caminho: caminho ?? undefined,
    });
  } catch {}
}

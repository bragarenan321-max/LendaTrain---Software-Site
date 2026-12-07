import { Cabecalho } from "@/components/Cabecalho";
import { exigirAdmin } from "@/lib/admin";
import { FormConfig } from "./FormConfig";
import { FormSenha } from "./FormSenha";

export default async function Configuracoes() {
  const supabase = await exigirAdmin();
  const { data } = await supabase.from("configuracoes").select("nome_profissional, whatsapp").maybeSingle();
  return (
    <>
      <Cabecalho titulo="Configurações" />
      <div className="cartao-admin max-w-xl">
        <FormConfig nome={data?.nome_profissional ?? ""} whatsapp={data?.whatsapp ?? ""} />
      </div>
      <div className="cartao-admin mt-6 max-w-xl">
        <FormSenha />
      </div>
    </>
  );
}

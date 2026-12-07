import { Cabecalho } from "@/components/Cabecalho";
import { FormAluno } from "../FormAluno";

export default function NovoAluno() {
  return (
    <>
      <Cabecalho titulo="Novo aluno" trilha={[{ href: "/admin/alunos", rotulo: "Alunos" }]} />
      <div className="cartao-admin max-w-xl">
        <FormAluno />
      </div>
    </>
  );
}

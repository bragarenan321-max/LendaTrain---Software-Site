import type { Metadata } from "next";

// Ao "Adicionar à tela inicial", o app abre em /aluno, que leva direto aos treinos deste aparelho.
export const metadata: Metadata = { manifest: "/aluno/manifest.webmanifest", title: "Meus treinos", referrer: "no-referrer" };

export default function LayoutAluno({ children }: LayoutProps<"/a/[token]">) {
  return <div className="mx-auto min-h-dvh w-full max-w-xl">{children}</div>;
}

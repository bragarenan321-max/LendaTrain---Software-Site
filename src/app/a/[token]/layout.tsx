import type { Metadata } from "next";

export async function generateMetadata({ params }: LayoutProps<"/a/[token]">): Promise<Metadata> {
  const { token } = await params;
  // Manifesto próprio do aluno: ao "Adicionar à tela inicial", o app abre direto nos treinos dele
  return { manifest: `/a/${token}/manifest.webmanifest`, title: "Meus treinos", referrer: "no-referrer" };
}

export default function LayoutAluno({ children }: LayoutProps<"/a/[token]">) {
  return <div className="mx-auto min-h-dvh w-full max-w-xl">{children}</div>;
}

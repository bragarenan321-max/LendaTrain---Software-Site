"use client";

import { useEffect, useRef, useState } from "react";
import { formatarData } from "@/lib/datas";
import type { Sessao } from "@/lib/tipos";

function linkWhatsapp(numero: string | null | undefined, texto: string) {
  let n = (numero ?? "").replace(/\D/g, "");
  if (n && n.length <= 11) n = "55" + n; // completa o código do Brasil
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
}

/**
 * Gera o PDF no próprio aparelho e oferece: Baixar, Compartilhar e Enviar pelo WhatsApp.
 * Usa o compartilhamento nativo do celular quando ele aceita arquivos; caso contrário,
 * baixa o PDF e abre o WhatsApp com a mensagem pronta (o aluno anexa o arquivo).
 */
export function CompartilharPdf({ sessao, compacto = false }: { sessao: Sessao; compacto?: boolean }) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [podeCompartilhar, setPodeCompartilhar] = useState(false);
  const url = useRef<string | null>(null);

  useEffect(() => {
    let ativo = true;
    (async () => {
      try {
        const { gerarPdf, nomeArquivoPdf } = await import("@/lib/pdf/RelatorioPdf");
        const blob = await gerarPdf(sessao);
        if (!ativo) return;
        const f = new File([blob], nomeArquivoPdf(sessao), { type: "application/pdf" });
        url.current = URL.createObjectURL(f);
        setArquivo(f);
        setPodeCompartilhar(typeof navigator.canShare === "function" && navigator.canShare({ files: [f] }));
      } catch (e) {
        console.error(e);
        if (ativo) setErro("Não foi possível gerar o PDF. Recarregue a página e tente novamente.");
      }
    })();
    return () => {
      ativo = false;
      if (url.current) URL.revokeObjectURL(url.current);
    };
  }, [sessao]);

  const mensagem = `Relatório do treino ${sessao.treino_nome} de ${formatarData(sessao.finalizada_em ?? sessao.iniciada_em)} - ${sessao.aluno_nome} (LENDATRAIN)`;

  function baixar() {
    if (!arquivo || !url.current) return;
    const a = document.createElement("a");
    a.href = url.current;
    a.download = arquivo.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function compartilhar(viaWhatsapp: boolean) {
    if (!arquivo) return;
    setAviso("");
    if (podeCompartilhar) {
      try {
        await navigator.share({ files: [arquivo], title: arquivo.name, text: mensagem });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return; // o aluno fechou o menu
      }
    }
    // Navegador sem compartilhamento de arquivos: baixa e abre o WhatsApp com mensagem pronta
    baixar();
    if (viaWhatsapp) {
      setAviso("O PDF foi baixado. No WhatsApp, anexe o arquivo baixado à conversa.");
      window.open(linkWhatsapp(sessao.whatsapp, mensagem), "_blank", "noopener");
    } else {
      setAviso("Este navegador não permite compartilhar arquivos. O PDF foi baixado para você enviar.");
    }
  }

  const pronto = !!arquivo;
  const alturaBotao = compacto ? "h-11" : "h-14";
  return (
    <div className="flex flex-col gap-3">
      {erro && <p role="alert" className="text-sm text-vermelho-texto">{erro}</p>}
      {!erro && !pronto && <p role="status" className="text-sm text-cinza">Gerando o PDF…</p>}
      <button type="button" disabled={!pronto} onClick={() => compartilhar(true)}
        className={`botao ${alturaBotao} w-full rounded-xl bg-[#1fa855] text-base text-white hover:bg-[#178a45]`}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.1-.2-.2-.5-.3z"/></svg>
        Enviar pelo WhatsApp
      </button>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" disabled={!pronto} onClick={() => compartilhar(false)} className={`botao-secundario ${alturaBotao} rounded-xl`}>
          Compartilhar PDF
        </button>
        <button type="button" disabled={!pronto} onClick={baixar} className={`botao-secundario ${alturaBotao} rounded-xl`}>
          Baixar PDF
        </button>
      </div>
      {aviso && <p role="status" className="text-sm text-cinza">{aviso}</p>}
      {podeCompartilhar && !compacto && (
        <p className="text-[13px] text-cinza">Ao tocar em &quot;Enviar pelo WhatsApp&quot;, escolha o WhatsApp no menu do celular e depois o contato do seu treinador.</p>
      )}
    </div>
  );
}

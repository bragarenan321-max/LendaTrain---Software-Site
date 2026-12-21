"use client";

import { useState } from "react";
import { analisarVideo } from "@/lib/midia";
import { enviarImagem, enviarVideo, LIMITE_VIDEO_MB } from "@/lib/upload";

export type ValoresMidia = { imagem_path: string | null; video_path: string | null; video_url: string | null };

/**
 * Envio de imagem e vídeo (arquivo ou link) de um exercício.
 * Usado na biblioteca e dentro da montagem do treino (mídia própria daquela ficha).
 * O componente só envia os arquivos; quem usa decide quando salvar.
 */
export function CamposMidia({
  valor,
  onMudar,
  onEnviando,
  prefixo = "",
}: {
  valor: ValoresMidia;
  onMudar: (v: ValoresMidia) => void;
  onEnviando?: (sim: boolean) => void;
  /** Texto antes dos rótulos, para diferenciar campos quando há mais de um na tela. */
  prefixo?: string;
}) {
  const [modoVideo, setModoVideo] = useState<"link" | "arquivo">(valor.video_path ? "arquivo" : "link");
  const [enviando, setEnviando] = useState("");
  const [erro, setErro] = useState("");
  const linkInvalido = !!valor.video_url?.trim() && !analisarVideo(valor.video_url);

  async function upload(tipo: "imagem" | "video", arquivo?: File) {
    if (!arquivo) return;
    setErro("");
    setEnviando(tipo === "imagem" ? "Enviando imagem…" : "Enviando vídeo…");
    onEnviando?.(true);
    try {
      if (tipo === "imagem") onMudar({ ...valor, imagem_path: await enviarImagem("exercicios", arquivo) });
      else onMudar({ ...valor, video_path: await enviarVideo(arquivo), video_url: null });
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setEnviando("");
      onEnviando?.(false);
    }
  }

  function trocarModo(m: "link" | "arquivo") {
    setModoVideo(m);
    // Só um tipo de vídeo vale por vez
    onMudar(m === "link" ? { ...valor, video_path: null } : { ...valor, video_url: null });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-cinza">Imagem demonstrativa (JPG, PNG, WebP ou GIF; é reduzida automaticamente)</span>
        <div className="flex flex-wrap gap-2">
          <label className="botao-secundario cursor-pointer text-sm">
            {valor.imagem_path ? "Trocar imagem" : "Enviar imagem"}
            <input type="file" accept="image/*" aria-label={`${prefixo}Arquivo de imagem`} className="sr-only" onChange={(e) => upload("imagem", e.target.files?.[0])} />
          </label>
          {valor.imagem_path && (
            <button type="button" className="botao-perigo text-sm" onClick={() => onMudar({ ...valor, imagem_path: null })}>Remover imagem</button>
          )}
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-[13px] text-cinza">Vídeo demonstrativo (opcional)</legend>
        <div className="flex gap-2">
          <button type="button" aria-pressed={modoVideo === "link"} onClick={() => trocarModo("link")}
            className={`botao h-9 border text-sm ${modoVideo === "link" ? "border-vermelho bg-vermelho" : "border-borda"}`}>Link (YouTube, Vimeo)</button>
          <button type="button" aria-pressed={modoVideo === "arquivo"} onClick={() => trocarModo("arquivo")}
            className={`botao h-9 border text-sm ${modoVideo === "arquivo" ? "border-vermelho bg-vermelho" : "border-borda"}`}>Enviar arquivo</button>
        </div>
        {modoVideo === "link" ? (
          <>
            <input value={valor.video_url ?? ""} onChange={(e) => onMudar({ ...valor, video_url: e.target.value })} placeholder="https://youtu.be/…" aria-label={`${prefixo}Link do vídeo`} className="campo-admin" />
            {linkInvalido && <p className="text-sm text-vermelho-texto">Link inválido.</p>}
            <p className="text-[13px] text-cinza">Recomendado: vídeo &quot;não listado&quot; no YouTube (grátis e sem limite de acesso).</p>
          </>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              <label className="botao-secundario cursor-pointer text-sm">
                {valor.video_path ? "Trocar vídeo" : "Escolher vídeo"}
                <input type="file" accept="video/mp4,video/webm,video/quicktime" aria-label={`${prefixo}Arquivo de vídeo`} className="sr-only" onChange={(e) => upload("video", e.target.files?.[0])} />
              </label>
              {valor.video_path && (
                <button type="button" className="botao-perigo text-sm" onClick={() => onMudar({ ...valor, video_path: null })}>Remover vídeo</button>
              )}
            </div>
            <p className="text-[13px] text-cinza">Ideal para clipes curtos (até ~10 s, sem som). Máximo {LIMITE_VIDEO_MB} MB.</p>
          </>
        )}
      </fieldset>
      {enviando && <p role="status" className="text-sm text-cinza">{enviando}</p>}
      {erro && <p role="alert" className="text-sm text-vermelho-texto">{erro}</p>}
    </div>
  );
}

export const linkDeVideoInvalido = (v: ValoresMidia) => !!v.video_url?.trim() && !analisarVideo(v.video_url);

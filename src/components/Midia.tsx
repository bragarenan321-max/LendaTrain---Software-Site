"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { analisarVideo, urlMidia } from "@/lib/midia";

/**
 * Mostra a demonstração de um exercício: vídeo enviado (em loop, sem som), vídeo externo
 * (carregado só quando tocado, para a página abrir rápido) ou imagem.
 */
export function MidiaExercicio({
  imagem_path,
  video_path,
  video_url,
  nome,
  className = "",
  prioridade = false,
}: {
  imagem_path: string | null;
  video_path: string | null;
  video_url: string | null;
  nome: string;
  className?: string;
  prioridade?: boolean;
}) {
  const [tocando, setTocando] = useState(false);
  const imagem = urlMidia(imagem_path);
  const externo = analisarVideo(video_url);

  if (video_path) {
    return (
      <video
        className={`h-full w-full bg-black object-contain ${className}`}
        src={urlMidia(video_path)!}
        poster={imagem ?? undefined}
        muted
        loop
        playsInline
        autoPlay
        controls
        preload={prioridade ? "auto" : "metadata"}
        aria-label={`Vídeo demonstrativo: ${nome}`}
      />
    );
  }

  if (externo && externo.tipo !== "link") {
    if (tocando) {
      return (
        <iframe
          className={`h-full w-full bg-black ${className}`}
          src={externo.embed}
          title={`Vídeo demonstrativo: ${nome}`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      );
    }
    const capa = imagem ?? (externo.tipo === "youtube" ? externo.thumb : null);
    return (
      <button
        type="button"
        onClick={() => setTocando(true)}
        className={`group relative flex h-full w-full items-center justify-center bg-[#111] ${className}`}
        aria-label={`Assistir vídeo: ${nome}`}
      >
        {capa && <img src={capa} alt="" className="absolute inset-0 h-full w-full object-cover" loading={prioridade ? "eager" : "lazy"} decoding="async" />}
        <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-vermelho shadow-lg transition-transform group-active:scale-95">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        </span>
      </button>
    );
  }

  if (imagem) {
    return (
      <img
        src={imagem}
        alt={`Demonstração: ${nome}`}
        className={`h-full w-full object-contain ${className}`}
        loading={prioridade ? "eager" : "lazy"}
        fetchPriority={prioridade ? "high" : "auto"}
        decoding="async"
      />
    );
  }

  return (
    <div className={`flex h-full w-full flex-col items-center justify-center gap-2 bg-[#111] text-cinza-escuro ${className}`}>
      <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 17l-5-5-9 8" /></svg>
      {externo?.tipo === "link" ? (
        <a href={externo.url} target="_blank" rel="noopener noreferrer" className="text-sm text-vermelho-texto underline">Abrir vídeo demonstrativo</a>
      ) : (
        <span className="text-sm">Sem demonstração</span>
      )}
    </div>
  );
}

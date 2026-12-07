"use client";

import { criarClienteNavegador } from "@/lib/supabase/browser";
import { BUCKET } from "@/lib/midia";

/** Reduz e converte a imagem para WebP no próprio navegador (arquivos leves = telas rápidas). */
export async function comprimirImagem(arquivo: File, maxLado = 1280, qualidade = 0.8): Promise<{ blob: Blob; ext: string; tipo: string }> {
  // GIF animado é mantido como está (a conversão perderia a animação)
  if (arquivo.type === "image/gif") return { blob: arquivo, ext: "gif", tipo: "image/gif" };
  const bitmap = await createImageBitmap(arquivo).catch(() => null);
  if (!bitmap) throw new Error("Não foi possível ler esta imagem. Use JPG, PNG, WebP ou GIF.");
  const escala = Math.min(1, maxLado / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * escala);
  const h = Math.round(bitmap.height * escala);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const webp = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/webp", qualidade));
  if (webp && webp.type === "image/webp") return { blob: webp, ext: "webp", tipo: "image/webp" };
  // Safari antigo não gera WebP: usa JPEG
  const jpg = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.82));
  if (!jpg) throw new Error("Falha ao processar a imagem.");
  return { blob: jpg, ext: "jpg", tipo: "image/jpeg" };
}

export const LIMITE_VIDEO_MB = 50;

/** Envia um arquivo ao Storage e devolve o caminho salvo. */
export async function enviarArquivo(pasta: "exercicios" | "capas" | "videos", blob: Blob, ext: string, tipo: string): Promise<string> {
  const supabase = criarClienteNavegador();
  const path = `${pasta}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
    contentType: tipo,
    cacheControl: "31536000", // nome único por arquivo: pode ficar em cache por 1 ano
    upsert: false,
  });
  if (error) throw new Error("Falha no envio do arquivo: " + error.message);
  return path;
}

export async function enviarImagem(pasta: "exercicios" | "capas", arquivo: File, maxLado?: number) {
  const { blob, ext, tipo } = await comprimirImagem(arquivo, maxLado);
  return enviarArquivo(pasta, blob, ext, tipo);
}

export async function enviarVideo(arquivo: File) {
  if (arquivo.size > LIMITE_VIDEO_MB * 1024 * 1024)
    throw new Error(`Vídeo muito grande (máximo ${LIMITE_VIDEO_MB} MB). Para vídeos longos, use um link do YouTube.`);
  const ext = (arquivo.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
  const tipo = arquivo.type || (ext === "webm" ? "video/webm" : ext === "mov" ? "video/quicktime" : "video/mp4");
  return enviarArquivo("videos", arquivo, ext, tipo);
}

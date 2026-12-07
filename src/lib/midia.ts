import { SUPABASE_URL } from "@/lib/env";

export const BUCKET = "midia";

/** Endereço público (via CDN) de um arquivo do bucket de mídia. */
export function urlMidia(path: string | null | undefined): string | null {
  if (!path) return null;
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export type VideoExterno =
  | { tipo: "youtube"; id: string; embed: string; thumb: string }
  | { tipo: "vimeo"; id: string; embed: string; thumb: null }
  | { tipo: "link"; url: string };

/** Reconhece links do YouTube e Vimeo para exibir o vídeo dentro da página. */
export function analisarVideo(url: string | null | undefined): VideoExterno | null {
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.replace(/^www\.|^m\./, "");
  let yt: string | null = null;
  if (host === "youtu.be") yt = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") yt = u.searchParams.get("v");
    else {
      const m = u.pathname.match(/^\/(shorts|embed|live|v)\/([^/?#]+)/);
      if (m) yt = m[2];
    }
  }
  if (yt && /^[A-Za-z0-9_-]{6,20}$/.test(yt)) {
    return {
      tipo: "youtube",
      id: yt,
      embed: `https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0&playsinline=1`,
      thumb: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`,
    };
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const m = u.pathname.match(/(\d{6,})/);
    if (m) return { tipo: "vimeo", id: m[1], embed: `https://player.vimeo.com/video/${m[1]}?autoplay=1`, thumb: null };
  }
  return { tipo: "link", url: u.toString() };
}

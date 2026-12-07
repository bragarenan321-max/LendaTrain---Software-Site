import { tokenValido } from "@/lib/aluno";

export async function GET(_: Request, ctx: RouteContext<"/a/[token]/manifest.webmanifest">) {
  const { token } = await ctx.params;
  if (!tokenValido(token)) return new Response("Não encontrado", { status: 404 });
  return Response.json(
    {
      name: "LENDATRAIN",
      short_name: "LENDATRAIN",
      start_url: `/a/${token}`,
      scope: `/a/${token}`,
      display: "standalone",
      background_color: "#000000",
      theme_color: "#000000",
      icons: [
        { src: "/marca/icone-192.png", sizes: "192x192", type: "image/png" },
        { src: "/marca/icone-512.png", sizes: "512x512", type: "image/png" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "private, max-age=86400" } },
  );
}

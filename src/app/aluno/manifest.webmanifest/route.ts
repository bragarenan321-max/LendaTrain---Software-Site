export const dynamic = "force-static";

export function GET() {
  return Response.json(
    {
      name: "LENDATRAIN",
      short_name: "LENDATRAIN",
      start_url: "/aluno",
      scope: "/",
      display: "standalone",
      background_color: "#000000",
      theme_color: "#000000",
      icons: [
        { src: "/marca/icone-192.png", sizes: "192x192", type: "image/png" },
        { src: "/marca/icone-512.png", sizes: "512x512", type: "image/png" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json" } },
  );
}

import { NextResponse, type NextRequest } from "next/server";
import { criarClienteAdmin } from "@/lib/supabase/server";

// Renova o login do profissional e grava os novos cookies (páginas não podem gravar cookies).
export async function GET(req: NextRequest) {
  const supabase = await criarClienteAdmin();
  const { data } = await supabase.auth.getClaims();
  const destino = req.nextUrl.searchParams.get("destino") ?? "/admin";
  const seguro = destino.startsWith("/admin") ? destino : "/admin";
  return NextResponse.redirect(new URL(data?.claims?.sub ? seguro : "/login", req.url));
}

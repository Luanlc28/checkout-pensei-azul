import { NextResponse, type NextRequest } from "next/server";

/** Protege o painel /admin com usuário e senha (ADMIN_USER / ADMIN_PASSWORD). */
export function middleware(req: NextRequest) {
  const user = process.env.ADMIN_USER;
  const pass = process.env.ADMIN_PASSWORD;
  if (!user || !pass) return new NextResponse("Painel desativado: configure ADMIN_USER e ADMIN_PASSWORD", { status: 503 });

  const header = req.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    const [u, ...p] = atob(header.slice(6)).split(":");
    if (u === user && p.join(":") === pass) return NextResponse.next();
  }
  return new NextResponse("Acesso restrito", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Pensei Azul admin"' },
  });
}

export const config = { matcher: ["/admin/:path*"] };

import { NextResponse, type NextRequest } from "next/server";
import { EARLY_COOKIE, earlyAccessToken } from "@/lib/earlyAccess";

/**
 * 1) Em produção, quem entra por um endereço de deploy da Vercel (…-lc28.vercel.app) é levado ao
 *    domínio oficial — o Apple Pay só funciona nos domínios cadastrados na Stripe.
 * 2) Protege o painel /admin com usuário e senha (ADMIN_USER / ADMIN_PASSWORD). Quem entra ganha o
 *    cookie de acesso antecipado: consegue comprar antes da abertura do drop (testes).
 */
export async function middleware(req: NextRequest) {
  const official = process.env.VERCEL_PROJECT_PRODUCTION_URL; // ex.: checkout-pensei-azul.vercel.app
  const host = req.headers.get("host");
  if (process.env.VERCEL_ENV === "production" && official && host && host !== official) {
    const url = req.nextUrl.clone();
    url.protocol = "https";
    url.host = official;
    url.port = "";
    return NextResponse.redirect(url, 308);
  }

  if (!req.nextUrl.pathname.startsWith("/admin")) return NextResponse.next();

  const user = process.env.ADMIN_USER;
  const pass = process.env.ADMIN_PASSWORD;
  if (!user || !pass) return new NextResponse("Painel desativado: configure ADMIN_USER e ADMIN_PASSWORD", { status: 503 });

  const header = req.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    const [u, ...p] = atob(header.slice(6)).split(":");
    if (u === user && p.join(":") === pass) {
      const res = NextResponse.next();
      res.cookies.set(EARLY_COOKIE, await earlyAccessToken(), { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
      return res;
    }
  }
  return new NextResponse("Acesso restrito", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Pensei Azul admin"' },
  });
}

// Páginas (não APIs, nem arquivos estáticos): webhooks e chamadas internas não são redirecionados.
export const config = { matcher: ["/((?!api/|_next/|.*\\..*).*)"] };

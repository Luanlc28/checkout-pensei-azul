// Acesso antecipado para testes: quem entra no /admin recebe este cookie e compra antes da abertura.
export const EARLY_COOKIE = "pa_early";

/** Token derivado do login do /admin (não dá para adivinhar sem a senha). Vazio se o admin não estiver configurado. */
export async function earlyAccessToken(): Promise<string> {
  const user = process.env.ADMIN_USER;
  const pass = process.env.ADMIN_PASSWORD;
  if (!user || !pass) return "";
  const data = new TextEncoder().encode(`pa-early:${user}:${pass}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

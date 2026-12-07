// supabase/functions/acces — Codi d'accés de 6 xifres per passar per WhatsApp.
//
// Per què: el correu que envia Supabase (pla gratuït, sense SMTP propi) només porta
// un enllaç, i l'enllaç obre la sessió al dispositiu on es llegeix el correu (sovint
// l'ordinador), no al mòbil on hi ha l'app. Amb aquest codi l'alumna entra des del mòbil:
// "Ja tinc un codi" → correu + codi.
//
// Qui la pot cridar:
//   · una professora amb la sessió iniciada (Authorization: Bearer <jwt>)
//   · la base de dades / l'administració amb la capçalera x-push-secret
// Només dona codis a correus autoritzats (alumnes convidades o actives, i professores).
//   POST { email } → { email, code }
import { createClient } from "jsr:@supabase/supabase-js@2.45.4";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, x-push-secret, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json" } });

async function callerAllowed(req: Request) {
  const secret = req.headers.get("x-push-secret");
  if (secret) {
    const { data: cfg } = await sb.rpc("get_push_config");
    return !!cfg && secret === cfg.push_secret;
  }
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!jwt) return false;
  const { data, error } = await sb.auth.getUser(jwt);
  if (error || !data?.user) return false;
  const { data: prof } = await sb.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  return prof?.role === "teacher";
}

async function codeFor(email: string) {
  let r = await sb.auth.admin.generateLink({ type: "magiclink", email });
  if (r.error) {
    // Encara no ha entrat mai: es crea el compte (el disparador posa el rol que toca) i es torna a provar
    const c = await sb.auth.admin.createUser({ email, email_confirm: true });
    if (c.error) throw c.error;
    r = await sb.auth.admin.generateLink({ type: "magiclink", email });
    if (r.error) throw r.error;
  }
  return r.data.properties.email_otp;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!(await callerAllowed(req))) return json({ error: "forbidden" }, 403);

  const body = await req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "email" }, 400);

  const { data: ok } = await sb.rpc("access_code_allowed", { e: email });
  if (!ok) return json({ error: "not-allowed" }, 403);

  try {
    const code = await codeFor(email);
    return json({ email, code });
  } catch (_e) {
    return json({ error: "failed" }, 500);
  }
});

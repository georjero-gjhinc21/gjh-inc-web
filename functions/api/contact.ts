/** Contact intake shared by the Cloudflare Pages worker and Next.js. */
import { hasZohoCredentials, syncZohoIntake, ZohoIntakeError, type ZohoEnv } from "./zoho-intake.ts";

type Env = ZohoEnv & {
  RESEND_API_KEY?: string;
  CONTACT_TO_EMAIL?: string;
};

type EventContext = {
  request: Request;
  env: Env;
  defer?: (task: Promise<void>) => void;
};

function readText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function campaignAttribution(request: Request) {
  const query = new URL(request.url).searchParams;
  return ["utm_source", "utm_medium", "utm_campaign", "utm_content"]
    .flatMap((key) => {
      const value = query.get(key)?.trim();
      return value && /^[a-z0-9_.-]{1,100}$/i.test(value) ? [`${key}: ${value}`] : [];
    })
    .join("\n");
}

export async function onRequestPost({ request, env, defer }: EventContext) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "Send valid JSON" }, { status: 400 });
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload))
    return Response.json({ error: "Send valid JSON" }, { status: 400 });

  const fields = payload as Record<string, unknown>;
  if (fields.company_website) return Response.json({ ok: true }, { status: 202 });

  const name = readText(fields.name);
  const email = readText(fields.email);
  const organization = readText(fields.organization);
  const message = readText(fields.message);

  if (name.length < 2 || name.length > 120 || /[\r\n]/.test(name))
    return Response.json({ error: "check your name" }, { status: 422 });
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
    return Response.json({ error: "check the email address" }, { status: 422 });
  if (organization.length > 160 || /[\r\n]/.test(organization))
    return Response.json({ error: "check the organization name" }, { status: 422 });
  if (message.length < 20 || message.length > 10000)
    return Response.json({ error: "enter a message between 20 and 10,000 characters" }, { status: 422 });

  const to = env.CONTACT_TO_EMAIL || "consult@gjh-inc.com";
  const key = env.RESEND_API_KEY;
  if (!key) {
    console.error("[contact] RESEND_API_KEY is missing");
    return Response.json({ error: "email delivery is unavailable" }, { status: 503 });
  }

  const reference = crypto.randomUUID();
  const attribution = campaignAttribution(request);
  const text = [
    `${name} <${email}>\nOrganization: ${organization || "—"}`,
    message,
    `Inquiry reference: ${reference}`,
    attribution,
  ].filter(Boolean).join("\n\n");

  let delivered = false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "gjh-inc.com <consult@gjh-inc.com>",
        to: [to],
        reply_to: email,
        subject: `Enquiry — ${name}${organization ? ` (${organization})` : ""}`,
        text,
      }),
    });

    delivered = res.ok;
    if (!delivered) console.error("[contact] Resend rejected delivery", res.status);
  } catch {
    console.error("[contact] Resend request failed");
  }

  if (!delivered)
    return Response.json({ error: "email delivery is unavailable" }, { status: 502 });

  if (hasZohoCredentials(env)) {
    const sync = syncZohoIntake(env, { reference, name, email, organization, attribution })
      .catch((error: unknown) => {
        const reason = error instanceof ZohoIntakeError ? error.message : "Zoho request failed";
        console.error("[contact] Zoho sync needs reconciliation", { reference, reason });
      });
    if (defer) defer(sync);
    else await sync;
  }

  return Response.json({ ok: true, delivered: true });
}

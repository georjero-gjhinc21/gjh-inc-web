export type ZohoEnv = {
  ZOHO_CLIENT_ID?: string;
  ZOHO_CLIENT_SECRET?: string;
  ZOHO_REFRESH_TOKEN?: string;
};

type Intake = {
  reference: string;
  name: string;
  email: string;
  organization: string;
  attribution: string;
};

type Module = "Contacts" | "Leads";
type ApiRow = {
  id?: string;
  Email?: string;
  Secondary_Email?: string;
  status?: string;
  details?: { id?: string };
};

export class ZohoIntakeError extends Error {}

const apiBase = "https://www.zohoapis.com/crm/v8";
const oauthErrorCodes = new Set([
  "invalid_client", "invalid_client_secret", "invalid_grant", "invalid_code",
  "invalid_refresh_token", "invalid_request", "invalid_scope", "unsupported_grant_type",
]);

async function crmRequest(token: string, path: string, data?: unknown): Promise<ApiRow[]> {
  const response = await fetch(`${apiBase}/${path}`, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: `Zoho-oauthtoken ${token}`,
      "Content-Type": "application/json",
    },
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(5000),
  });
  if (response.status === 204) return [];
  if (!response.ok) throw new ZohoIntakeError(`CRM request returned ${response.status}`);

  const body = (await response.json()) as { data?: ApiRow[]; info?: { more_records?: boolean } };
  if (!Array.isArray(body.data) || body.info?.more_records) throw new ZohoIntakeError("CRM response needs review");
  return body.data;
}

async function findExactEmail(token: string, crmModule: Module, email: string) {
  const query = new URLSearchParams({ email, fields: "Email,Secondary_Email" });
  const rows = await crmRequest(token, `${crmModule}/search?${query}`);
  const matching = rows.filter((row) =>
    [row.Email, row.Secondary_Email].some((value) => value?.trim().toLowerCase() === email)
  );
  if (matching.length > 1 || (matching.length === 1 && !matching[0].id))
    throw new ZohoIntakeError("CRM email match needs review");
  return matching[0]?.id;
}

export function hasZohoCredentials(env: ZohoEnv) {
  return Boolean(env.ZOHO_CLIENT_ID && env.ZOHO_CLIENT_SECRET && env.ZOHO_REFRESH_TOKEN);
}

export async function syncZohoIntake(env: ZohoEnv, intake: Intake) {
  const { ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN } = env;
  if (!ZOHO_CLIENT_ID || !ZOHO_CLIENT_SECRET || !ZOHO_REFRESH_TOKEN) return;

  const email = intake.email.toLowerCase();
  if (email.length > 100) throw new ZohoIntakeError("Email exceeds the CRM field limit");

  const auth = await fetch("https://accounts.zoho.com/oauth/v2/token?grant_type=refresh_token", {
    method: "POST",
    redirect: "manual",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      client_id: ZOHO_CLIENT_ID,
      client_secret: ZOHO_CLIENT_SECRET,
      refresh_token: ZOHO_REFRESH_TOKEN,
    }).toString(),
    signal: AbortSignal.timeout(5000),
  });
  const result = await auth.json().catch(() => null) as {
    access_token?: string;
    api_domain?: string;
    error?: string;
  } | null;
  const token = result?.access_token;
  if (!auth.ok || !token || result?.api_domain !== "https://www.zohoapis.com") {
    const error = result?.error;
    const code = error && oauthErrorCodes.has(error) ? ` (${error})` :
      result === null ? " (non-JSON response)" : "";
    throw new ZohoIntakeError(`Zoho authorization returned ${auth.status}${code} without a US CRM token`);
  }

  const contact = await findExactEmail(token, "Contacts", email);
  const crmModule = contact ? "Contacts" : "Leads";
  let id = contact ?? await findExactEmail(token, "Leads", email);

  if (!id) {
    const [lastName, ...firstNames] = intake.name.split(/\s+/).reverse();
    const fromFacebook = /^utm_source: facebook$/im.test(intake.attribution);
    const [lead] = await crmRequest(token, "Leads/upsert", {
      data: [{
        Last_Name: lastName.slice(0, 80),
        First_Name: firstNames.reverse().join(" ").slice(0, 40) || undefined,
        Email: email,
        Company: intake.organization || undefined,
        Lead_Source: fromFacebook ? "Facebook" : undefined,
      }],
      duplicate_check_fields: ["Email"],
      trigger: [],
      skip_feature_execution: [{ name: "cadences" }],
    });
    if (lead?.status !== "success" || !lead.details?.id)
      throw new ZohoIntakeError("Zoho did not confirm the lead");
    id = lead.details.id;
  }

  const [note] = await crmRequest(token, `${crmModule}/${encodeURIComponent(id)}/Notes`, {
    data: [{
      Note_Title: `Website inquiry ${intake.reference}`,
      Note_Content: [
        "Received through gjh-inc.com/contact. See the intake inbox for the message.",
        intake.attribution,
      ].filter(Boolean).join("\n\n"),
    }],
  });
  if (note?.status !== "success") throw new ZohoIntakeError("Zoho did not confirm the inquiry note");
}

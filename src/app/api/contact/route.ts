import { onRequestPost } from "../../../../functions/api/contact";

export const runtime = "edge";

export function POST(request: Request) {
  return onRequestPost({
    request,
    env: {
      CONTACT_TO_EMAIL: process.env.CONTACT_TO_EMAIL,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      ZOHO_CLIENT_ID: process.env.ZOHO_CLIENT_ID,
      ZOHO_CLIENT_SECRET: process.env.ZOHO_CLIENT_SECRET,
      ZOHO_REFRESH_TOKEN: process.env.ZOHO_REFRESH_TOKEN,
    },
  });
}

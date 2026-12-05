# Zoho contact intake

The corporate form sends the existing inquiry email first. If the production Zoho bindings are present, it then matches an exact primary or secondary email against Contacts and Leads. It reuses a matching record or upserts a Lead by email. Facebook inquiries use the existing Facebook lead source on newly created Leads. A note holds the inquiry reference and approved UTM tags. The original message stays in the intake mailbox.

## Enable in production

1. Authorize a dedicated US Zoho OAuth client in the GJH INC organization. Use a Zoho user with access to search Contacts and Leads and to create Leads and notes. Consult the [Search Records](https://www.zoho.com/crm/developer/docs/api/v8/search-records.html), [Upsert Records](https://www.zoho.com/crm/developer/docs/api/v8/upsert-records.html), and [Insert Notes](https://www.zoho.com/crm/developer/docs/api/v8/create-notes.html) scope requirements. Avoid an organization-wide CRM scope.
2. Set the encrypted bindings `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, and `ZOHO_REFRESH_TOKEN` in the `gjh-inc-web` Cloudflare Pages production environment. Keep the values out of code, logs, issue text, and chat.
3. Deploy, then submit a clearly labeled synthetic inquiry using a test address approved for the CRM. Verify the email, the Zoho record, and the note all use the same inquiry reference. Verify attribution on the note and the Facebook source on a new tagged Lead. Repeat the submission and verify that it adds an inquiry note to the same record.
4. Set the OAuth user's default Lead ownership and internal follow-up process before routing real inquiries. Review Zoho's plan limits and assignment behavior for that user.

If Zoho declines a request, the form retains the delivered email and logs the inquiry reference for reconciliation. The intake owner can match the email to the CRM by reference and manually add a missing note or Lead. If the search returns multiple exact matches in one module, review them in Zoho before linking. Removing a Zoho binding and redeploying returns to email-only intake.

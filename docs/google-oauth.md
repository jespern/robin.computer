# Google OAuth policy pages — 4 December 2026

Public URLs for Google Auth Platform → Branding:

- Application home page: https://robin.computer/
- Privacy policy: https://robin.computer/privacy/
- Terms of service: https://robin.computer/terms/

The owner confirmed Jesper Nøhr as operator and jesper@noehr.org as the public
support/privacy contact. Both pages use the existing site design and are linked
from all five page footers, readable without sign-in or JavaScript. No OAuth
client configuration, permission, private application or source data was changed.

## Sources checked

- [Google brand verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification): same-domain public policy, home-page links, authorised domains and accurate branding.
- [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy): access, use, sharing, Limited Use and consent.
- [Workspace user data and developer policy](https://developers.google.com/workspace/workspace-api-user-data-developer-policy): user-facing AI features, no general-purpose model training, human access, deletion and in-product disclosure.
- [Restricted-scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification): additional review and possible security assessment.
- Robin `internal/accounts/accounts.go`: actual Google scopes, credential handling,
  and Remove explicitly retains imported records. `SPEC.md` I14 and source/model
  descriptions, plus the site's previously checked architecture, establish the
  categories and external processing disclosed. No real account data was read.

## Before submission

Publishing pages is not evidence that Google has approved the connector or that
all production compliance checks have passed. The following remain operator
checks, not changes made by this website task:

1. Verify robin.computer ownership with the Google project owner's account;
   set the URLs above, Robin's name/logo and the monitored support contact in
   Branding. Verify any other actual redirect/origin domains too.
2. Declare the scopes the connector actually requests. Current source lists
   full Gmail (`https://mail.google.com/`), Gmail read/send, Calendar read and
   Calendar events. Explain the IMAP requirement and enabled actions; remove
   unused scopes rather than requesting permissions for future functionality.
   These pages do not enable sends or calendar writes.
3. Check that the normal account-connection flow explains external AI processing
   immediately before consent. A link to the policy alone is not a substitute
   for Google's required in-product disclosure. No connection UI was audited
   or altered in this task.
4. Check every provider that receives Google-derived data has appropriate terms
   and settings preventing general-purpose training, including subscription
   model accounts and optional embeddings. These contractual/account settings
   were not inspected. The policy's Limited Use statement is a commitment,
   not a claim that vendor settings have been audited.
5. Verify the actual production security controls, international-transfer
   arrangements where required, retention settings and manual deletion process
   (sources, indexes, summaries, graph/memory and eventual backup expiry).
   Revocation/disconnection alone retains imported data. Do not promise instant
   or automatic deletion; reapply completed deletion requests after a restore.
6. Complete Google's applicable sensitive/restricted-scope review, demonstration
   and any required security assessment. Pages do not replace these steps.

This is a basic public policy/terms set, not a full legal or security assessment.
No company, postal address, fixed deletion deadline, backup lifetime or governing
jurisdiction was invented. Review it again before offering a hosted service or
changing how Google data is used.

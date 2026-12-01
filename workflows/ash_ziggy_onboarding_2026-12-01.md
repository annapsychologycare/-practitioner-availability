# Approved practitioner onboarding — 1 December 2026

Anna explicitly approved Ash Agahi and Ziggy Razuki for the matching app. Reviewed internal membership now contains 26 IDs, adding only Ash `50438000002949007` and Ziggy `50438000015341004`. Both fresh records belong to PsychologyCare and have blank Directory_category. No automatic discovery enabled. Meg's unrelated missing-Account blocker remains; never bypass the normal full-ingestion guard.

Initial onboarding is profile-only. Neither practitioner has imported Zanda openings. CRM working hours are not appointment openings. Ziggy has Camberwell `8am to 2PM Fridays`; Ash's three hours fields are null. Leave/client notice fields are blank. Existing 24 profiles, slots, timestamp and cached horizon remain unchanged. Normal new/edited leave approval holds apply.

Both carry `availability_unverified: true`. When no openings are present, client email uses a neutral “No appointment openings have been verified for this profile yet” message—not the generic fully-booked/waitlist claim. If verified slots later arrive, ordinary slot display takes precedence automatically. The existing 24 practitioners' email policy is unchanged.

Classification labels come directly from CRM Modality, not inferred from biography or fee schedule. `scripts/onboarded_classification_baseline.json` preserves initial Modality values for future classification comparison because these IDs are absent from historical 4 November sources. Both reviewed ID manifests and normal app active-name membership include them. Initial photos are explicitly non-portrait initials placeholders, not invented portraits.

Data-quality limitations: practitioner gender unverified (blank); no experience inferred. Languages blank for both; Ash pronouns and all hours blank; Ziggy Education and long Bio blank. Ash long Bio visibly ends mid-sentence in CRM and is imported verbatim; intact Short_Bio is available for client email. Billing types, client age groups, client types, qualifications, presentations/modalities, style and fees come from fresh explicit CRM fields. Ash internal intake note remains separate and must never appear in client output. Accepting_New_Clients is empty for both: no explicit open/closed claim is added.

Future availability refresh may match exact app names if Zanda supplies reviewed availability appointments; this run neither fetched nor invented them. Do not copy historical/private appointment reports into the app. Existing pause/departure/privacy rules remain unchanged.

Audit: `onboarding-2026-12-01/README.md`; private fresh source/field evidence is retained there, not in GitHub.

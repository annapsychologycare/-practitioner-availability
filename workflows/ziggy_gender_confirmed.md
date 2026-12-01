# Ziggy practitioner gender — Anna confirmation, 1 December 2026

Anna explicitly confirmed Ziggy Razuki is male and authorized updating matching. Stable app ID 28; CRM Contact 50438000015341004. Set app `gender` to `Male`.

Fresh Contacts metadata has **no practitioner-gender field**. `Pronouns` already says `He/Him`; this is not used as a gender inference. `Gender_Identity_of_clients_I_like_to_see` describes clients, not Ziggy, and must not be changed for this purpose. No CRM change made; do not invent/repurpose a field or silently create schema.

Practitioner `gender` remains a reviewed app-managed identity value. Existing daily/weekly CRM mappers do not overwrite it; preserve this confirmed value through merges. Do not restore the onboarding blank, rebuild identity from historical snapshots, or derive gender from title/pronouns/style. If a proper CRM practitioner-gender field is later authorized, map this explicit fact there before transferring authority.

Only Ziggy's gender changes. Notes, fees, photo, slots, timestamp, hours, Medicare email exception and all other profiles/policies unchanged. See `ziggy-gender-2026-12-01/README.md` for tests/publication.

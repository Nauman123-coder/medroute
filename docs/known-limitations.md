# Known limitations (test version)

Read this before relying on any result from this app.

## Data

- All doctors, hospitals, fees, and timings are fictional sample data.
- Hospital coordinates are approximate and only used for map links.

## Safety layers and how they were measured

- The emergency rule layer was tuned on a development set (56 cases). On an unseen holdout set of 15 cases, the rules alone caught 4 of 8 emergencies (50%). The model caught the rest, giving 8 of 8 overall with no false alarms.
- These samples are small. With zero misses in 8 cases, the true miss rate could still be roughly 3/8 (rule of three). Do not read 100% as a safety guarantee.
- If the model is unavailable, only the rules protect the user, and about half of unseen emergencies may not be flagged. The fallback screen then tells the user to call Rescue 1122 if symptoms are severe.
- The test labels were written by the developer, not reviewed by a clinician. Treat the accuracy numbers as a development signal.
- Accepted false alarms (the emergency screen appears for harmless text): "I can't wake up in the morning", "I'm not sure about breathing exercises", "short of breath after the stairs", "my chest hurts when I cough after the gym". This is a deliberate trade, because a missed emergency costs far more than an extra warning.
- The rules do not cover every misspelling or unusual phrasing. Severe pain alone, sudden severe headache, high fever in infants, and pregnancy complications have not been reviewed by a clinician and are covered only by the model's judgement.
- Emergency numbers have not been verified for every area of Pakistan.
- The first holdout set has been used and is retired. A new holdout written by other people is still needed.

## Appointments

- Slots are derived from each doctor's days and hours. There is no support for holidays, days off, or different hours on different days.
- Requests are confirmed manually in the database. There are no email, SMS, or WhatsApp notifications.
- Times use a fixed UTC+5 offset (Asia/Karachi).

## Accounts and email

- "Confirm email" is off during the closed test, because the default email sender cannot reach general addresses. A real email sender is needed before any public launch.
- Password reset sends an email, so it will not work for ordinary users until that sender exists. Test accounts can be reset by the developer.
- With "Confirm email" on, signing up with an existing address shows a neutral message and does not reveal that the account exists. This is deliberate, to prevent probing for registered emails.
- The signup consent checkbox is not recorded on the server.

## Infrastructure

- The free tiers of Vercel, Supabase, Groq, and Upstash are used. They are not suitable for real patients or commercial use.
- The symptom endpoint allows 8 requests per minute per IP address and 300 per day in total. Many mobile users can share one IP address, so the per-IP limit may affect them.
- The Groq free tier can rate limit the app under load, in which case the fallback screen appears.

## Privacy

- Symptom text is sent to a third-party AI provider and is not stored by Medroute. The provider's own retention terms have not been reviewed in detail.
- Account deletion is manual, by email request.
- The privacy notice is a draft and has not been reviewed by a lawyer.

## Not built yet

Doctor accounts and dashboard, real availability, notifications, sorting by distance, an Urdu interface, reviews, payments, video consultations, reports, and prescriptions.
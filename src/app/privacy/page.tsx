import Link from "next/link";

export const metadata = { title: "Privacy - Medroute" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6 text-sm leading-relaxed">
      <Link href="/" className="text-gray-400 underline">
        Home
      </Link>
      <h1 className="text-2xl font-bold">Privacy notice</h1>
      <p className="rounded border border-yellow-700 p-3 text-yellow-500">
        Draft for the test version of Medroute. It describes what the app does
        today and will be revised before any public launch.
      </p>

      <section>
        <h2 className="text-lg font-semibold">What Medroute is</h2>
        <p className="mt-2">
          Medroute suggests which type of doctor to see and lets you request an
          appointment. It does not diagnose conditions and is not medical
          advice. In an emergency, call Rescue 1122 or go to the nearest
          emergency department. All doctors and hospitals currently shown are
          sample data used for testing.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-semibold">What we collect</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Account details: your name, your email address, and your password, which is stored only as a protected hash by our login provider.</li>
          <li>Appointment requests: which listing you chose, the date and time, and the status. We do not store symptom text with appointments.</li>
          <li>Your IP address, used briefly to limit how fast one visitor can use the symptom tool.</li>
          <li>A login session cookie. We use no advertising or tracking cookies.</li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Symptom descriptions and the AI service</h2>
        <p className="mt-2">
          When you describe your symptoms, the text is sent to a third-party AI
          service (Groq) so it can suggest a specialty. Medroute does not save
          that text in its database, and our server logs are not designed to
          record it. The AI provider handles the text under its own terms.
          Please do not include your name, phone number, or address in the
          description.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Where data is processed</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Database and login: Supabase, with the database in the Singapore region.</li>
          <li>Website hosting: Vercel, which keeps standard request logs.</li>
          <li>Rate limiting: Upstash.</li>
          <li>Symptom suggestions: Groq.</li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Your choices</h2>
        <p className="mt-2">
          You can ask us to delete your account and appointment requests at any
          time by emailing [naumanalishah392@gmail.com].
        </p>
      </section>
    </main>
  );
}
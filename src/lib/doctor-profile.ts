// The consent wording is a DRAFT. Have a lawyer review it before real doctors use it,
// and change CONSENT_VERSION whenever the wording changes.
export const CONSENT_VERSION = "2026-12-draft-1";

export const CONSENT_TEXT = [
  "I confirm that the information I have entered is accurate and that I hold the medical registration I have stated.",
  "I agree that Medroute may check my details with the registration council and with my facility, and may show my name, qualifications, specialty, facility, fees, and hours to patients.",
  "I understand that changes I make are reviewed before they go live, that I am responsible for keeping my fees and hours up to date, and that Medroute may hide or remove my profile.",
  "I can pause my profile at any time and ask for it to be deleted.",
];

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const LANGUAGES = ["Urdu", "English", "Punjabi", "Pashto", "Sindhi", "Saraiki"];

export type LocationForm = {
  id: string | null;
  hospitalId: string; // "" means a facility that is not listed yet
  facility: { name: string; area: string; address: string; phone: string };
  fee: string;
  days: string[];
  start: string;
  end: string;
};

export type ProfileForm = {
  fullName: string;
  pmdc: string;
  specialty: string;
  qualifications: string;
  since: string;
  languages: string[];
  gender: string;
  conditions: string;
  bio: string;
  certificatePath: string;
  locations: LocationForm[];
};

export function emptyLocation(): LocationForm {
  return {
    id: null,
    hospitalId: "",
    facility: { name: "", area: "", address: "", phone: "" },
    fee: "",
    days: [],
    start: "",
    end: "",
  };
}

export function emptyForm(): ProfileForm {
  return {
    fullName: "",
    pmdc: "",
    specialty: "",
    qualifications: "",
    since: "",
    languages: [],
    gender: "",
    conditions: "",
    bio: "",
    certificatePath: "",
    locations: [emptyLocation()],
  };
}

const str = (v: unknown): string => (v === null || v === undefined ? "" : String(v));
const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

// Form -> the JSON object stored in doctor_submissions.data
export function toPayload(f: ProfileForm) {
  return {
    full_name: f.fullName.trim(),
    pmdc_number: f.pmdc.trim(),
    specialty_slug: f.specialty,
    qualifications: f.qualifications.trim(),
    practising_since: f.since ? Number(f.since) : null,
    languages: f.languages,
    gender: f.gender || null,
    conditions_treated: f.conditions
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 15),
    bio: f.bio.trim().slice(0, 600),
    documents: f.certificatePath
      ? [{ kind: "registration_certificate", path: f.certificatePath }]
      : [],
    locations: f.locations.map((l) => ({
      id: l.id,
      hospital_id: l.hospitalId || null,
      facility: l.hospitalId
        ? null
        : {
            name: l.facility.name.trim(),
            area: l.facility.area.trim(),
            address: l.facility.address.trim(),
            phone: l.facility.phone.trim(),
          },
      fee_pkr: l.fee ? Number(l.fee) : null,
      days: l.days,
      start_time: l.start,
      end_time: l.end,
    })),
  };
}

// Stored JSON -> form
export function fromPayload(data: unknown): ProfileForm {
  const d = obj(data);
  const docs = Array.isArray(d.documents) ? d.documents.map(obj) : [];
  const cert = docs.find((x) => x.kind === "registration_certificate");
  const locs = Array.isArray(d.locations) ? d.locations.map(obj) : [];

  return {
    fullName: str(d.full_name),
    pmdc: str(d.pmdc_number),
    specialty: str(d.specialty_slug),
    qualifications: str(d.qualifications),
    since: str(d.practising_since),
    languages: strArr(d.languages),
    gender: str(d.gender),
    conditions: strArr(d.conditions_treated).join(", "),
    bio: str(d.bio),
    certificatePath: cert ? str(cert.path) : "",
    locations: locs.length
      ? locs.map((l) => {
          const f = obj(l.facility);
          return {
            id: l.id ? str(l.id) : null,
            hospitalId: l.hospital_id ? str(l.hospital_id) : "",
            facility: {
              name: str(f.name),
              area: str(f.area),
              address: str(f.address),
              phone: str(f.phone),
            },
            fee: str(l.fee_pkr),
            days: strArr(l.days),
            start: str(l.start_time),
            end: str(l.end_time),
          };
        })
      : [emptyLocation()],
  };
}

export type LiveDoctor = {
  full_name: string;
  pmdc_number: string | null;
  qualifications: string | null;
  practising_since: number | null;
  languages: string[] | null;
  gender: string | null;
  conditions_treated: string[] | null;
  bio: string | null;
  specialties: { slug: string } | null;
};

export type LiveLocation = {
  id: string;
  hospital_id: string;
  fee_pkr: number;
  days: string[];
  start_time: string;
  end_time: string;
};

// Live (approved) data -> form, used when a doctor edits an approved profile
export function fromLive(doc: LiveDoctor, locs: LiveLocation[]): ProfileForm {
  return {
    fullName: doc.full_name,
    pmdc: doc.pmdc_number ?? "",
    specialty: doc.specialties?.slug ?? "",
    qualifications: doc.qualifications ?? "",
    since: doc.practising_since ? String(doc.practising_since) : "",
    languages: doc.languages ?? [],
    gender: doc.gender ?? "",
    conditions: (doc.conditions_treated ?? []).join(", "),
    bio: doc.bio ?? "",
    certificatePath: "",
    locations: locs.length
      ? locs.map((l) => ({
          id: l.id,
          hospitalId: l.hospital_id,
          facility: { name: "", area: "", address: "", phone: "" },
          fee: String(l.fee_pkr),
          days: l.days,
          start: l.start_time.slice(0, 5),
          end: l.end_time.slice(0, 5),
        }))
      : [emptyLocation()],
  };
}

export function validateForSubmit(f: ProfileForm, needsCertificate: boolean): string | null {
  const year = new Date().getFullYear();

  if (f.fullName.trim().length < 3) return "Enter your full name.";
  if (!f.pmdc.trim()) return "Enter your medical registration number.";
  if (!f.specialty) return "Choose your specialty.";
  if (!f.qualifications.trim()) return "Enter your qualifications.";

  const since = Number(f.since);
  if (!f.since || !Number.isInteger(since) || since < 1950 || since > year) {
    return `Enter the year you started practising (1950 to ${year}).`;
  }
  if (f.languages.length === 0) return "Choose at least one language.";
  if (f.bio.trim().length < 20) return "Write a short bio of at least 20 characters.";
  if (f.bio.trim().length > 600) return "Your bio is too long. Keep it under 600 characters.";
  if (needsCertificate && !f.certificatePath) {
    return "Upload a photo or PDF of your registration certificate.";
  }
  if (f.locations.length === 0) return "Add at least one place where you see patients.";

  for (let i = 0; i < f.locations.length; i++) {
    const l = f.locations[i];
    const n = `Place ${i + 1}`;
    if (!l.hospitalId) {
      if (!l.facility.name.trim() || !l.facility.area.trim() || !l.facility.address.trim()) {
        return `${n}: enter the facility name, area, and address.`;
      }
    }
    const fee = Number(l.fee);
    if (!l.fee || !Number.isInteger(fee) || fee < 100 || fee > 100000) {
      return `${n}: enter a consultation fee in PKR (between 100 and 100000).`;
    }
    if (l.days.length === 0) return `${n}: choose at least one working day.`;
    if (!l.start || !l.end || l.start >= l.end) {
      return `${n}: the start time must be earlier than the end time.`;
    }
  }
  return null;
}
"use client";

import { useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  CONSENT_TEXT,
  CONSENT_VERSION,
  DAYS,
  LANGUAGES,
  emptyLocation,
  toPayload,
  validateForSubmit,
  type LocationForm,
  type ProfileForm,
} from "@/lib/doctor-profile";

type Option = { value: string; label: string };
type Message = { kind: "error" | "ok"; text: string } | null;

const ERRORS: Record<string, string> = {
  submission_under_review: "Your profile is already under review.",
  incomplete_profile: "Some required details are missing.",
  consent_required: "Please accept the consent statement.",
  no_draft: "Save your draft first.",
  not_authenticated: "Please log in again.",
  invalid_data: "Some details are invalid or too long.",
};
const friendly = (m: string) => ERRORS[m] ?? "Something went wrong. Please try again.";

const field = "w-full rounded border border-gray-700 bg-black p-2 text-sm";
const label = "mb-1 block text-xs text-gray-400";
const heading = "mt-8 text-lg font-semibold";

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
}

export default function ProfileFormView({
  initial,
  specialties,
  hospitals,
  userId,
  needsCertificate,
  reviewNote,
}: {
  initial: ProfileForm;
  specialties: Option[];
  hospitals: Option[];
  userId: string;
  needsCertificate: boolean;
  reviewNote: string | null;
}) {
  const router = useRouter();
  const [form, setForm] = useState<ProfileForm>(initial);
  const [consent, setConsent] = useState(false);
  const [msg, setMsg] = useState<Message>(null);
  const [busy, setBusy] = useState<"save" | "submit" | "upload" | null>(null);

  function set<K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function setLoc(i: number, patch: Partial<LocationForm>) {
    setForm((f) => ({
      ...f,
      locations: f.locations.map((l, idx) => (idx === i ? { ...l, ...patch } : l)),
    }));
  }

  function addLocation() {
    setForm((f) =>
      f.locations.length >= 5 ? f : { ...f, locations: [...f.locations, emptyLocation()] }
    );
  }

  function removeLocation(i: number) {
    setForm((f) => ({ ...f, locations: f.locations.filter((_, idx) => idx !== i) }));
  }

  async function onCertificate(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const allowed = ["image/jpeg", "image/png", "application/pdf"];
    if (!allowed.includes(file.type)) {
      setMsg({ kind: "error", text: "Please upload a JPG, PNG, or PDF file." });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMsg({ kind: "error", text: "The file is too large. Maximum size is 5 MB." });
      return;
    }

    setBusy("upload");
    setMsg(null);
    const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
    const path = `${userId}/certificate-${Date.now()}.${ext}`;
    const { error } = await createClient()
      .storage.from("doctor-documents")
      .upload(path, file, { contentType: file.type });
    setBusy(null);

    if (error) {
      setMsg({ kind: "error", text: "Upload failed. Please try again." });
      return;
    }
    set("certificatePath", path);
    setMsg({ kind: "ok", text: "File uploaded. Save your draft to keep it." });
  }

  async function saveDraft(): Promise<boolean> {
    const { error } = await createClient().rpc("save_submission_draft", {
      p_data: toPayload(form),
    });
    if (error) {
      setMsg({ kind: "error", text: friendly(error.message) });
      return false;
    }
    return true;
  }

  async function onSave() {
    setBusy("save");
    setMsg(null);
    const ok = await saveDraft();
    setBusy(null);
    if (ok) setMsg({ kind: "ok", text: "Draft saved. You can leave and come back later." });
  }

  async function onSubmit() {
    setMsg(null);
    const problem = validateForSubmit(form, needsCertificate);
    if (problem) {
      setMsg({ kind: "error", text: problem });
      return;
    }
    if (!consent) {
      setMsg({ kind: "error", text: "Please accept the consent statement." });
      return;
    }

    setBusy("submit");
    if (!(await saveDraft())) {
      setBusy(null);
      return;
    }
    const { error } = await createClient().rpc("submit_submission", {
      p_consent_version: CONSENT_VERSION,
    });
    if (error) {
      setBusy(null);
      setMsg({ kind: "error", text: friendly(error.message) });
      return;
    }
    router.push("/doctor");
    router.refresh();
  }

  const chip = (on: boolean) =>
    `rounded border px-3 py-1 text-sm ${on ? "border-white bg-white text-black" : "border-gray-700"}`;

  return (
    <div className="mt-4">
      {reviewNote && (
        <p className="mb-4 rounded border border-red-700 p-3 text-sm">
          <span className="font-semibold text-red-500">Changes requested: </span>
          {reviewNote}
        </p>
      )}

      <h2 className={heading}>About you</h2>
      <div className="mt-3 space-y-4">
        <div>
          <label className={label}>Full name</label>
          <input className={field} value={form.fullName}
            onChange={(e) => set("fullName", e.target.value)} />
        </div>
        <div>
          <label className={label}>Medical registration number</label>
          <input className={field} value={form.pmdc}
            onChange={(e) => set("pmdc", e.target.value)} />
        </div>
        <div>
          <label className={label}>Specialty</label>
          <select className={field} value={form.specialty}
            onChange={(e) => set("specialty", e.target.value)}>
            <option value="">Choose...</option>
            {specialties.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label}>Qualifications (for example MBBS, FCPS)</label>
          <input className={field} value={form.qualifications}
            onChange={(e) => set("qualifications", e.target.value)} />
        </div>
        <div>
          <label className={label}>Year you started practising</label>
          <input className={field} type="number" value={form.since}
            onChange={(e) => set("since", e.target.value)} />
        </div>
        <div>
          <label className={label}>Languages you speak with patients</label>
          <div className="flex flex-wrap gap-2">
            {LANGUAGES.map((l) => (
              <button key={l} type="button" className={chip(form.languages.includes(l))}
                onClick={() => set("languages", toggle(form.languages, l))}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className={label}>Gender (optional)</label>
          <select className={field} value={form.gender}
            onChange={(e) => set("gender", e.target.value)}>
            <option value="">Prefer not to say</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
        </div>
        <div>
          <label className={label}>Conditions you treat, separated by commas (optional)</label>
          <input className={field} value={form.conditions}
            onChange={(e) => set("conditions", e.target.value)} />
        </div>
        <div>
          <label className={label}>Short bio ({form.bio.length}/600)</label>
          <textarea className={field} rows={4} maxLength={600} value={form.bio}
            onChange={(e) => set("bio", e.target.value)} />
        </div>
      </div>

      <h2 className={heading}>Registration certificate</h2>
      <p className="mt-1 text-xs text-gray-500">
        Upload a JPG, PNG, or PDF, up to 5 MB. Only you and our reviewers can see
        it. Please do not upload national ID cards.
        {!needsCertificate && " Optional when you are editing an approved profile."}
      </p>
      <input type="file" accept="image/jpeg,image/png,application/pdf"
        onChange={onCertificate} disabled={busy !== null}
        className="mt-3 text-sm" />
      {busy === "upload" && <p className="mt-2 text-sm text-gray-400">Uploading...</p>}
      {form.certificatePath && (
        <p className="mt-2 text-sm text-gray-400">
          Uploaded: {form.certificatePath.split("/").pop()}
        </p>
      )}

      <h2 className={heading}>Where you see patients</h2>
      <div className="mt-3 space-y-6">
        {form.locations.map((l, i) => (
          <div key={i} className="rounded-lg border border-gray-700 p-4">
            <p className="mb-3 text-sm font-semibold">Place {i + 1}</p>
            <div className="space-y-4">
              <div>
                <label className={label}>Facility</label>
                <select className={field} value={l.hospitalId}
                  onChange={(e) => setLoc(i, { hospitalId: e.target.value })}>
                  <option value="">My place is not listed (add it)</option>
                  {hospitals.map((h) => (
                    <option key={h.value} value={h.value}>{h.label}</option>
                  ))}
                </select>
              </div>

              {!l.hospitalId && (
                <>
                  <div>
                    <label className={label}>Facility name</label>
                    <input className={field} value={l.facility.name}
                      onChange={(e) => setLoc(i, { facility: { ...l.facility, name: e.target.value } })} />
                  </div>
                  <div>
                    <label className={label}>Area or sector (for example F-8)</label>
                    <input className={field} value={l.facility.area}
                      onChange={(e) => setLoc(i, { facility: { ...l.facility, area: e.target.value } })} />
                  </div>
                  <div>
                    <label className={label}>Full address</label>
                    <input className={field} value={l.facility.address}
                      onChange={(e) => setLoc(i, { facility: { ...l.facility, address: e.target.value } })} />
                  </div>
                  <div>
                    <label className={label}>Facility phone number</label>
                    <input className={field} value={l.facility.phone}
                      onChange={(e) => setLoc(i, { facility: { ...l.facility, phone: e.target.value } })} />
                  </div>
                </>
              )}

              <div>
                <label className={label}>Consultation fee (PKR)</label>
                <input className={field} type="number" value={l.fee}
                  onChange={(e) => setLoc(i, { fee: e.target.value })} />
              </div>
              <div>
                <label className={label}>Working days</label>
                <div className="flex flex-wrap gap-2">
                  {DAYS.map((d) => (
                    <button key={d} type="button" className={chip(l.days.includes(d))}
                      onClick={() => setLoc(i, { days: toggle(l.days, d) })}>
                      {d}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className={label}>From</label>
                  <input className={field} type="time" value={l.start}
                    onChange={(e) => setLoc(i, { start: e.target.value })} />
                </div>
                <div className="flex-1">
                  <label className={label}>To</label>
                  <input className={field} type="time" value={l.end}
                    onChange={(e) => setLoc(i, { end: e.target.value })} />
                </div>
              </div>
            </div>
            {form.locations.length > 1 && (
              <button type="button" onClick={() => removeLocation(i)}
                className="mt-4 text-xs text-red-500 underline">
                Remove this place
              </button>
            )}
          </div>
        ))}
      </div>
      {form.locations.length < 5 && (
        <button type="button" onClick={addLocation}
          className="mt-4 rounded border border-gray-600 px-3 py-2 text-sm">
          Add another place
        </button>
      )}

      <h2 className={heading}>Consent</h2>
      <div className="mt-3 space-y-2 text-sm text-gray-400">
        {CONSENT_TEXT.map((t) => (
          <p key={t}>{t}</p>
        ))}
      </div>
      <label className="mt-4 flex items-start gap-2 text-sm">
        <input type="checkbox" checked={consent}
          onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
        <span>I have read and agree to the statement above.</span>
      </label>

      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={onSave} disabled={busy !== null}
          className="rounded border border-gray-600 px-4 py-2 text-sm disabled:opacity-50">
          {busy === "save" ? "Saving..." : "Save draft"}
        </button>
        <button type="button" onClick={onSubmit} disabled={busy !== null}
          className="rounded bg-white px-4 py-2 text-sm font-medium text-black disabled:opacity-50">
          {busy === "submit" ? "Submitting..." : "Submit for review"}
        </button>
      </div>
      {msg && (
        <p className={`mt-4 text-sm ${msg.kind === "error" ? "text-red-500" : "text-green-500"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
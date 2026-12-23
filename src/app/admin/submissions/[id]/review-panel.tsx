"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { parseVerification, type Verification } from "@/lib/verification";

const ERR: Record<string, string> = {
  verification_incomplete: "Tick both checks and save the checklist first.",
  not_reviewable: "This submission is no longer waiting for review.",
  not_allowed: "You are not allowed to do this.",
  unknown_specialty: "The specialty is not on the list.",
  missing_identity: "The name or registration number is missing.",
  invalid_days: "The working days are invalid.",
  invalid_fee: "A fee is missing or invalid.",
  invalid_hours: "A start time is not before its end time.",
  invalid_year: "The practising-since year is invalid.",
  missing_facility: "A new facility is missing its name or area.",
  unknown_hospital: "A chosen facility no longer exists.",
  doctor_owner_mismatch: "The live profile belongs to a different account.",
  reason_required: "Write a reason for the doctor.",
};

const field = "w-full rounded border border-gray-700 bg-black p-2 text-sm";

export default function ReviewPanel({
  id,
  status,
  initial,
}: {
  id: string;
  status: string;
  initial: unknown;
}) {
  const router = useRouter();
  const [v, setV] = useState<Verification>(parseVerification(initial));
  const [evUrl, setEvUrl] = useState("");
  const [evNote, setEvNote] = useState("");
  const [rejectNote, setRejectNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "ok"; text: string } | null>(null);
  const reviewable = status === "submitted";

  function addEvidence() {
    const url = evUrl.trim();
    if (!/^https?:\/\//i.test(url)) {
      setMsg({ kind: "error", text: "The link must start with http:// or https://" });
      return;
    }
    setV({
      ...v,
      evidence: [...v.evidence, { url, note: evNote.trim().slice(0, 300), source: "manual" }],
    });
    setEvUrl("");
    setEvNote("");
    setMsg(null);
  }

  function removeEvidence(i: number) {
    setV({ ...v, evidence: v.evidence.filter((_, idx) => idx !== i) });
  }

  async function save(): Promise<boolean> {
    const { data, error } = await createClient()
      .from("doctor_submissions")
      .update({
        verification: { ...v, saved_at: new Date().toISOString() },
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("id");
    if (error || !data || data.length === 0) {
      setMsg({ kind: "error", text: "Could not save the checklist." });
      return false;
    }
    return true;
  }

  async function onSave() {
    setBusy(true);
    setMsg(null);
    const ok = await save();
    setBusy(false);
    if (ok) setMsg({ kind: "ok", text: "Checklist saved." });
  }

  async function onApprove() {
    setMsg(null);
    if (!v.register_valid || !v.facility_confirmed) {
      setMsg({ kind: "error", text: "Tick both checks before approving." });
      return;
    }
    setBusy(true);
    if (!(await save())) {
      setBusy(false);
      return;
    }
    const { error } = await createClient().rpc("approve_submission", { p_id: id });
    setBusy(false);
    if (error) {
      setMsg({
        kind: "error",
        text:
          error.code === "23505"
            ? "A profile with this registration number already exists, or this account already has one."
            : ERR[error.message] ?? `Could not approve: ${error.message}`,
      });
      return;
    }
    router.push("/admin");
    router.refresh();
  }

  async function onReject() {
    setMsg(null);
    if (!rejectNote.trim()) {
      setMsg({ kind: "error", text: "Write the reason the doctor will see." });
      return;
    }
    setBusy(true);
    await save();
    const { error } = await createClient().rpc("reject_submission", {
      p_id: id,
      p_note: rejectNote,
    });
    setBusy(false);
    if (error) {
      setMsg({ kind: "error", text: ERR[error.message] ?? `Could not reject: ${error.message}` });
      return;
    }
    router.push("/admin");
    router.refresh();
  }

  return (
    <div className="mt-4 space-y-6">
      <div className="space-y-2">
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={v.register_valid} disabled={!reviewable}
            onChange={(e) => setV({ ...v, register_valid: e.target.checked })} className="mt-0.5" />
          <span>Registration found on the official register, valid, and name and qualifications match</span>
        </label>
        <input className={field} placeholder="Notes on the register check" value={v.register_note}
          disabled={!reviewable} onChange={(e) => setV({ ...v, register_note: e.target.value })} />
      </div>

      <div className="space-y-2">
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={v.facility_confirmed} disabled={!reviewable}
            onChange={(e) => setV({ ...v, facility_confirmed: e.target.checked })} className="mt-0.5" />
          <span>Facility confirmed by phone (on its published number) that this doctor works there</span>
        </label>
        <input className={field} placeholder="Who you spoke to, and when" value={v.facility_note}
          disabled={!reviewable} onChange={(e) => setV({ ...v, facility_note: e.target.value })} />
      </div>

      <div>
        <p className="text-sm font-semibold">Evidence links</p>
        <p className="mt-1 text-xs text-gray-500">
          Pages where you found the same doctor. An AI search helper that suggests candidates comes
          later. Links found elsewhere are leads, not proof.
        </p>
        <ul className="mt-2 space-y-1 text-sm">
          {v.evidence.map((e, i) => (
            <li key={i} className="flex items-start justify-between gap-3">
              <span className="break-all">
                <a href={e.url} target="_blank" rel="noreferrer" className="underline">{e.url}</a>
                {e.note && <span className="text-gray-400"> · {e.note}</span>}
                <span className="text-gray-500"> ({e.source})</span>
              </span>
              {reviewable && (
                <button type="button" onClick={() => removeEvidence(i)}
                  className="shrink-0 text-xs text-red-500 underline">remove</button>
              )}
            </li>
          ))}
        </ul>
        {reviewable && (
          <div className="mt-3 space-y-2">
            <input className={field} placeholder="https://..." value={evUrl}
              onChange={(e) => setEvUrl(e.target.value)} />
            <input className={field} placeholder="What this page shows" value={evNote}
              onChange={(e) => setEvNote(e.target.value)} />
            <button type="button" onClick={addEvidence}
              className="rounded border border-gray-600 px-3 py-1 text-sm">Add link</button>
          </div>
        )}
      </div>

      {reviewable ? (
        <>
          <button type="button" onClick={onSave} disabled={busy}
            className="rounded border border-gray-600 px-4 py-2 text-sm disabled:opacity-50">
            Save checklist
          </button>

          <div className="border-t border-gray-800 pt-6">
            <button type="button" onClick={onApprove} disabled={busy}
              className="rounded bg-white px-4 py-2 text-sm font-medium text-black disabled:opacity-50">
              {busy ? "Working..." : "Approve and publish"}
            </button>
          </div>

          <div className="border-t border-gray-800 pt-6">
            <p className="text-sm font-semibold">Or request changes</p>
            <textarea className={`${field} mt-2`} rows={3} value={rejectNote}
              placeholder="Reason the doctor will see"
              onChange={(e) => setRejectNote(e.target.value)} />
            <button type="button" onClick={onReject} disabled={busy}
              className="mt-2 rounded border border-red-700 px-4 py-2 text-sm text-red-500 disabled:opacity-50">
              Reject with this reason
            </button>
          </div>
        </>
      ) : (
        <p className="text-sm text-gray-400">This submission has already been decided ({status}).</p>
      )}

      {msg && (
        <p className={`text-sm ${msg.kind === "error" ? "text-red-500" : "text-green-500"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
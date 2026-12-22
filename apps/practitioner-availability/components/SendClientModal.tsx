import {serviceSessionEligible} from '../utils/practitionerServiceScope';
import {availabilityHorizon} from '../utils/availabilityHorizon';
import React, { useState, useMemo, useEffect } from "react";
import { Send, X, ArrowLeft, Eye, Clipboard, ClipboardCheck } from "lucide-react";
import { Practitioner } from "../types";
import { hasAfterHoursAvailability } from "../utils/afterHours";
import { loadEmailTemplateConfig } from "../emailTemplateConfig";
import { buildEmailHtml } from "../utils/emailBuilder";
import {useNoticeClock} from '../utils/useNoticeClock';
import {suppressKristaIntake, canUseKristaApprovedOffer, KRISTA_APPROVED_OFFER} from '../utils/practitionerIntakePause';

interface Props {
  selected: Practitioner[];
  locationFilter: string;
  onClose: () => void;
  onSent: () => void;
  includeMonthly?: boolean;
  sessionType?: string;
  clientAge60Plus?: boolean;
  approvedKristaOffer?: boolean;
}

// ── Component ────────────────────────────────────────────────────────────────

const SendClientModal: React.FC<Props> = ({ selected, locationFilter, onClose, onSent, includeMonthly = false, sessionType = "Individual", clientAge60Plus = false, approvedKristaOffer = false }) => {
  // Load config from localStorage (reflects any edits made in Email Template tab)
  const config = useMemo(() => loadEmailTemplateConfig(), []);
  const noticeNow = useNoticeClock();

  const [step, setStep] = useState<"form" | "preview">("form");
  const [copied, setCopied] = useState(false);
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [ccEmails, setCcEmails] = useState("anna@psychologycare.com.au");
  const [senderName, setSenderName] = useState(config.senders[0] || "Anna Donaldson");
  const [openingParagraph, setOpeningParagraph] = useState(config.intro_text);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [diaryVerified, setDiaryVerified] = useState(false);
  const usesApprovedOffer=approvedKristaOffer && selected.length===1 && canUseKristaApprovedOffer(selected[0].name,sessionType);
  const needsDiaryReview=usesApprovedOffer || selected.map(suppressKristaIntake).some(p=>p.requires_diary_verification);
  const reviewReady=!needsDiaryReview || diaryVerified;
  const selectionKey=selected.map(p=>p.name).join('|');
  useEffect(()=>{setDiaryVerified(false);setStep('form');},[selectionKey,locationFilter,sessionType,approvedKristaOffer]);
  useEffect(()=>{if(usesApprovedOffer){setDiaryVerified(false);setStep('form');}},[clientName,clientEmail]);

  const practitionerData = useMemo(
    () =>
      selected.filter(p=>serviceSessionEligible(p,sessionType)).map(suppressKristaIntake).map((p) => {
        // For supervision sessions, use supervision_availability instead of regular locations
        let locs;
        if (sessionType === "Supervision") {
          const supAvail: any[] = (p as any).supervision_availability || [];
          // Convert days/times format into the availability string format the email builder expects
          locs = supAvail.map((entry: any) => {
            const lines: string[] = [];
            for (const d of entry.days || []) {
              for (const t of d.times || []) {
                lines.push(`${d.day}s at ${t}`);
              }
            }
            return { location: entry.location || "Telehealth", availability: lines.join("\n") };
          });
        } else {
          locs = locationFilter
            ? p.locations.filter((l) =>
                l.location.toLowerCase().includes(locationFilter.toLowerCase())
              )
            : p.locations;
        }
        return {
          id: p.id,
          name: p.name,
          title: p.title,
          therapist_type: p.therapist_type,
          fees: p.fees,
          medicare_rebate: p.medicare_rebate,
          availabilityLocations: locs,
          availability_unverified: (p as any).availability_unverified,
          link_to_bio: p.link_to_bio,
          after_hours: hasAfterHoursAvailability(
            locs.map((l: any) => ({ availability: l.availability }))
          ),
          accepts_couples: p.accepts_couples,
          client_note: p.client_note,
          upcoming_leave_client_notice: p.upcoming_leave_client_notice,
          upcoming_leave_show_from: p.upcoming_leave_show_from,
          upcoming_leave_hide_after: p.upcoming_leave_hide_after,
          short_bio: p.short_bio,
          working_hours: (p as any).working_hours,
          location_notes: (p as any).location_notes,
          photo_url: (p as any).photo_url,
        };
      }),
    [selected, locationFilter, sessionType]
  );

  const previewHtml = useMemo(
    () => buildEmailHtml(clientName || "Client", note, senderName, practitionerData, { ...config, intro_text: openingParagraph }, includeMonthly, { age60Plus: clientAge60Plus, approvedKristaOffer: usesApprovedOffer && diaryVerified }),
    [clientName, note, senderName, practitionerData, config, openingParagraph, includeMonthly, clientAge60Plus, noticeNow, usesApprovedOffer, diaryVerified]
  );

  const handleCopyEmail = async () => {
    const previewHtml = buildEmailHtml(clientName || 'Client', note, senderName, practitionerData, {...config, intro_text: openingParagraph}, includeMonthly, {age60Plus: clientAge60Plus, approvedKristaOffer: usesApprovedOffer && diaryVerified});
    if(!reviewReady){setError('Review and confirm Krista’s live diary before copying or offering appointments.');return;}
    try {
      // Copy as rich HTML so it pastes correctly into email clients
      const blob = new Blob([previewHtml], { type: "text/html" });
      const item = new ClipboardItem({ "text/html": blob });
      await navigator.clipboard.write([item]);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      // Fallback: use a contenteditable div so execCommand copies rendered HTML
      try {
        const div = document.createElement("div");
        div.contentEditable = "true";
        div.innerHTML = previewHtml;
        div.style.cssText = "position:fixed;top:-9999px;left:-9999px;opacity:0;";
        document.body.appendChild(div);
        const range = document.createRange();
        range.selectNodeContents(div);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(range);
        document.execCommand("copy");
        document.body.removeChild(div);
        setCopied(true);
        setTimeout(() => setCopied(false), 3000);
      } catch (e) {
        console.error("Copy failed", e);
      }
    }
  };

  const handlePreview = () => {
    if(!reviewReady){setError('Review and confirm Krista’s live diary before previewing or offering appointments.');return;}
    if (!clientName.trim()) { setError("Please enter the client's name."); return; }
    setError("");
    setStep("preview");
  };

  const handleSend = async () => {
    if (!practitionerData.length) { setError("No eligible practitioners for this session type. Please update your selection."); return; }
    if(!reviewReady){setError('Review and confirm Krista’s live diary before sending appointment options.');setStep('form');return;}
    setSending(true);
    try {
      const ccList = ccEmails
        .split(",")
        .map((e) => e.trim())
        .filter((e) => e.includes("@"));

      const payload = {
        action: "SEND_PRACTITIONER_EMAIL",
        clientName: clientName.trim(),
        clientEmail: clientEmail.trim(),
        cc: ccList,
        senderName,
        // Rebuild at send time; never send a stale memoized notice after expiry.
        emailHtml: buildEmailHtml(clientName || 'Client', note, senderName, practitionerData, {...config, intro_text: openingParagraph}, includeMonthly, {age60Plus: clientAge60Plus, approvedKristaOffer: usesApprovedOffer && diaryVerified}),
      };

      // Send via serverless function (keeps webhook URL server-side)
      const response = await fetch("/.netlify/functions/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        if (errData.error?.includes("Webhook URL not configured")) {
          throw new Error("Email service not configured. Please contact Anna.");
        }
        throw new Error(`Send failed (${response.status})`);
      }

      onSent();
    } catch (e) {
      console.error("Failed to send:", e);
      setError("Something went wrong. Please try again.");
      setStep("form");
    } finally {
      setSending(false);
    }
  };

  const ccDisplay = ccEmails.split(",").map((e) => e.trim()).filter(Boolean).join(", ");

  return (
    <div className="modal modal-open">
      <div
        className={`modal-box ${step === "preview" ? "max-w-3xl" : "max-w-lg"}`}
        data-testid="send-client-dialog"
        style={{ height: "90vh", maxHeight: "90dvh", overflow: "hidden", display: "flex", flexDirection: "column", minHeight: 0 }}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4 flex-shrink-0">
          <div className="flex items-center gap-2">
            {step === "preview" && (
              <button onClick={() => setStep("form")} className="btn btn-ghost btn-sm btn-circle">
                <ArrowLeft size={16} />
              </button>
            )}
            <h3 className="font-bold text-lg">
              {step === "form" ? "Send to Client" : "Preview Email"}
            </h3>
          </div>
          <button onClick={onClose} className="btn btn-ghost btn-sm btn-circle">
            <X size={16} />
          </button>
        </div>

        <div data-testid="send-client-body" style={{ flex: "1 1 0%", minHeight: 0, overflowY: "auto", overflowX: "hidden", overscrollBehavior: "contain" }}>
        {usesApprovedOffer && <div data-testid="approved-offer-summary" className="alert alert-warning mb-3 text-sm" style={{ display: "flex", flexDirection: "column", alignItems: "stretch", gap: "0.375rem", lineHeight: 1.4 }}>
          <strong>Krista — individual clinician-approved offer only</strong>
          {step === "form" ? <>
          <p>{KRISTA_APPROVED_OFFER}</p>
          <p>General intake remains paused. No automatic diary, room or booking verification has occurred.</p>
          <label className="flex gap-2" style={{ alignItems: "flex-start", minWidth: 0 }}><input type="checkbox" style={{ flexShrink: 0, marginTop: "0.125rem" }} className="checkbox checkbox-sm" checked={diaryVerified} onChange={e=>{setDiaryVerified(e.target.checked);setStep('form');}} />I confirm Krista has approved this individual client offer and I have checked the chosen duration, cadence, location and relevant diary/room availability before offering it.</label>
          </> : <p>Clinician approval confirmed. General intake remains paused. <button type="button" className="link font-semibold" onClick={()=>setStep('form')}>Review offer &amp; approval</button></p>}
        </div>}
        {needsDiaryReview && !usesApprovedOffer && <div className="border rounded p-3 mb-3 text-sm" style={{borderColor:'#8D5273'}}>
          <strong>Staff-only diary revalidation required — Krista</strong>
          <p>These are confirmed recurring options, not automatically checked live availability. Verify each relevant fortnightly occurrence over the next {availabilityHorizon().weeks} weeks against Pending/Confirmed/Completed appointments and diary/PAP/room blocks, including 90 minutes plus a 15-minute break (8:30–10:15am / 12–1:45pm). Resolve any booked/blocked occurrence before offering. No automated overlap checking has occurred.</p>
          <label className="flex gap-2 mt-2"><input type="checkbox" checked={diaryVerified} onChange={e=>{setDiaryVerified(e.target.checked);if(!e.target.checked)setStep('form');}} />I have checked Krista’s Zanda diary and room availability for these recurring appointments and confirmed the options in this email for this client. No unconfirmed times will be offered.</label>
        </div>}

        {step === "form" ? (
          <>
            {/* Selected practitioners summary */}
            <div className="mb-4 p-3 bg-base-200 rounded-lg flex-shrink-0">
              <div className="text-xs font-bold text-base-content/50 uppercase tracking-wide mb-2">
                Sending {selected.length} Practitioner{selected.length !== 1 ? "s" : ""}
              </div>
              {selected.map((p, i) => (
                <div key={i} className="text-sm font-medium text-base-content/80">
                  • {p.name} — {p.title}
                </div>
              ))}
            </div>

            <div className="space-y-3">
              {/* Sender */}
              <div>
                <label className="label label-text font-semibold pb-1">Sending As</label>
                <select
                  className="select select-bordered w-full"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                >
                  {config.senders.map((name) => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                </select>
              </div>

              {/* Client Name */}
              <div>
                <label className="label label-text font-semibold pb-1">
                  Client Name <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sarah Johnson"
                  className="input input-bordered w-full"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                />
              </div>

              {/* Client Email */}
              <div>
                <label className="label label-text font-semibold pb-1">
                  Client Email{" "}
                  <span className="text-base-content/40 font-normal">(optional)</span>
                </label>
                <input
                  type="email"
                  placeholder="e.g. sarah@email.com"
                  className="input input-bordered w-full"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                />
              </div>

              {/* CC */}
              <div>
                <label className="label label-text font-semibold pb-1">
                  CC{" "}
                  <span className="text-base-content/40 font-normal">
                    (comma-separated)
                  </span>
                </label>
                <input
                  type="text"
                  placeholder="anna@psychologycare.com.au"
                  className="input input-bordered w-full"
                  value={ccEmails}
                  onChange={(e) => setCcEmails(e.target.value)}
                />
              </div>

              {/* Opening Paragraph */}
              <div>
                <div className="flex items-center justify-between pb-1">
                  <label className="label label-text font-semibold">Opening Paragraph</label>
                  {openingParagraph !== config.intro_text && (
                    <button
                      type="button"
                      className="text-xs text-primary underline"
                      onClick={() => setOpeningParagraph(config.intro_text)}
                    >
                      Reset to default
                    </button>
                  )}
                </div>
                <textarea
                  className="textarea textarea-bordered w-full text-sm"
                  rows={4}
                  value={openingParagraph}
                  onChange={(e) => setOpeningParagraph(e.target.value)}
                />
              </div>

              {/* Personal Note */}
              <div>
                <label className="label label-text font-semibold pb-1">
                  Personal Note{" "}
                  <span className="text-base-content/40 font-normal">(optional)</span>
                </label>
                <textarea
                  placeholder="Add a personal note for this client..."
                  className="textarea textarea-bordered w-full text-sm"
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>

            {error && (
              <div className="alert alert-error text-sm mt-3 py-2 flex-shrink-0">
                <span>{error}</span>
              </div>
            )}


          </>
        ) : (
          <>
            <div className="text-sm text-base-content/60 mb-3 flex-shrink-0 space-y-0.5">
              {clientEmail.trim() && <div>To: <strong>{clientEmail}</strong></div>}
              {ccDisplay && <div>CC: <strong>{ccDisplay}</strong></div>}
              <div>From: <strong>{senderName}</strong></div>
            </div>

            <div
              className="rounded-lg border border-base-300"
              style={{ height: "65vh", minHeight: "420px", maxHeight: "720px" }}
            >
              <iframe
                srcDoc={previewHtml}
                style={{ display: "block", width: "100%", height: "100%", border: "none" }}
                title="Email Preview"
              />
            </div>

            {error && (
              <div className="alert alert-error text-sm mt-3 py-2 flex-shrink-0">
                <span>{error}</span>
              </div>
            )}


          </>
        )}
        </div>
        <div data-testid="send-client-footer" style={{ flexShrink: 0 }}>
          {step === "form" ? (
            <div className="modal-action mt-4 flex-shrink-0" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
              <button onClick={onClose} className="btn btn-ghost">Cancel</button>
              <button onClick={handlePreview} className="btn btn-primary">
                <Eye size={16} /> Preview Email →
              </button>
            </div>
          ) : (
            <div className="modal-action mt-4 flex-shrink-0" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
              <button onClick={() => setStep("form")} className="btn btn-ghost" disabled={sending}>
                <ArrowLeft size={16} /> Back
              </button>
              <button
                onClick={handleCopyEmail}
                className="btn btn-outline"
                style={{ borderColor: "#8D5273", color: copied ? "#47B2AE" : "#8D5273" }}
                title="Copy email to paste into your PMS"
              >
                {copied ? <><ClipboardCheck size={16} /> Copied!</> : <><Clipboard size={16} /> Copy Email</>}
              </button>
              <button onClick={handleSend} className="btn btn-success" disabled={sending}>
                {sending ? (
                  <><span className="loading loading-spinner loading-sm" /> Sending...</>
                ) : (
                  <><Send size={16} /> Confirm & Send</>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="modal-backdrop" onClick={onClose} />
    </div>
  );
};

export default SendClientModal;

"use client";

import { useEffect, useRef, useState } from "react";
import { LuFileText, LuX } from "react-icons/lu";
import { Button } from "./ui/button";

const EULA_VERSION = "1.0";
const EULA_STORAGE_KEY = "codeshifter-eula-version";

export function EulaDialog() {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const acceptButtonRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [reviewing, setReviewing] = useState(false);

  useEffect(() => {
    const hasAccepted = window.localStorage.getItem(EULA_STORAGE_KEY) === EULA_VERSION;
    setAccepted(hasAccepted);
    if (!hasAccepted) setOpen(true);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      requestAnimationFrame(() => acceptButtonRef.current?.focus());
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function showEula() {
    setReviewing(true);
    setOpen(true);
  }

  function accept() {
    window.localStorage.setItem(EULA_STORAGE_KEY, EULA_VERSION);
    setAccepted(true);
    setReviewing(false);
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={showEula}
        className="text-xs text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        EULA
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="eula-title"
        aria-describedby="eula-description"
        onCancel={(event) => {
          event.preventDefault();
          if (accepted || reviewing) setOpen(false);
        }}
        onClose={() => setOpen(false)}
        className="fixed inset-0 m-auto w-[min(92vw,48rem)] max-w-none rounded-2xl border border-border/70 bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-background/85 backdrop:backdrop-blur-sm"
      >
        <div className="flex items-start justify-between gap-4 border-b border-border/60 px-5 py-4 sm:px-6">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-primary">
              <LuFileText size={18} />
            </span>
            <div>
              <h2 id="eula-title" className="text-lg font-semibold">CodeShifter End User License Agreement</h2>
              <p id="eula-description" className="mt-1 text-xs text-muted-foreground">
                Version {EULA_VERSION} · December 3, 2026
              </p>
            </div>
          </div>
          {accepted && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close EULA"
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LuX size={16} />
            </button>
          )}
        </div>

        <div className="max-h-[min(62vh,38rem)] space-y-5 overflow-y-auto px-5 py-5 text-sm leading-6 text-muted-foreground sm:px-6">
          <section className="space-y-2">
            <h3 className="font-semibold text-foreground">1. Acceptance and scope</h3>
            <p>
              This End User License Agreement applies when you use CodeShifter and its
              translation, explanation, optimization, snippet, and project-generation
              features. By selecting Accept or continuing to use these features, you
              agree to this agreement.
            </p>
          </section>
          <section className="space-y-2">
            <h3 className="font-semibold text-foreground">2. License to use CodeShifter</h3>
            <p>
              CodeShifter grants you a personal, limited, non-exclusive, non-transferable
              license to use the application for lawful purposes. Any source-code
              rights are governed separately by the repository&apos;s applicable license.
              Third-party services, libraries, models, and generated tools remain subject
              to their own licenses and terms.
            </p>
          </section>
          <section className="space-y-2">
            <h3 className="font-semibold text-foreground">3. Your code and generated content</h3>
            <p>
              You retain your rights in code you submit and are responsible for having the
              necessary permission to process it. AI-generated code and explanations may
              be inaccurate, insecure, incomplete, or similar to third-party material.
              Review, test, scan, and license-check all output before relying on or
              distributing it.
            </p>
          </section>
          <section className="space-y-2">
            <h3 className="font-semibold text-foreground">4. Groq and other data processing</h3>
            <p>
              Submitted code, prompts, model selections, and follow-up questions are sent
              to Groq to generate responses. Do not submit secrets, credentials, personal
              data, confidential material, or code you are not authorized to share.
              Browser speech and other optional browser features, if enabled in a future
              version, may be processed by your browser provider.
            </p>
          </section>
          <section className="space-y-2">
            <h3 className="font-semibold text-foreground">5. Acceptable use</h3>
            <p>
              Do not use CodeShifter to violate law, infringe intellectual-property or
              privacy rights, attack systems, distribute malicious software, evade safety
              controls, or create content that unlawfully harms others. Automated
              generation does not transfer responsibility for what you build or deploy.
            </p>
          </section>
          <section className="space-y-2">
            <h3 className="font-semibold text-foreground">6. No warranties or guarantees</h3>
            <p>
              CodeShifter is provided &quot;as is&quot; and &quot;as available&quot; without
              warranties of merchantability, fitness for a particular purpose,
              uninterrupted availability, correctness, security, or non-infringement.
              Model availability and output quality can change without notice.
            </p>
          </section>
          <section className="space-y-2">
            <h3 className="font-semibold text-foreground">7. Limitation of liability</h3>
            <p>
              To the maximum extent permitted by applicable law, CodeShifter and its
              maintainer are not liable for indirect, incidental, special, consequential,
              or punitive damages, data loss, security incidents, lost profits, or claims
              arising from generated output or your use of the application. Your use of
              generated code is at your own risk.
            </p>
          </section>
          <section className="space-y-2">
            <h3 className="font-semibold text-foreground">8. Termination and updates</h3>
            <p>
              This license ends if you violate these terms. A materially revised EULA may
              be presented with a new version and require acceptance again. Applicable law
              remains in force, and any term that cannot be enforced is limited to the
              minimum extent necessary without affecting the remaining terms.
            </p>
          </section>
        </div>

        <div className="flex flex-col-reverse gap-3 border-t border-border/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="max-w-md text-[11px] leading-4 text-muted-foreground">
            Acceptance is saved only in this browser. You can reopen this EULA from the footer.
          </p>
          <div className="flex items-center justify-end gap-2">
            {(accepted || reviewing) && (
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Close
              </Button>
            )}
            {!accepted && (
              <Button ref={acceptButtonRef} type="button" onClick={accept}>
                Accept &amp; continue
              </Button>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}

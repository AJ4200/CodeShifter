import { LuShieldCheck } from "react-icons/lu";
import { cn } from "@/lib/utils";

export function PrivacyNotice({ localDetection = false, className }: { localDetection?: boolean; className?: string }) {
  return (
    <p className={cn("flex items-start gap-2 text-[11px] leading-4 text-muted-foreground", className)}>
      <LuShieldCheck className="mt-0.5 shrink-0 text-primary" size={13} />
      <span>
        {localDetection
          ? "Language detection checks common code locally, with Groq fallback only when uncertain. "
          : ""}
        Generation sends your prompt and code to Groq. Do not include secrets, credentials,
        personal data, or confidential code.
      </span>
    </p>
  );
}

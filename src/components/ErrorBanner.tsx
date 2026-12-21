import { AlertCircle, RefreshCw } from "lucide-react";
import { Language } from "../types";
import { SpeakButton } from "./SpeakButton";

interface ErrorBannerProps {
  message: string;
  retryLabel: string;
  language?: Language;
  onRetry?: () => void;
  onDismiss?: () => void;
}

export function ErrorBanner({
  message,
  retryLabel,
  language = "en",
  onRetry,
  onDismiss,
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border-2 border-[#EBB89D] bg-[#F8D5C2] p-5 text-left text-[#2E3440] sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          className="mt-1 h-6 w-6 shrink-0 text-[#2E3440]"
          strokeWidth={2}
          aria-hidden="true"
        />
        <p className="lexi-body-text m-0 max-w-[60ch] text-[#2E3440]">{message}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
        <SpeakButton text={message} lang={language} compact />
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#FAF3E3] px-5 py-2.5 text-[17px] font-medium text-[#2E3440] transition-colors hover:bg-[#BFDCC8]"
          >
            <RefreshCw className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>{retryLabel}</span>
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex min-h-[48px] items-center rounded-2xl px-4 py-2.5 text-[16px] font-medium text-[#2E3440] underline underline-offset-4 hover:bg-[#FAE7DC]"
          >
            OK
          </button>
        )}
      </div>
    </div>
  );
}

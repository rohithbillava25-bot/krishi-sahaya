import { AlertOctagon, PhoneCall } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { AdvisoryCard, ContactItem } from "@/lib/types";

interface EmergencyAlertProps {
  reply: string;
  cards: AdvisoryCard[];
  contacts: ContactItem[];
}

export function EmergencyAlert({ reply, cards, contacts }: EmergencyAlertProps) {
  const firstAidSteps = cards[0]?.steps ?? [];

  return (
    <Alert
      role="alert"
      aria-live="assertive"
      className="border-2 border-[#B91C1C] bg-[#FEF2F2] p-4 text-[#7F1D1D] sm:p-5"
    >
      <div className="flex items-start gap-3">
        <AlertOctagon className="mt-0.5 h-6 w-6 shrink-0 text-[#B91C1C]" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <AlertTitle className="text-base font-bold tracking-tight text-[#B91C1C] uppercase">
              Emergency — Act Immediately
            </AlertTitle>
            <AlertDescription className="mt-1 text-[15px] leading-relaxed font-medium text-[#7F1D1D]">
              {reply}
            </AlertDescription>
          </div>

          {/* Large tap-to-call tel: action buttons */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {contacts.map((contact) => (
              <a
                key={contact.id}
                href={contact.tel_uri}
                className="flex min-h-[52px] items-center justify-between gap-3 rounded-md bg-[#B91C1C] px-4 py-2.5 text-white transition-colors hover:bg-[#991B1B]"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <PhoneCall className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="truncate text-sm font-semibold">{contact.name}</span>
                </span>
                <span className="shrink-0 font-mono text-base font-bold tracking-wide">
                  {contact.number}
                </span>
              </a>
            ))}
          </div>

          {firstAidSteps.length > 0 && (
            <div className="rounded-md border border-[#B91C1C]/30 bg-white p-3.5 text-[#181A17]">
              <p className="mb-2 text-xs font-bold tracking-wide text-[#B91C1C] uppercase">
                While waiting for medical help
              </p>
              <ol className="space-y-1.5 text-[14px] leading-relaxed">
                {firstAidSteps.map((step, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="font-mono font-bold text-[#B91C1C]">{i + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <p className="text-xs font-medium text-[#7F1D1D]/90">
            Safety override active: AI advisory generation was bypassed for immediate emergency escalation.
          </p>
        </div>
      </div>
    </Alert>
  );
}

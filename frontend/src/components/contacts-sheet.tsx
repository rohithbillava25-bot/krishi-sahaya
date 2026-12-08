"use client";

import { PhoneCall } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { ContactItem } from "@/lib/types";

interface ContactsListProps {
  contacts: ContactItem[];
}

export function ContactsList({ contacts }: ContactsListProps) {
  return (
    <div className="space-y-2.5">
      {contacts.map((c) => {
        const isEmergency = c.category === "emergency";
        return (
          <div
            key={c.id}
            className={
              isEmergency
                ? "rounded-lg border border-[#B91C1C]/35 bg-[#FEF2F2]/60 p-3"
                : "rounded-lg border border-[#D8D4C8] bg-white p-3"
            }
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="text-sm font-semibold text-[#181A17]">{c.name}</h3>
                  <Badge
                    variant="outline"
                    className={
                      isEmergency
                        ? "border-[#B91C1C]/40 bg-white text-[11px] font-semibold text-[#B91C1C]"
                        : "border-[#1B5E3A]/30 bg-[#E7F3EC] text-[11px] font-semibold text-[#14482C]"
                    }
                  >
                    {isEmergency ? "Emergency" : "Agri Help"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#4B5349]">{c.description}</p>
                <p className="mt-1 font-mono text-[11px] text-[#4B5349]">{c.availability}</p>
              </div>
            </div>

            <a
              href={c.tel_uri}
              className={
                isEmergency
                  ? "mt-2.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#B91C1C] px-3 py-2 font-mono text-sm font-bold text-white transition-colors hover:bg-[#991B1B]"
                  : "mt-2.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#1B5E3A] px-3 py-2 font-mono text-sm font-bold text-white transition-colors hover:bg-[#14482C]"
              }
            >
              <PhoneCall className="h-4 w-4" aria-hidden="true" />
              Call {c.number}
            </a>
          </div>
        );
      })}
    </div>
  );
}

interface ContactsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contacts: ContactItem[];
}

export function ContactsSheet({ open, onOpenChange, contacts }: ContactsSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[92vw] max-w-md overflow-y-auto bg-[#FAF9F5]">
        <SheetHeader className="pb-4">
          <SheetTitle className="font-serif text-lg font-semibold text-[#181A17]">
            Verified Farmer &amp; Emergency Helplines
          </SheetTitle>
          <SheetDescription className="text-xs text-[#4B5349]">
            Tap any number to open your phone dialer directly. Works even if the chat server is offline.
          </SheetDescription>
        </SheetHeader>
        <ContactsList contacts={contacts} />
      </SheetContent>
    </Sheet>
  );
}

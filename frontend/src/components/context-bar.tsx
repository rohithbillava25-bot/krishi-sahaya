"use client";

import * as React from "react";
import { Check, ChevronsUpDown, MapPin, Sprout, Tag } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { DistrictItem, OptionItem } from "@/lib/types";
import type { Messages } from "@/i18n";

interface ContextBarProps {
  districts: DistrictItem[];
  crops: OptionItem[];
  contextTypes: OptionItem[];
  location: string;
  crop: string;
  contextType: string;
  season: string;
  labels: Messages;
  onLocationChange: (value: string) => void;
  onCropChange: (value: string) => void;
  onContextTypeChange: (value: string) => void;
}

export function ContextBar({
  districts,
  crops,
  contextTypes,
  location,
  crop,
  contextType,
  season,
  labels,
  onLocationChange,
  onCropChange,
  onContextTypeChange,
}: ContextBarProps) {
  const [locOpen, setLocOpen] = React.useState(false);
  const [locSearch, setLocSearch] = React.useState("");
  const [cropOpen, setCropOpen] = React.useState(false);

  const selectedCropLabel =
    crops.find((c) => c.id === crop)?.label ?? "General / All Crops";
  const selectedContextLabel =
    contextTypes.find((t) => t.id === contextType)?.label ?? "Crop Advisory";

  const trimmedCustomLoc = locSearch.trim();
  const hasExactDistrictMatch = districts.some(
    (d) => d.name.toLowerCase() === trimmedCustomLoc.toLowerCase()
  );

  return (
    <section
      aria-label="Farm context selector"
      className="border-b border-[#D8D4C8] bg-[#F1EFE8]/90 backdrop-blur-sm"
    >
      <div className="mx-auto max-w-6xl px-3 py-2.5 sm:px-6">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-center lg:gap-3">
          {/* District / Location Combobox (31 Karnataka districts + free text) */}
          <Popover open={locOpen} onOpenChange={setLocOpen}>
            <PopoverTrigger
              role="combobox"
              aria-expanded={locOpen}
              aria-label={`${labels.districtLabel}: ${location}`}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "h-11 w-full justify-between border-[#D8D4C8] bg-white text-[#181A17] hover:bg-[#FAF9F5] lg:w-56"
              )}
            >
              <span className="flex items-center gap-2 truncate">
                <MapPin className="h-4 w-4 shrink-0 text-[#1B5E3A]" aria-hidden="true" />
                <span className="text-xs font-medium text-[#4B5349]">{labels.districtLabel}:</span>
                <span className="truncate font-semibold">{location}</span>
              </span>
              <ChevronsUpDown className="ml-1 h-4 w-4 shrink-0 text-[#4B5349]" aria-hidden="true" />
            </PopoverTrigger>
            <PopoverContent className="w-[290px] p-0" align="start">
              <Command>
                <CommandInput
                  placeholder="Search Karnataka district or type town..."
                  value={locSearch}
                  onValueChange={setLocSearch}
                />
                <CommandList>
                  <CommandEmpty>
                    {trimmedCustomLoc ? (
                      <button
                        type="button"
                        className="w-full px-3 py-2.5 text-left text-sm font-medium text-[#1B5E3A] hover:bg-[#E7F3EC]"
                        onClick={() => {
                          onLocationChange(trimmedCustomLoc);
                          setLocSearch("");
                          setLocOpen(false);
                        }}
                      >
                        Use custom place: &ldquo;{trimmedCustomLoc}&rdquo;
                      </button>
                    ) : (
                      "Type a Karnataka district or town name."
                    )}
                  </CommandEmpty>
                  {trimmedCustomLoc && !hasExactDistrictMatch && (
                    <CommandGroup heading="Custom location">
                      <CommandItem
                        value={`custom-${trimmedCustomLoc}`}
                        onSelect={() => {
                          onLocationChange(trimmedCustomLoc);
                          setLocSearch("");
                          setLocOpen(false);
                        }}
                      >
                        <MapPin className="mr-2 h-4 w-4 text-[#1B5E3A]" />
                        <span>Use &ldquo;{trimmedCustomLoc}&rdquo;</span>
                      </CommandItem>
                    </CommandGroup>
                  )}
                  <CommandGroup heading="Karnataka Districts">
                    {districts.map((d) => (
                      <CommandItem
                        key={d.id}
                        value={`${d.name} ${d.division}`}
                        onSelect={() => {
                          onLocationChange(d.name);
                          setLocSearch("");
                          setLocOpen(false);
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4 text-[#1B5E3A]",
                            location.toLowerCase() === d.name.toLowerCase()
                              ? "opacity-100"
                              : "opacity-0"
                          )}
                        />
                        <span className="flex-1">{d.name}</span>
                        <span className="text-xs text-[#4B5349]">{d.division}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>

          {/* Searchable Crop Combobox */}
          <Popover open={cropOpen} onOpenChange={setCropOpen}>
            <PopoverTrigger
              role="combobox"
              aria-expanded={cropOpen}
              aria-label={`${labels.cropLabel}: ${selectedCropLabel}`}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "h-11 w-full justify-between border-[#D8D4C8] bg-white text-[#181A17] hover:bg-[#FAF9F5] lg:w-60"
              )}
            >
              <span className="flex items-center gap-2 truncate">
                <Sprout className="h-4 w-4 shrink-0 text-[#1B5E3A]" aria-hidden="true" />
                <span className="text-xs font-medium text-[#4B5349]">{labels.cropLabel}:</span>
                <span className="truncate font-semibold">{selectedCropLabel}</span>
              </span>
              <ChevronsUpDown className="ml-1 h-4 w-4 shrink-0 text-[#4B5349]" aria-hidden="true" />
            </PopoverTrigger>
            <PopoverContent className="w-[280px] p-0" align="start">
              <Command>
                <CommandInput placeholder="Search crop (e.g. Ragi, Chickpea)..." />
                <CommandList>
                  <CommandEmpty>No matching crop found.</CommandEmpty>
                  <CommandGroup heading="Select Crop">
                    {crops.map((c) => (
                      <CommandItem
                        key={c.id}
                        value={`${c.label} ${c.id}`}
                        onSelect={() => {
                          onCropChange(c.id);
                          setCropOpen(false);
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4 text-[#1B5E3A]",
                            crop === c.id ? "opacity-100" : "opacity-0"
                          )}
                        />
                        <span>{c.label}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>

          {/* Topic / Context Type Selector */}
          <Select
            value={contextType}
            onValueChange={(val) => {
              if (val) onContextTypeChange(val);
            }}
          >
            <SelectTrigger
              aria-label={`${labels.topicLabel}: ${selectedContextLabel}`}
              className="h-11 w-full border-[#D8D4C8] bg-white text-[#181A17] lg:w-56"
            >
              <span className="flex items-center gap-2 truncate">
                <Tag className="h-4 w-4 shrink-0 text-[#1B5E3A]" aria-hidden="true" />
                <span className="text-xs font-medium text-[#4B5349]">{labels.topicLabel}:</span>
                <SelectValue />
              </span>
            </SelectTrigger>
            <SelectContent>
              {contextTypes.map((ct) => (
                <SelectItem key={ct.id} value={ct.id}>
                  {ct.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Active Context Chips */}
          <div className="hidden flex-wrap items-center gap-1.5 xl:ml-auto xl:flex">
            <Badge
              variant="secondary"
              className="border border-[#D8D4C8] bg-white px-2.5 py-1 text-xs font-medium text-[#181A17]"
            >
              {season || labels.seasonTag}
            </Badge>
            <Badge className="bg-[#E7F3EC] px-2.5 py-1 text-xs font-semibold text-[#14482C] hover:bg-[#E7F3EC]">
              {location} · {selectedCropLabel.split(" (")[0]}
            </Badge>
          </div>
        </div>
      </div>
    </section>
  );
}

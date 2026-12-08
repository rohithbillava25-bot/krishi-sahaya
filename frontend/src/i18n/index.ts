import en from "./en.json";
import kn from "./kn.json";
import hi from "./hi.json";

export type LocaleCode = "en" | "kn" | "hi";
export type Messages = typeof en;

export const LOCALES: Record<LocaleCode, { label: string; messages: Messages }> = {
  en: { label: "EN", messages: en },
  kn: { label: "ಕನ್ನಡ", messages: kn },
  hi: { label: "हिंदी", messages: hi },
};

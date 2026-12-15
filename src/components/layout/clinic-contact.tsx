"use client";

import { createContext, useContext, type ReactNode } from "react";
import { siteConfig } from "@/config/site";
import { whatsappUrl } from "@/lib/utils/whatsapp";
import type { ClinicContact } from "@/types/clinic";

const Context = createContext<ClinicContact>({
  whatsapp: [siteConfig.phone.e164],
  announcement: null,
});

/** Gives the site's client components the owner's contact settings. */
export function ClinicContactProvider({
  value,
  children,
}: {
  value: ClinicContact;
  children: ReactNode;
}) {
  return <Context value={value}>{children}</Context>;
}

export function useClinicContact() {
  return useContext(Context);
}

/** Builds a WhatsApp link to the clinic's first number. */
export function useWhatsappUrl() {
  const { whatsapp } = useClinicContact();
  return (message: string) => whatsappUrl(whatsapp[0], message);
}

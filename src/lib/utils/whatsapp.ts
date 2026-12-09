import { siteConfig } from "@/config/site";

/** A WhatsApp chat with the clinic, with the message already written. */
export function whatsappUrl(message: string) {
  const number = siteConfig.phone.e164.replace(/\D/g, "");
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

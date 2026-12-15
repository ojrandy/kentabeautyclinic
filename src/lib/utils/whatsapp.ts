/** A WhatsApp chat with an E.164 number, with the message already written. */
export function whatsappUrl(number: string, message?: string) {
  const chat = `https://wa.me/${number.replace(/\D/g, "")}`;
  return message ? `${chat}?text=${encodeURIComponent(message)}` : chat;
}

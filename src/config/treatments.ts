// Treatments shown in the treatment suite and on the services page, booked on
// WhatsApp only (docs/CONTENT.md). Names and descriptions go in the messages
// files under `treatments.items.<key>`; prices and durations go here. Empty
// until the client sends the list (open question 13): never invent one.
export type Treatment = {
  key: string;
  priceXaf: number;
  durationMinutes: number;
};

export const treatments: readonly Treatment[] = [];

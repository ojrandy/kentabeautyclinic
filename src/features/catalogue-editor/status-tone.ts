import type { PublishStatus } from "./types";

/** Badge colour for a product or set status. Used on server and client. */
export const statusTone = (status: PublishStatus) =>
  status === "active" ? "success" : status === "draft" ? "warning" : "neutral";

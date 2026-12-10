import { describe, expect, it } from "vitest";
import {
  MAX_PROOF_BYTES,
  proofUploadSchema,
  sniffImage,
  submitProofSchema,
  transactionIdSchema,
} from "./proof";

const bytes = (...values: number[]) => new Uint8Array(values);
const ascii = (text: string) => new TextEncoder().encode(text);
const token = "A".repeat(43);
const orderId = "6f1c2a1e-6a3c-4d55-9a0b-2d1f9c8e7b6a";
const fileId = "0b6c9f1e-2d3a-4c55-8a0b-1d2f9c8e7b6a";

describe("sniffImage", () => {
  it("knows JPEG, PNG and WebP by their first bytes", () => {
    expect(sniffImage(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0x10))).toBe(
      "image/jpeg",
    );
    expect(
      sniffImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0)),
    ).toBe("image/png");
    expect(sniffImage(ascii("RIFF\x24\x00\x00\x00WEBPVP8 "))).toBe(
      "image/webp",
    );
  });

  it.each([
    ["a text file renamed .jpg", ascii("hello, this is not an image")],
    ["a PDF", ascii("%PDF-1.7\n%")],
    ["an HTML page", ascii("<!doctype html><script>")],
    ["a WAV file, also RIFF", ascii("RIFF\x24\x00\x00\x00WAVEfmt ")],
    ["a GIF", ascii("GIF89a\x01\x00")],
    ["a cut-off JPEG", bytes(0xff, 0xd8)],
    ["nothing", bytes()],
  ])("refuses %s", (_, head) => {
    expect(sniffImage(head)).toBeNull();
  });
});

describe("proof schemas", () => {
  it("allows uploads of the three image types up to 5 MB", () => {
    const upload = { token, fileType: "image/png", fileSize: 1000 };
    expect(proofUploadSchema.safeParse(upload).success).toBe(true);
    for (const change of [
      { fileType: "application/pdf" },
      { fileType: "image/gif" },
      { fileSize: MAX_PROOF_BYTES + 1 },
      { fileSize: 0 },
      { token: "short" },
    ]) {
      expect(
        proofUploadSchema.safeParse({ ...upload, ...change }).success,
      ).toBe(false);
    }
  });

  it("takes transaction IDs as people copy them", () => {
    for (const id of ["MP241210.1234.A12345", " ci241210 ", "12-34"]) {
      expect(transactionIdSchema.safeParse(id).success).toBe(true);
    }
  });

  it.each([
    ["", "required"],
    ["   ", "required"],
    ["1.2.3", "transactionId"],
    ["x".repeat(101), "tooLong"],
  ])("refuses the transaction ID %j", (id, message) => {
    const result = transactionIdSchema.safeParse(id);
    expect(result.error?.issues[0]?.message).toBe(message);
  });

  it("accepts only a path the server made", () => {
    const proof = {
      token,
      transactionId: "MP1234",
      path: `${orderId}/${fileId}.jpg`,
    };
    expect(submitProofSchema.safeParse(proof).success).toBe(true);
    for (const path of [
      `${orderId}/../${fileId}.jpg`,
      `${orderId}/${fileId}.svg`,
      `other/${fileId}.jpg`,
      `${orderId}/${fileId}.jpg/x`,
      "",
    ]) {
      expect(submitProofSchema.safeParse({ ...proof, path }).success).toBe(
        false,
      );
    }
  });
});

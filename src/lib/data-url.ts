import { TRPCError } from "@trpc/server";

const MAX_DECODED_BYTES = 12 * 1024 * 1024;

/** Validates optional contract/attachment data URL and enforces size cap. */
export function assertValidOptionalDataUrl(dataUrl: string | null | undefined) {
  if (dataUrl == null || dataUrl === "") return;
  const m = /^data:([^;,]+)(;[^,]*)?;base64,([\s\S]+)$/.exec(dataUrl);
  if (!m) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invalid base64 data URL",
    });
  }
  let buffer: Buffer;
  try {
    buffer = Buffer.from(m[3], "base64");
  } catch {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invalid base64 payload",
    });
  }
  if (buffer.length > MAX_DECODED_BYTES) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `File must be ${MAX_DECODED_BYTES / (1024 * 1024)}MB or smaller`,
    });
  }
}

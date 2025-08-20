import { createHash } from "crypto";

/**
 * This function computes the SHA-256 hash of a given string.
 */
export default function sha256(data: string) {
  return createHash("sha256").update(data).digest("hex");
}

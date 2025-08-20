import { createSign, createVerify } from "crypto";

/**
 * This function creates a digital signature for the given data using the provided private key.
 */
export function createSignature(privateKey: string, data: string) {
  const writer = createSign("SHA256");
  writer.write(data);
  writer.end();
  return writer.sign(privateKey, "hex");
}

/**
 * This function verifies a digital signature against the provided data and public key.
 */
export function verifySignature(publicKey: string, data: string, signature: string) {
  const verifier = createVerify("SHA256");
  verifier.write(data);
  verifier.end();
  return verifier.verify(publicKey, signature, "hex");
}

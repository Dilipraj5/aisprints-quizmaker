/**
 * Client-side password hashing for register/login.
 * Uses SHA-256 so the same plain password always produces the same hash
 * for wire comparison against the stored hash.
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  const data = new TextEncoder().encode(plainPassword);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

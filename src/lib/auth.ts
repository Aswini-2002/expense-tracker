export const AUTH_COOKIE = "et_session";

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Deterministic session token derived from the passcode + secret (single-user app). */
export async function sessionToken(): Promise<string> {
  const passcode = process.env.APP_PASSCODE;
  const secret = process.env.AUTH_SECRET;
  if (!passcode || !secret) throw new Error("APP_PASSCODE and AUTH_SECRET must be set");
  return sha256Hex(`${secret}:${passcode}`);
}

export async function isValidSession(cookie: string | undefined): Promise<boolean> {
  if (!cookie) return false;
  const expected = await sessionToken();
  if (cookie.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= cookie.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

export async function passcodeMatches(input: string): Promise<boolean> {
  const [a, b] = await Promise.all([
    sha256Hex(input),
    sha256Hex(process.env.APP_PASSCODE ?? ""),
  ]);
  return Boolean(process.env.APP_PASSCODE) && a === b;
}

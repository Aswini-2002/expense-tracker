import { isValidSession } from "@/lib/auth";

/** Bearer-token check for the mobile API. Returns a 401 Response, or null when the caller is allowed. */
export async function requireAuth(req: Request): Promise<Response | null> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (await isValidSession(token)) return null;
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

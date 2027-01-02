import { passcodeMatches, sessionToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let passcode = "";
  try {
    const body = (await req.json()) as { passcode?: unknown };
    passcode = typeof body.passcode === "string" ? body.passcode : "";
  } catch {
    return Response.json({ error: "Bad request" }, { status: 400 });
  }
  if (!(await passcodeMatches(passcode))) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return Response.json({ error: "Wrong passcode" }, { status: 401 });
  }
  return Response.json({ token: await sessionToken() });
}

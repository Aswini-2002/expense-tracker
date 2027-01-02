import { requireAuth } from "@/lib/api-auth";
import { getDashboard } from "@/lib/dashboard";
import { isMonth, monthOf, todayStr } from "@/lib/dates";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  const today = todayStr();
  const m = new URL(req.url).searchParams.get("month");
  const month = isMonth(m) ? m : monthOf(today);
  return Response.json(await getDashboard(month, today));
}

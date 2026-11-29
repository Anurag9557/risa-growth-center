import { handle } from "@/lib/http";
import { overview } from "@/lib/metrics";
export const dynamic = "force-dynamic";
export const GET = (req: Request) => handle(() => overview(new URL(req.url).searchParams.get("date")));

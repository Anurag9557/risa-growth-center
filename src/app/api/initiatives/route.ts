import { handle } from "@/lib/http";
import { q } from "@/lib/db";
export const dynamic = "force-dynamic";
export const GET = () => handle(() => q("select * from initiatives order by rank"));

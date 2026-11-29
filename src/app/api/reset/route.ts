import { handle } from "@/lib/http";
import { resetToOriginal } from "@/lib/mutations";
export const POST = () => handle(async () => { await resetToOriginal(); return { ok: true }; });

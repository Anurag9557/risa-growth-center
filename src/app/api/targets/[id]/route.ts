import { handle } from "@/lib/http";
import { updateTarget } from "@/lib/mutations";
type P = { params: Promise<{ id: string }> };
export const PATCH = (req: Request, { params }: P) => handle(async () => updateTarget(Number((await params).id), await req.json()));

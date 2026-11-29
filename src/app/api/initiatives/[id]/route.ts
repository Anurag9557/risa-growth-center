import { handle } from "@/lib/http";
import { updateInitiative } from "@/lib/mutations";
type P = { params: Promise<{ id: string }> };
export const PATCH = (req: Request, { params }: P) => handle(async () => updateInitiative(Number((await params).id), await req.json()));

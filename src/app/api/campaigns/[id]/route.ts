import { handle } from "@/lib/http";
import { updateCampaign } from "@/lib/mutations";
type P = { params: Promise<{ id: string }> };
export const PATCH = (req: Request, { params }: P) => handle(async () => updateCampaign((await params).id, await req.json()));

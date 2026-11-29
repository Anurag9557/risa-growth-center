import { handle } from "@/lib/http";
import { updateTask, deleteTask } from "@/lib/mutations";
type P = { params: Promise<{ id: string }> };
export const PATCH = (req: Request, { params }: P) => handle(async () => updateTask(Number((await params).id), await req.json()));
export const DELETE = (_: Request, { params }: P) => handle(async () => { await deleteTask(Number((await params).id)); return { ok: true }; });

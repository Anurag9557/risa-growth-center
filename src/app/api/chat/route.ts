import { NextResponse } from "next/server";
import { z } from "zod";
import { chat } from "@/lib/copilot";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const Body = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) })).min(1).max(40),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export async function POST(req: Request) {
  try {
    const { messages, date } = Body.parse(await req.json());
    return NextResponse.json(await chat(messages, date ?? "2025-04-20"));
  } catch (e: any) {
    const rate = e?.status === 429;
    return NextResponse.json({ error: rate ? "The AI service is rate-limited right now. Wait a few seconds and try again." : e?.message ?? "Chat failed" }, { status: rate ? 429 : 500 });
  }
}

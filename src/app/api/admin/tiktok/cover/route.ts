import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { saveMedia } from "@/lib/tiktok-carousel";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX = 4 * 1024 * 1024; // the browser resizes to JPEG first

/** Admin-only: add one image to the carousel cover pool. */
export async function POST(req: Request) {
  if (!(await getSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "No image received." }, { status: 400 });
  if (!/^image\/(jpeg|webp)$/.test(file.type)) return NextResponse.json({ error: "Use a JPG or WEBP image." }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "Image too large (max 4 MB)." }, { status: 400 });
  const id = await saveMedia("cover", Buffer.from(await file.arrayBuffer()), file.type);
  return NextResponse.json({ id });
}

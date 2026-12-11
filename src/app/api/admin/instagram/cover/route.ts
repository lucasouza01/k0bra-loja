import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { ensureSchema } from "@/lib/db-bootstrap";
import { setCarouselCover, setReelCoverImage } from "@/lib/instagram-post";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX = 4 * 1024 * 1024; // the browser converts to a JPEG ≤1920 px first

/** Admin: upload a cover image for one Instagram Reel or carousel (form fields: postId, file, target=carousel). */
export async function POST(req: Request) {
  if (!(await getSession())) return NextResponse.json({ error: "Sem sessão." }, { status: 401 });
  const form = await req.formData();
  const postId = String(form.get("postId") ?? "");
  const file = form.get("file");
  if (!postId || !(file instanceof File)) return NextResponse.json({ error: "Falta a imagem." }, { status: 400 });
  if (!file.type.startsWith("image/") || file.size > MAX) return NextResponse.json({ error: "Imagem inválida ou grande demais." }, { status: 400 });
  try {
    await ensureSchema();
    const data = Buffer.from(await file.arrayBuffer());
    if (form.get("target") === "carousel") await setCarouselCover(postId, { image: data });
    else await setReelCoverImage(postId, data);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erro" }, { status: 400 });
  }
}

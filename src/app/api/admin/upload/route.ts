import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { saveSiteImage } from "@/lib/site-image";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

/**
 * Upload a product/category/review image. Admin-only. Vercel Blob when its key
 * works, else the store's own database (`saveSiteImage`) — so uploading never
 * depends on the Blob setup. Returns the image's public URL.
 */
export async function POST(req: Request) {
  if (!(await getSession())) {
    return NextResponse.json({ error: "Sessão expirada. Entra de novo." }, { status: 401 });
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Não chegou nenhum ficheiro." }, { status: 400 });
  }
  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Escolhe um ficheiro de imagem." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Imagem grande demais (máx. 8 MB)." }, { status: 400 });
  }

  try {
    const url = await saveSiteImage(Buffer.from(await file.arrayBuffer()), file.type);
    return NextResponse.json({ url });
  } catch (e) {
    const msg = e instanceof Error && /SVG|JPG/.test(e.message) ? e.message : "Não consegui ler esta imagem. Tenta um JPG ou PNG.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

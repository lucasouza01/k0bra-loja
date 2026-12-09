import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { carouselPhotos, replaceCarouselPhoto, type Net } from "@/lib/photo-replace";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX = 6 * 1024 * 1024;
const asNet = (v: unknown): Net | null => (v === "tt" || v === "ig" ? v : null);

/** Admin-only: a pending carousel's photos (cover first), for the in-browser number remover. */
export async function GET(req: Request) {
  if (!(await getSession())) return NextResponse.json({ error: "Sem sessão." }, { status: 401 });
  const u = new URL(req.url);
  const net = asNet(u.searchParams.get("net"));
  const post = u.searchParams.get("post") ?? "";
  if (!net || !post) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  const ids = await carouselPhotos(net, post);
  if (!ids) return NextResponse.json({ error: "Este post já não pode ser alterado." }, { status: 409 });
  return NextResponse.json({ photos: ids.map((id) => ({ id, url: `/api/tiktok/media/${id}.jpg` })) });
}

/** Admin-only: replace photo `index` (≥ 1, never the cover) with the cleaned JPEG. */
export async function POST(req: Request) {
  if (!(await getSession())) return NextResponse.json({ error: "Sem sessão." }, { status: 401 });
  const form = await req.formData();
  const net = asNet(form.get("net"));
  const post = String(form.get("post") ?? "");
  const old = String(form.get("old") ?? "");
  const index = Number(form.get("index"));
  const file = form.get("file");
  if (!net || !post || !old || !(file instanceof File) || file.size === 0) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  if (file.type !== "image/jpeg") return NextResponse.json({ error: "Só JPG." }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "Imagem demasiado grande." }, { status: 400 });
  try {
    const id = await replaceCarouselPhoto(net, post, index, old, Buffer.from(await file.arrayBuffer()));
    revalidatePath("/admin/social");
    return NextResponse.json({ id });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 409 });
  }
}

import { NextResponse } from "next/server";
import { blobViewUrl, putBlob } from "@/lib/blob-access";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

/**
 * Upload a product/category image. Admin-only. Stores the file in Vercel Blob
 * when BLOB_READ_WRITE_TOKEN is configured and returns its public URL. When it
 * is not configured, responds with a clear message so the admin can either add
 * Vercel Blob or just paste an image URL instead — nothing fake is returned.
 */
export async function POST(req: Request) {
  if (!(await getSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json(
      {
        error:
          "File upload isn't set up yet. Add a Vercel Blob store (Vercel → Storage → Create → Blob) and redeploy, or paste an image URL above.",
      },
      { status: 501 },
    );
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "No file received." }, { status: 400 });
  }
  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "Please choose an image file." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Image is too large (max 8 MB)." }, { status: 400 });
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-80) || "image";
  const key = `products/${Date.now()}-${safeName}`;

  try {
    const blob = await putBlob(key, file, { addRandomSuffix: true });
    return NextResponse.json({ url: blobViewUrl(blob.url) });
  } catch {
    return NextResponse.json({ error: "Upload failed. Try again, or paste an image URL." }, { status: 500 });
  }
}

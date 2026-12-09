"use client";

/**
 * "Fundo liso (teste)": cuts the subject out of a photo and puts it on a plain
 * canvas, all in the owner's browser. Runtime = transformers.js (Apache-2.0)
 * from jsDelivr, model = BiRefNet lite (MIT) from Hugging Face — both fetched
 * only when the option is used, then cached by the browser.
 */

const LIB = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js";
const MODEL = "onnx-community/BiRefNet_lite-ONNX";
export const PLAIN_BG = "#ffffff";

type Img = { width: number; height: number; channels: number; data: Uint8Array | Uint8ClampedArray };
type Lib = {
  env: { allowLocalModels: boolean };
  pipeline: (task: string, model: string, o: Record<string, unknown>) => Promise<(img: unknown) => Promise<Img>>;
  RawImage: { fromBlob(b: Blob): Promise<unknown> };
};

let ready: Promise<{ lib: Lib; run: (img: unknown) => Promise<Img> }> | null = null;

function load() {
  ready ??= (async () => {
    const lib = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ LIB)) as Lib;
    lib.env.allowLocalModels = false;
    const make = (device: string, dtype = "fp16") => lib.pipeline("background-removal", MODEL, { dtype, device });
    const gpu = typeof navigator !== "undefined" && "gpu" in navigator;
    const run = await (gpu ? make("webgpu") : Promise.reject())
      .catch(() => make("wasm"))
      .catch(() => make("wasm", "fp32"));
    return { lib, run };
  })();
  ready.catch(() => (ready = null));
  return ready;
}

/** The photo's subject on a plain `color` canvas, same size, as a JPEG. */
export async function plainBackground(photo: Blob, color = PLAIN_BG): Promise<Blob> {
  const { lib, run } = await load();
  const out = await run(await lib.RawImage.fromBlob(photo));
  if (out.channels !== 4) throw new Error("sem recorte");
  const { width: w, height: h } = out;
  const cut = document.createElement("canvas");
  cut.width = w;
  cut.height = h;
  cut.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(out.data), w, h), 0, 0);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = color;
  g.fillRect(0, 0, w, h);
  g.drawImage(cut, 0, 0);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("jpeg"))), "image/jpeg", 0.92));
}

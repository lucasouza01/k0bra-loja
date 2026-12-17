/**
 * Request body that streams `source` with a known Content-Length, without
 * holding it in memory (Workers have 128 MB). Workers: FixedLengthStream sets
 * the length while streaming; Node: the header + `duplex: "half"`.
 */
type FixedLengthCtor = new (expectedLength: number) => {
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
};

export function streamedBody(
  source: ReadableStream<Uint8Array>,
  length: number,
  headers: Record<string, string>,
): RequestInit & { duplex?: "half" } {
  const Fixed = (globalThis as unknown as { FixedLengthStream?: FixedLengthCtor }).FixedLengthStream;
  if (Fixed) {
    const fixed = new Fixed(length);
    void source.pipeTo(fixed.writable).catch(() => {});
    return { headers, body: fixed.readable };
  }
  return { headers: { ...headers, "Content-Length": String(length) }, body: source, duplex: "half" };
}

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { ensureBlobToken } = await import("./lib/blob-token");
  ensureBlobToken();
}

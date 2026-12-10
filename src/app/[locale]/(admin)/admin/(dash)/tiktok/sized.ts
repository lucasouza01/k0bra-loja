/** Our stored photos come in smaller sizes (`?w=`, CDN-cached) — lists never load the full file. */
export const sized = (u: string, w: 160 | 240 | 480 | 720) => (u.includes("/api/tiktok/media/") && !u.includes("?") ? `${u}?w=${w}` : u);

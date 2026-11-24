import { ImageResponse } from "next/og";

export const alt = "K0bra — Football Jerseys";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Branded social-share image used when a K0bra link is posted or advertised. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "90px",
          background: "#141414",
          color: "#f6f5f1",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 38, letterSpacing: 8, textTransform: "uppercase", color: "#b9b7ae" }}>
          Football Jerseys
        </div>
        <div style={{ fontSize: 210, fontWeight: 800, marginTop: 8, lineHeight: 1 }}>K0bra</div>
        <div style={{ fontSize: 48, marginTop: 28, maxWidth: 900, lineHeight: 1.15, color: "#eceae3" }}>
          Built for the love of the game.
        </div>
      </div>
    ),
    { ...size },
  );
}

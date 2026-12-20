import { ImageResponse } from "next/og";

export const alt = "Oremus — Daily Office, Rosary & Sacred Scripture";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#FAF8F3",
          color: "#1C1917",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ fontSize: 28, letterSpacing: 12, color: "#8E2424" }}>
          †
        </div>
        <div style={{ fontSize: 96, letterSpacing: 18, marginTop: 24 }}>
          OREMUS
        </div>
        <div style={{ fontSize: 36, fontStyle: "italic", color: "#57534E", marginTop: 16 }}>
          Orémus — Daily Office, Rosary &amp; Sacred Scripture
        </div>
        <div style={{ width: 160, height: 2, backgroundColor: "#8E2424", marginTop: 36 }} />
        <div style={{ fontSize: 26, color: "#57534E", marginTop: 28 }}>
          English &amp; Ecclesiastical Latin · Offline-first · Public domain
        </div>
      </div>
    ),
    size,
  );
}

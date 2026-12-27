import { ImageResponse } from "next/og";

const SIZES: Record<string, number> = { "icon-192.png": 192, "icon-512.png": 512, "apple-touch-icon.png": 180 };

/** PNG app icons for the manifest and iOS home screen, rendered from the Planora mark. */
export function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  return ctx.params.then(({ file }) => {
    const size = SIZES[file];
    if (!size) return new Response("Not found", { status: 404 });
    const petals = ["#E8DCEB", "#DCE8D8", "#F4E1D2", "#F0EBCF", "#DDEAF0"];
    const s = size / 48;
    return new ImageResponse(
      (
        <div style={{ width: size, height: size, background: "#292622", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
          {petals.map((c, i) => (
            <div
              key={c}
              style={{
                position: "absolute",
                width: 12 * s,
                height: 20 * s,
                borderRadius: "50%",
                background: c,
                left: size / 2 - 6 * s,
                top: size / 2 - 18 * s,
                transformOrigin: `${6 * s}px ${18 * s}px`,
                transform: `rotate(${i * 72}deg)`,
              }}
            />
          ))}
          <div style={{ position: "absolute", width: 9 * s, height: 9 * s, borderRadius: "50%", background: "#DDF477", left: size / 2 - 4.5 * s, top: size / 2 - 4.5 * s }} />
        </div>
      ),
      { width: size, height: size, headers: { "Cache-Control": "public, max-age=604800, immutable" } },
    );
  });
}

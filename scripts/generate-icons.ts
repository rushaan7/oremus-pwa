import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

interface IconPalette {
  bg: string;
  ink: string;
  rubric: string;
}

const LIGHT_PALETTE: IconPalette = {
  bg: "#FAF8F3",
  ink: "#1C1B19",
  rubric: "#8E2424",
};

const DARK_PALETTE: IconPalette = {
  bg: "#0E0E0F",
  ink: "#E8E4DC",
  rubric: "#CF6A60",
};

function buildOremusSvg(
  palette: IconPalette,
  options: { scale?: number; strokeScale?: number; transparentBg?: boolean } = {},
): string {
  const scale = options.scale ?? 1;
  const strokeScale = options.strokeScale ?? 1;
  const ringRadius = 152 * scale;
  const ringStroke = 18 * strokeScale;
  const crossStroke = 16 * strokeScale;
  const topY = 256 - 98 * scale;
  const bottomY = 256 + 98 * scale;
  const armHalf = 62 * scale;
  const armY = 256 - 30 * scale;
  const dotRadius = 13 * strokeScale;

  const bgRect = options.transparentBg
    ? ""
    : `<rect width="512" height="512" fill="${palette.bg}" />\n  `;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="Oremus mark">
  ${bgRect}<circle cx="256" cy="256" r="${ringRadius.toFixed(1)}" fill="none" stroke="${palette.ink}" stroke-width="${ringStroke.toFixed(1)}" />
  <line x1="256" y1="${topY.toFixed(1)}" x2="256" y2="${bottomY.toFixed(1)}" stroke="${palette.ink}" stroke-width="${crossStroke.toFixed(1)}" stroke-linecap="butt" />
  <line x1="${(256 - armHalf).toFixed(1)}" y1="${armY.toFixed(1)}" x2="${(256 + armHalf).toFixed(1)}" y2="${armY.toFixed(1)}" stroke="${palette.ink}" stroke-width="${crossStroke.toFixed(1)}" stroke-linecap="butt" />
  <circle cx="256" cy="${armY.toFixed(1)}" r="${dotRadius.toFixed(1)}" fill="${palette.rubric}" />
</svg>
`;
}

/**
 * Pack PNG buffers into a valid multi-size Windows/browser `.ico` container.
 * Uses the modern PNG-compressed ICO entry format supported by all browsers.
 */
function buildIcoFromPngs(entries: Array<{ size: number; png: Buffer }>): Buffer {
  const headerSize = 6;
  const dirEntrySize = 16;
  const directorySize = dirEntrySize * entries.length;
  let offset = headerSize + directorySize;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Icon type
  header.writeUInt16LE(entries.length, 4);

  const dirBuffers: Buffer[] = [];
  const dataBuffers: Buffer[] = [];

  for (const entry of entries) {
    const dir = Buffer.alloc(dirEntrySize);
    const dimByte = entry.size >= 256 ? 0 : entry.size;
    dir.writeUInt8(dimByte, 0); // Width
    dir.writeUInt8(dimByte, 1); // Height
    dir.writeUInt8(0, 2); // Color count
    dir.writeUInt8(0, 3); // Reserved
    dir.writeUInt16LE(1, 4); // Color planes
    dir.writeUInt16LE(32, 6); // Bits per pixel
    dir.writeUInt32LE(entry.png.length, 8); // Payload size
    dir.writeUInt32LE(offset, 12); // Offset in file
    offset += entry.png.length;
    dirBuffers.push(dir);
    dataBuffers.push(entry.png);
  }

  return Buffer.concat([header, ...dirBuffers, ...dataBuffers]);
}

async function renderPng(svg: string, size: number, outPath: string): Promise<Buffer> {
  const buffer = await sharp(Buffer.from(svg))
    .resize(size, size, { fit: "contain" })
    .png({ compressionLevel: 9 })
    .toBuffer();
  await writeFile(outPath, buffer);
  return buffer;
}

async function main(): Promise<void> {
  const rootDir = process.cwd();
  const publicDir = path.join(rootDir, "public");
  const iconsDir = path.join(publicDir, "icons");

  await mkdir(iconsDir, { recursive: true });

  const lightSvg = buildOremusSvg(LIGHT_PALETTE);
  const maskableSvg = buildOremusSvg(LIGHT_PALETTE, { scale: 0.78 });
  const darkSvg = buildOremusSvg(DARK_PALETTE);
  const faviconSvg = buildOremusSvg(LIGHT_PALETTE, {
    scale: 1.05,
    strokeScale: 1.75,
  });
  const darkFaviconSvg = buildOremusSvg(DARK_PALETTE, {
    scale: 1.05,
    strokeScale: 1.75,
  });

  await Promise.all([
    writeFile(path.join(iconsDir, "oremus-light.svg"), lightSvg, "utf8"),
    writeFile(path.join(iconsDir, "oremus-maskable.svg"), maskableSvg, "utf8"),
    writeFile(path.join(iconsDir, "oremus-dark.svg"), darkSvg, "utf8"),
    writeFile(path.join(iconsDir, "favicon-dark.svg"), darkFaviconSvg, "utf8"),
    writeFile(path.join(publicDir, "favicon.svg"), faviconSvg, "utf8"),
  ]);

  const [png16, png32, darkPng16, darkPng32] = await Promise.all([
    renderPng(faviconSvg, 16, path.join(iconsDir, "favicon-16x16.png")),
    renderPng(faviconSvg, 32, path.join(iconsDir, "favicon-32x32.png")),
    renderPng(darkFaviconSvg, 16, path.join(iconsDir, "favicon-dark-16x16.png")),
    renderPng(darkFaviconSvg, 32, path.join(iconsDir, "favicon-dark-32x32.png")),
    renderPng(lightSvg, 180, path.join(iconsDir, "apple-touch-icon.png")),
    renderPng(darkSvg, 180, path.join(iconsDir, "apple-touch-icon-dark.png")),
    renderPng(lightSvg, 192, path.join(iconsDir, "icon-192x192.png")),
    renderPng(lightSvg, 512, path.join(iconsDir, "icon-512x512.png")),
    renderPng(maskableSvg, 192, path.join(iconsDir, "icon-maskable-192x192.png")),
    renderPng(maskableSvg, 512, path.join(iconsDir, "icon-maskable-512x512.png")),
    renderPng(darkSvg, 192, path.join(iconsDir, "icon-dark-192x192.png")),
    renderPng(darkSvg, 512, path.join(iconsDir, "icon-dark-512x512.png")),
  ]);

  const icoBuffer = buildIcoFromPngs([
    { size: 16, png: png16 },
    { size: 32, png: png32 },
  ]);
  await writeFile(path.join(publicDir, "favicon.ico"), icoBuffer);

  const darkIcoBuffer = buildIcoFromPngs([
    { size: 16, png: darkPng16 },
    { size: 32, png: darkPng32 },
  ]);
  await writeFile(path.join(iconsDir, "favicon-dark.ico"), darkIcoBuffer);

  console.log(
    "Generated Oremus SVG, PNG, and ICO icons (light + dark variants) in public/ and public/icons/.",
  );
}

main().catch((err: unknown) => {
  console.error("Failed to generate Oremus icons:", err);
  process.exit(1);
});

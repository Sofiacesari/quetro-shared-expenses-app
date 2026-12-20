// Renders Quetro's app icons (PNG) from the duck mark. Run: node scripts/make-icons.mjs
// Phones need PNGs for the home screen: iOS ignores SVG icons; Android wants a "maskable" one
// whose artwork stays inside the centre circle when the launcher crops it.
import { chromium } from "@playwright/test";
import path from "node:path";

const __dirname = path.dirname(new URL(import.meta.url).pathname);

const BG = "#f3ebe2";
const DUCK = `
  <path fill="#25231d" d="M1 13.5c5.4 2.4 9.6 5.6 12.6 9.2 3.4-2.6 8.2-3.7 14-3.7h9.2c-.6-1.2-.9-2.6-.9-4.2C35.9 9.4 40.6 5 46.6 5c5.6 0 9.6 3.8 9.6 8.8 0 2.9-1.4 5.2-3.7 6.6-1.6 1-2.2 2.6-1.9 4.6 1.2 8.4-5.4 14-15.8 14H21.6C12.4 39 7.2 34.6 7.2 28.2c0-5.6-2.2-10.4-6.2-14.7Z"/>
  <path fill="#e15611" d="M55.6 11.6 63.2 14.6c.6.25.55 1.1-.07 1.27L56 17.8c.25-.9.36-1.8.32-2.7-.05-1.2-.3-2.4-.72-3.5Z"/>`;

/** The duck (64×44 units) centred in a 512 square, `width` units of 512 wide. */
function svg({ width, radius }) {
  const scale = width / 64;
  const x = (512 - width) / 2;
  const y = (512 - 44 * scale) / 2 + 8; // optical centre: a little low
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
    <rect width="512" height="512" rx="${radius}" fill="${BG}"/>
    <g transform="translate(${x} ${y}) scale(${scale})">${DUCK}</g></svg>`;
}

const ICONS = [
  { file: "public/icons/icon-192.png", size: 192, art: { width: 384, radius: 112 } },
  { file: "public/icons/icon-512.png", size: 512, art: { width: 384, radius: 112 } },
  // Maskable: full-bleed square, duck inside the 80% safe circle.
  { file: "public/icons/maskable-512.png", size: 512, art: { width: 300, radius: 0 } },
  // iOS rounds the corners itself and dislikes transparency.
  { file: "app/apple-icon.png", size: 180, art: { width: 360, radius: 0 } },
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const icon of ICONS) {
    await page.setViewportSize({ width: icon.size, height: icon.size });
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${svg(icon.art).replace("<svg ", `<svg width="${icon.size}" height="${icon.size}" `)}</body></html>`,
    );
    await page.screenshot({ path: path.join(__dirname, "..", icon.file), omitBackground: true });
    console.log("wrote", icon.file);
  }
  await browser.close();
})();

// Generates all Lumi app icon assets from lumi-icon.svg using sharp.
// Run: node scripts/generate-icons.js
const sharp = require("sharp");
const path = require("path");
const fs = require("fs");

const imgDir = path.join(__dirname, "..", "assets", "images");
const svgPath = path.join(imgDir, "lumi-icon.svg");
const svgFull = fs.readFileSync(svgPath, "utf8");

// Transparent-background variant (strip the black bg rect)
const svgFg = svgFull.replace(
  '<rect width="1024" height="1024" fill="#000000"/>',
  ""
);

// Monochrome variant — white mark on transparent (for Android themed icons)
const svgMono = svgFg.replace(/#FACC15/g, "#FFFFFF");

async function save(svgString, outFile, size) {
  await sharp(Buffer.from(svgString))
    .resize(size, size)
    .png()
    .toFile(path.join(imgDir, outFile));
  console.log(`  ✓ ${outFile} (${size}×${size})`);
}

async function solidPng(color, outFile, size) {
  const [r, g, b] = color
    .replace("#", "")
    .match(/.{2}/g)
    .map((h) => parseInt(h, 16));
  await sharp({
    create: { width: size, height: size, channels: 4, background: { r, g, b, alpha: 1 } },
  })
    .png()
    .toFile(path.join(imgDir, outFile));
  console.log(`  ✓ ${outFile} (solid ${color}, ${size}×${size})`);
}

async function main() {
  console.log("Generating Lumi icon assets…\n");

  // iOS / generic launcher icon — full black bg
  await save(svgFull, "icon.png", 1024);

  // Splash centre mark — transparent so expo-splash-screen composites it onto the black splash
  await save(svgFg, "splash-icon.png", 1024);

  // Web favicon
  await save(svgFull, "favicon.png", 64);

  // Android adaptive foreground — mark on transparent, safe zone centred
  await save(svgFg, "android-icon-foreground.png", 1024);

  // Android adaptive background — pure black
  await solidPng("#000000", "android-icon-background.png", 1024);

  // Android adaptive monochrome — white mark on transparent
  await save(svgMono, "android-icon-monochrome.png", 1024);

  console.log("\nAll icons written to assets/images/");
}

main().catch((err) => {
  console.error("Icon generation failed:", err.message);
  process.exit(1);
});

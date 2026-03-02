/**
 * Generate a beautiful "AI Diary" app icon
 * Deep violet gradient background + open book with sparkles
 * Uses Jimp (pure JS, no native deps)
 */
import Jimp from 'jimp';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.join(__dirname, '../assets/images');

async function createIcon(size, outputPath) {
  // Create canvas
  const img = new Jimp(size, size, 0x7C3AEDff); // violet fill

  // Draw gradient-like effect by layering colored rects
  // Top-left lighter purple
  for (let y = 0; y < size * 0.6; y++) {
    const blend = 1 - (y / (size * 0.6));
    const r = Math.round(0x7C + blend * 0x20);
    const g = Math.round(0x3A + blend * 0x10);
    const b = Math.round(0xED);
    const hexColor = (r << 24) | (g << 16) | (b << 8) | 0xff;
    for (let x = 0; x < size; x++) {
      img.setPixelColor(hexColor >>> 0, x, y);
    }
  }
  // Bottom dark purple
  for (let y = Math.round(size * 0.6); y < size; y++) {
    const blend = (y - size * 0.6) / (size * 0.4);
    const r = Math.round(0x4C - blend * 0x10);
    const g = Math.round(0x1D + blend * 0x05);
    const b = Math.round(0x9F - blend * 0x10);
    const hexColor = (r << 24) | (g << 16) | (b << 8) | 0xff;
    for (let x = 0; x < size; x++) {
      img.setPixelColor(hexColor >>> 0, x, y);
    }
  }

  // Draw a simple book shape (white rectangle pair)
  const bookW = Math.round(size * 0.52);
  const bookH = Math.round(size * 0.40);
  const bookX = Math.round((size - bookW) / 2);
  const bookY = Math.round(size * 0.30);
  const halfW = Math.round(bookW / 2);
  const spineW = Math.round(size * 0.03);

  // Left page - warm white
  img.scan(bookX, bookY, halfW - spineW, bookH, function(x, y, idx) {
    this.bitmap.data[idx + 0] = 255;
    this.bitmap.data[idx + 1] = 245;
    this.bitmap.data[idx + 2] = 255;
    this.bitmap.data[idx + 3] = 255;
  });

  // Right page
  img.scan(bookX + halfW + spineW, bookY, halfW - spineW, bookH, function(x, y, idx) {
    this.bitmap.data[idx + 0] = 255;
    this.bitmap.data[idx + 1] = 245;
    this.bitmap.data[idx + 2] = 255;
    this.bitmap.data[idx + 3] = 255;
  });

  // Spine - gold accent
  img.scan(bookX + halfW - spineW, bookY, spineW * 2, bookH, function(x, y, idx) {
    this.bitmap.data[idx + 0] = 251;
    this.bitmap.data[idx + 1] = 191;
    this.bitmap.data[idx + 2] = 36;
    this.bitmap.data[idx + 3] = 255;
  });

  // Draw lines on left page (diary lines)
  const lineColor = 0xC4B5FDFF; // light purple
  const lineStart = bookX + Math.round(size * 0.04);
  const lineEnd = bookX + halfW - Math.round(size * 0.06);
  for (let i = 0; i < 4; i++) {
    const lineY = bookY + Math.round(bookH * (0.25 + i * 0.18));
    for (let x = lineStart; x < lineEnd; x++) {
      img.setPixelColor(lineColor >>> 0, x, lineY);
      if (lineY + 1 < bookY + bookH) img.setPixelColor(lineColor >>> 0, x, lineY + 1);
    }
  }

  // Draw sparkles ✨ (small diamond/star shapes)
  const sparkleColor = 0xFBBF24FF; // gold
  const sparkles = [
    { cx: Math.round(size * 0.72), cy: Math.round(size * 0.22), r: Math.round(size * 0.04) },
    { cx: Math.round(size * 0.22), cy: Math.round(size * 0.18), r: Math.round(size * 0.03) },
    { cx: Math.round(size * 0.80), cy: Math.round(size * 0.45), r: Math.round(size * 0.025) },
  ];

  for (const { cx, cy, r } of sparkles) {
    // Draw a 4-pointed star
    for (let d = 0; d <= r; d++) {
      const alpha = Math.round(255 * (1 - d / r));
      const c = ((0xFB << 24) | (0xBF << 16) | (0x24 << 8) | alpha) >>> 0;
      img.setPixelColor(c, cx + d, cy);
      img.setPixelColor(c, cx - d, cy);
      img.setPixelColor(c, cx, cy + d);
      img.setPixelColor(c, cx, cy - d);
    }
    // Small cross in center
    img.setPixelColor(0xFFFFFFFF, cx, cy);
  }

  // Rounded corners mask
  const radius = Math.round(size * 0.18);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = Math.min(x, size - 1 - x);
      const dy = Math.min(y, size - 1 - y);
      if (dx < radius && dy < radius) {
        const dist = Math.sqrt((radius - dx) ** 2 + (radius - dy) ** 2);
        if (dist > radius) {
          img.setPixelColor(0x00000000, x, y);
        }
      }
    }
  }

  await img.writeAsync(outputPath);
  console.log(`✅ Generated ${size}x${size} icon → ${outputPath}`);
}

async function main() {
  try {
    // Main icon 1024x1024
    await createIcon(1024, path.join(ASSETS, 'icon.png'));

    // Splash icon 200x200 (just centered on transparent)
    await createIcon(512, path.join(ASSETS, 'splash-icon.png'));

    // Android adaptive icon foreground (centered on transparent)
    const fg = new Jimp(1024, 1024, 0x00000000);
    const innerIcon = await Jimp.read(path.join(ASSETS, 'icon.png'));
    innerIcon.resize(720, 720);
    fg.composite(innerIcon, 152, 152);
    await fg.writeAsync(path.join(ASSETS, 'android-icon-foreground.png'));

    // Android adaptive icon background
    const bg = new Jimp(1024, 1024, 0x7C3AEDff);
    await bg.writeAsync(path.join(ASSETS, 'android-icon-background.png'));

    // Favicon 32x32
    await createIcon(32, path.join(ASSETS, 'favicon.png'));

    console.log('\n🎉 All icons generated!');
  } catch (err) {
    console.error('Icon generation failed:', err.message);
    process.exit(1);
  }
}

main();

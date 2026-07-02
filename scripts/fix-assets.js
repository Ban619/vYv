const fs = require("fs");
const path = require("path");
const { PNG } = require("pngjs");

const files = [
  "assets/images/icon.png",
  "assets/images/android-icon-foreground.png",
  "assets/images/android-icon-background.png",
  "assets/images/android-icon-monochrome.png",
  "assets/images/splash-icon.png",
  "assets/images/favicon.png",
  "assets/images/tutorial-web.png",
  "assets/images/react-logo.png",
];

function createPngBuffer(width = 16, height = 16) {
  const png = new PNG({ width, height });
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (width * y + x) << 2;
      png.data[idx] = 32; // R
      png.data[idx + 1] = 138; // G
      png.data[idx + 2] = 239; // B
      png.data[idx + 3] = 255; // A
    }
  }
  return PNG.sync.write(png);
}

const pngBuffer = createPngBuffer();
for (const file of files) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, pngBuffer);
}
fs.mkdirSync("assets/expo.icon/Assets", { recursive: true });
fs.writeFileSync("assets/expo.icon/Assets/grid.png", pngBuffer);
fs.writeFileSync(
  "assets/expo.icon/Assets/expo-symbol 2.svg",
  '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#208AEF"/></svg>',
);
console.log("Repaired Expo image assets and icon assets.");

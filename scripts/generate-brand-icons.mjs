import sharp from "sharp";

const navy = "#173B4D";
const teal = "#287D77";
const gold = "#E5AB45";
const pale = "#E8F0E9";
const warm = "#FBF3DF";

const path = (d, color = navy, width = 8) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const circle = (cx, cy, r, color = navy, width = 8, fill = "none") => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${color}" stroke-width="${width}"/>`;
const rect = (x, y, w, h, r = 8, color = navy, width = 8, fill = "none") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"/>`;
const filledCircle = (cx, cy, r, fill) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
const makeSvg = (parts) => `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">${parts.join("")}</svg>`;

const icons = {
  activity: [path("M14 68h22l12-26 21 48 14-30 10 8h20", navy, 9), path("M50 42l19 48 14-30", teal, 9), filledCircle(113, 68, 5, gold)],
  "arrow-right": [filledCircle(18, 64, 6, gold), path("M28 64h78m-29-27 29 27-29 27", teal, 9)],
  "bar-chart-3": [path("M20 106h90", navy, 8), rect(29, 68, 17, 38, 6, navy, 0, pale), rect(56, 45, 17, 61, 6, teal, 0, "#D9EBE2"), rect(83, 27, 17, 79, 6, gold, 0, warm)],
  bell: [path("M30 89h68l-9-12V55a25 25 0 0 0-50 0v22z", navy, 8), path("M52 101a13 13 0 0 0 24 0", teal, 8), path("M64 23v8", gold, 8), filledCircle(64, 54, 3.5, teal)],
  "calendar-days": [rect(17, 25, 94, 88, 13, navy, 8), path("M17 48h94M40 17v17m48-17v17", navy, 8), path("M38 68h7m19 0h7m19 0h7M38 91h7m19 0h7", teal, 8), filledCircle(89, 91, 4, gold)],
  "check-circle-2": [circle(64, 64, 45, navy, 8, pale), path("M42 65l14 14 31-34", teal, 10), filledCircle(93, 35, 5, gold)],
  check: [path("M25 66l24 23 54-54", teal, 11), filledCircle(101, 28, 4, gold)],
  "chevron-down": [path("M32 47l32 33 32-33", navy, 10), path("M55 72l9 9 9-9", teal, 7)],
  "chevron-left": [path("M78 28L43 64l35 36", navy, 10), path("M49 58l-6 6 6 6", teal, 7)],
  "chevron-right": [path("M50 28l35 36-35 36", navy, 10), path("M79 58l6 6-6 6", teal, 7)],
  "clock-3": [circle(64, 64, 45, navy, 8), path("M64 36v29l22 13", teal, 9), path("M64 19v8", gold, 8), filledCircle(64, 64, 4, gold)],
  coffee: [path("M27 49h61v28a25 25 0 0 1-25 25H52a25 25 0 0 1-25-25z", navy, 8), path("M88 57h8a14 14 0 0 1 0 28h-8", teal, 8), path("M44 34c-8-8 7-11 0-20m22 20c-8-8 7-11 0-20", gold, 7), path("M42 74h30", teal, 7)],
  "door-open": [path("M25 109V20h67v89", navy, 8), path("M46 109V35l46-12v86", teal, 8), path("M68 71h1", gold, 10), path("M17 109h94", navy, 8)],
  "file-clock": [path("M34 17h42l20 20v35", navy, 8), path("M76 18v21h20", teal, 8), path("M34 17v89h25", navy, 8), path("M47 53h25m-25 16h18", teal, 7), circle(84, 87, 25, navy, 7, pale), path("M84 73v15l11 7", teal, 7), filledCircle(103, 68, 4, gold)],
  home: [path("M17 59l47-39 47 39", navy, 9), path("M29 54v53h70V54", navy, 9), rect(52, 75, 25, 32, 4, teal, 7, pale), filledCircle(70, 91, 3.5, gold), path("M96 34v-9h12v19", gold, 7)],
  "layout-dashboard": [rect(18, 20, 92, 88, 13, navy, 8), path("M18 61h92M63 61v47", navy, 7), rect(31, 34, 20, 15, 4, teal, 0, pale), rect(77, 34, 20, 15, 4, gold, 0, warm), path("M32 81h19m26 0h20", teal, 7)],
  "log-out": [path("M64 20H31v88h33", navy, 8), path("M52 64h56m-23-24 24 24-24 24", teal, 9), filledCircle(48, 64, 5, gold)],
  "more-horizontal": [filledCircle(29, 64, 8, navy), filledCircle(64, 64, 8, teal), filledCircle(99, 64, 8, gold)],
  plus: [circle(64, 64, 43, navy, 8), path("M64 39v50M39 64h50", teal, 9), filledCircle(96, 33, 4, gold)],
  search: [circle(54, 54, 31, navy, 9, pale), path("M77 78l32 32", teal, 10), filledCircle(54, 54, 7, gold)],
  settings: [path("M52 17h24l5 13a39 39 0 0 1 9 5l13-3 12 21-9 10v11l9 10-12 21-13-3a39 39 0 0 1-9 5l-5 13H52l-5-13a39 39 0 0 1-9-5l-13 3-12-21 9-10V63l-9-10 12-21 13 3a39 39 0 0 1 9-5z", navy, 7), circle(64, 69, 18, teal, 8, pale), filledCircle(64, 69, 5, gold)],
  "shield-check": [path("M64 15l39 15v29c0 25-15 43-39 55-24-12-39-30-39-55V30z", navy, 8), path("M43 65l14 14 29-31", teal, 9), filledCircle(91, 38, 4, gold)],
  stethoscope: [path("M31 23v25a21 21 0 0 0 42 0V23m-53 0h22m-11 0v-7m31 7h22m-11 0v-7", navy, 8), path("M52 70v10a24 24 0 0 0 48 0V70", teal, 8), circle(100, 63, 11, teal, 7, pale), filledCircle(100, 63, 4, gold)],
  "trash-2": [path("M27 37h74m-64 0 5 72h44l5-72M48 37V23h32v14", navy, 8), path("M52 55v35m24-35v35", teal, 7), path("M43 29h42", gold, 7)],
  users: [circle(49, 46, 18, navy, 7, pale), circle(88, 51, 14, teal, 7, "#E4F0E9"), path("M16 105a34 34 0 0 1 66 0", navy, 8), path("M78 80a25 25 0 0 1 34 25", teal, 8), filledCircle(70, 24, 5, gold)],
  x: [path("M34 34l60 60m0-60L34 94", navy, 10), filledCircle(101, 27, 5, gold)],
};

for (const [name, parts] of Object.entries(icons)) {
  const svg = Buffer.from(makeSvg(parts));
  await sharp(svg).png({ compressionLevel: 9, adaptiveFiltering: true }).toFile(`public/assets/icons/${name}.png`);
}

console.log(`Generated ${Object.keys(icons).length} transparent brand icons.`);

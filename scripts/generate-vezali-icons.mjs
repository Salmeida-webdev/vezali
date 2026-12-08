import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const outputDir = path.resolve("public/assets/icons");
const ink = "#17394d";
const teal = "#16877f";
const gold = "#e4aa46";
const pale = "#e8f2ed";
const bluePale = "#e7eef3";

const icons = {
  activity: `<path d="M11 34h10l6-13 9 24 6-12h11"/><path d="M10 44h8m28-24h8" stroke="${teal}"/><circle cx="27" cy="21" r="3" fill="${gold}" stroke="none"/>`,
  "arrow-right": `<path d="M12 32h36"/><path d="m36 19 13 13-13 13" stroke="${teal}"/><circle cx="13" cy="32" r="3" fill="${gold}" stroke="none"/>`,
  "bar-chart-3": `<path d="M14 49h37"/><rect x="16" y="32" width="7" height="17" rx="3" fill="${pale}"/><rect x="28" y="21" width="7" height="28" rx="3" fill="${teal}"/><rect x="40" y="14" width="7" height="35" rx="3" fill="${gold}"/>`,
  bell: `<path d="M19 42h26l-3.5-5.2V28a9.5 9.5 0 0 0-19 0v8.8L19 42Z" fill="${pale}"/><path d="M19 42h26l-3.5-5.2V28a9.5 9.5 0 0 0-19 0v8.8L19 42Z"/><path d="M27 47c1.1 2.2 2.8 3.3 5 3.3s3.9-1.1 5-3.3" stroke="${teal}"/><path d="M32 14v3" stroke="${gold}"/>`,
  "calendar-days": `<rect x="13" y="17" width="38" height="34" rx="7" fill="${pale}"/><path d="M13 26h38M23 13v8m18-8v8"/><path d="M21 34h4m7 0h4m7 0h3M21 42h4m7 0h4" stroke="${teal}"/><circle cx="44" cy="42" r="2" fill="${gold}" stroke="none"/>`,
  check: `<path d="m16 33 10 10 22-23" stroke="${teal}" stroke-width="5"/><path d="m15 33 4 4" stroke="${gold}" stroke-width="2"/>`,
  "check-circle-2": `<circle cx="32" cy="32" r="20" fill="${pale}"/><circle cx="32" cy="32" r="20"/><path d="m22 32 7 7 14-15" stroke="${teal}" stroke-width="4"/><circle cx="45" cy="18" r="3" fill="${gold}" stroke="none"/>`,
  "chevron-down": `<path d="m19 26 13 13 13-13" stroke="${teal}" stroke-width="4"/><circle cx="32" cy="46" r="2.5" fill="${gold}" stroke="none"/>`,
  "chevron-left": `<path d="m37 18-14 14 14 14" stroke="${teal}" stroke-width="4"/><circle cx="18" cy="32" r="2.5" fill="${gold}" stroke="none"/>`,
  "chevron-right": `<path d="m27 18 14 14-14 14" stroke="${teal}" stroke-width="4"/><circle cx="46" cy="32" r="2.5" fill="${gold}" stroke="none"/>`,
  "clock-3": `<circle cx="32" cy="32" r="19" fill="${pale}"/><circle cx="32" cy="32" r="19"/><path d="M32 21v12l9 6" stroke="${teal}" stroke-width="3.5"/><path d="M32 12v3" stroke="${gold}"/>`,
  coffee: `<path d="M16 27h29v12a10 10 0 0 1-10 10h-9a10 10 0 0 1-10-10V27Z" fill="${pale}"/><path d="M45 30h3a6 6 0 0 1 0 12h-5"/><path d="M16 27h29v12a10 10 0 0 1-10 10h-9a10 10 0 0 1-10-10V27Z"/><path d="M23 20c-2-3 2-4 0-7m10 7c-2-3 2-4 0-7m10 7c-2-3 2-4 0-7" stroke="${teal}"/><path d="M22 52h26" stroke="${gold}"/>`,
  "door-open": `<path d="M17 49V18a4 4 0 0 1 4-4h20v35" fill="${bluePale}"/><path d="M17 49V18a4 4 0 0 1 4-4h20v35M11 51h42"/><path d="m41 19-12 3v25l12 2" fill="${pale}"/><circle cx="35" cy="35" r="1.8" fill="${gold}" stroke="none"/><path d="M20 19h15" stroke="${teal}"/>`,
  "file-clock": `<path d="M19 13h19l9 9v17" fill="${pale}"/><path d="M38 13v10h9M19 13h19l9 9v11M19 13v38h15"/><path d="M25 30h13m-13 7h9" stroke="${teal}"/><circle cx="43" cy="44" r="10" fill="#fff"/><circle cx="43" cy="44" r="10"/><path d="M43 38v6l4 2" stroke="${gold}"/>`,
  "layout-dashboard": `<rect x="13" y="14" width="18" height="17" rx="4" fill="${pale}"/><rect x="35" y="14" width="16" height="11" rx="4" fill="${bluePale}"/><rect x="35" y="29" width="16" height="21" rx="4" fill="${pale}"/><rect x="13" y="35" width="18" height="15" rx="4" fill="${bluePale}"/><path d="M13 14h18v17H13zm22 0h16v11H35zm0 15h16v21H35zM13 35h18v15H13z"/><path d="M19 21h6m-6 21h6m15-22h6m-6 15h6" stroke="${teal}"/>`,
  "log-out": `<path d="M28 14H18a4 4 0 0 0-4 4v28a4 4 0 0 0 4 4h10" fill="${bluePale}"/><path d="M28 14H18a4 4 0 0 0-4 4v28a4 4 0 0 0 4 4h10M27 32h24m-9-9 9 9-9 9"/><circle cx="20" cy="32" r="2.5" fill="${gold}" stroke="none"/><path d="M31 32h14" stroke="${teal}"/>`,
  "more-horizontal": `<circle cx="17" cy="32" r="4" fill="${teal}"/><circle cx="32" cy="32" r="4" fill="${gold}"/><circle cx="47" cy="32" r="4" fill="${ink}"/>`,
  plus: `<path d="M32 17v30M17 32h30" stroke="${teal}" stroke-width="4"/><circle cx="32" cy="32" r="21" stroke="${ink}"/><circle cx="47" cy="17" r="3" fill="${gold}" stroke="none"/>`,
  search: `<circle cx="28" cy="28" r="14" fill="${pale}"/><circle cx="28" cy="28" r="14"/><path d="m38 38 11 11" stroke="${teal}" stroke-width="4"/><circle cx="28" cy="28" r="6" stroke="${gold}"/>`,
  settings: `<circle cx="32" cy="32" r="17" fill="${pale}"/><path d="M32 12v5m0 30v5m20-20h-5m-30 0h-5m34-14-4 4M22 42l-4 4m28 0-4-4M22 22l-4-4"/><circle cx="32" cy="32" r="8" fill="#fff"/><circle cx="32" cy="32" r="8"/><circle cx="32" cy="32" r="3" fill="${gold}" stroke="none"/>`,
  "shield-check": `<path d="M32 12 49 19v12c0 11-7 18-17 23-10-5-17-12-17-23V19l17-7Z" fill="${pale}"/><path d="M32 12 49 19v12c0 11-7 18-17 23-10-5-17-12-17-23V19l17-7Z"/><path d="m24 32 6 6 12-13" stroke="${teal}" stroke-width="4"/><circle cx="44" cy="20" r="2" fill="${gold}" stroke="none"/>`,
  stethoscope: `<path d="M17 16v12a9 9 0 0 0 18 0V16m-22 0h8m10 0h8"/><path d="M35 28v8a10 10 0 0 0 20 0v-3" stroke="${teal}"/><circle cx="52" cy="29" r="4" fill="${gold}"/><circle cx="26" cy="39" r="3" fill="${pale}"/>`,
  "trash-2": `<path d="M17 20h30l-2 31H19l-2-31Z" fill="${pale}"/><path d="M14 18h36m-23 0v-5h10v5m-16 7 1 19m8-19v19m8-19-1 19"/><path d="M23 15h18" stroke="${gold}"/>`,
  users: `<circle cx="26" cy="24" r="8" fill="${pale}"/><path d="M12 48c1-8 6-13 14-13s13 5 14 13" fill="${pale}"/><circle cx="26" cy="24" r="8"/><path d="M12 48c1-8 6-13 14-13s13 5 14 13"/><path d="M41 18a7 7 0 0 1 0 13m2 6c5 2 8 6 9 11" stroke="${teal}"/><circle cx="44" cy="21" r="2" fill="${gold}" stroke="none"/>`,
  x: `<path d="m19 19 26 26M45 19 19 45" stroke="${ink}" stroke-width="4"/><circle cx="32" cy="32" r="21" stroke="${teal}"/><circle cx="47" cy="17" r="2.5" fill="${gold}" stroke="none"/>`,
  home: `<path d="m11 30 21-17 21 17" fill="${pale}"/><path d="m11 30 21-17 21 17M17 27v23h30V27"/><path d="M27 50V36h10v14" fill="#fff"/><path d="M22 33h6" stroke="${teal}"/><circle cx="44" cy="19" r="3" fill="${gold}" stroke="none"/>`,
};

const standalone = new Set(["arrow-right", "check", "check-circle-2", "chevron-down", "chevron-left", "chevron-right", "more-horizontal", "plus", "x"]);
const definitions = `<defs>
  <linearGradient id="tile" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fffefa"/><stop offset="1" stop-color="#f0f5ef"/></linearGradient>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#18394d" flood-opacity=".12"/></filter>
  <linearGradient id="teal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#269b90"/><stop offset="1" stop-color="#116c70"/></linearGradient>
</defs>
<g fill="none" stroke="${ink}" stroke-width="3.15" stroke-linecap="round" stroke-linejoin="round">`;
const tile = `<rect x="4.5" y="4.5" width="55" height="55" rx="17" fill="url(#tile)" stroke="#dce7e1" stroke-width="1.5" filter="url(#soft)"/>`;

await mkdir(outputDir, { recursive: true });
await Promise.all(Object.entries(icons).map(async ([name, shapes]) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64">${definitions}${standalone.has(name) ? "" : tile}${shapes}</g></svg>`;
  await sharp(Buffer.from(svg)).png().toFile(path.join(outputDir, `${name}.png`));
}));
console.log(`Generated ${Object.keys(icons).length} transparent Vezali PNG icons in ${outputDir}`);

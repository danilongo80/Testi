#!/usr/bin/env node
import { Innertube } from "youtubei.js";

const arg = process.argv[2];
if (!arg) {
  console.error("Usage: node scripts/yt-transcript.mjs <youtube-url-or-id> [lang]");
  console.error("Env: YT_TIMESTAMPS=1 to include [mm:ss] timestamps");
  process.exit(1);
}
const langArg = process.argv[3];

function extractId(input) {
  if (/^[\w-]{11}$/.test(input)) return input;
  try {
    const u = new URL(input);
    if (u.hostname === "youtu.be") return u.pathname.slice(1);
    if (u.searchParams.get("v")) return u.searchParams.get("v");
    const m = u.pathname.match(/\/(shorts|embed|live)\/([\w-]{11})/);
    if (m) return m[2];
  } catch {}
  return input;
}

const videoId = extractId(arg);

try {
  const yt = await Innertube.create({ retrieve_player: false });
  const info = await yt.getInfo(videoId);
  const transcriptData = await info.getTranscript();

  let segments = transcriptData?.transcript?.content?.body?.initial_segments ?? [];

  if (langArg) {
    const langs = transcriptData?.languages ?? [];
    const match = langs.find(
      (l) => l.toLowerCase().includes(langArg.toLowerCase())
    );
    if (match) {
      const alt = await transcriptData.selectLanguage(match);
      segments = alt?.transcript?.content?.body?.initial_segments ?? segments;
    } else {
      console.error(`Language "${langArg}" not found. Available: ${langs.join(", ")}`);
    }
  }

  const wantTimestamps = process.env.YT_TIMESTAMPS === "1";
  for (const seg of segments) {
    const text = seg.snippet?.text ?? "";
    if (!text) continue;
    if (wantTimestamps) {
      const ms = Number(seg.start_ms ?? 0);
      const s = Math.floor(ms / 1000);
      const mm = String(Math.floor(s / 60)).padStart(2, "0");
      const ss = String(s % 60).padStart(2, "0");
      console.log(`[${mm}:${ss}] ${text}`);
    } else {
      console.log(text);
    }
  }
} catch (err) {
  console.error("Error:", err?.message || err);
  process.exit(2);
}

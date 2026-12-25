
import { readFile, writeFile } from "node:fs/promises";

const API_KEY = process.env.YT_KEY;
const CHANNEL_ID = "UCG7cMFBM_zeZuaTgoNWj1Yg";

if (!API_KEY) throw new Error("Missing YT_KEY secret");

async function youtube(endpoint, params) {
  const url = new URL(
    "https://www.googleapis.com/youtube/v3/" + endpoint
  );

  for (const [key, value] of Object.entries({
    ...params,
    key: API_KEY
  })) {
    url.searchParams.set(key, value);
  }

  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(JSON.stringify(data.error || data));
  }

  return data;
}

const channel = await youtube("channels", {
  part: "contentDetails",
  id: CHANNEL_ID
});

const uploads =
  channel.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;

if (!uploads) throw new Error("Uploads playlist not found");

const playlist = await youtube("playlistItems", {
  part: "contentDetails",
  playlistId: uploads,
  maxResults: "12"
});

const ids = (playlist.items || [])
  .map(item => item.contentDetails?.videoId)
  .filter(Boolean);

let live = null;
let videos = [];

if (ids.length) {
  const details = await youtube("videos", {
    part: "snippet",
    id: ids.join(",")
  });

  const byId = new Map(
    (details.items || []).map(item => [item.id, item])
  );

  const ordered = ids
    .map(id => byId.get(id))
    .filter(Boolean);

  live = ordered.find(item =>
    item.snippet?.liveBroadcastContent === "live"
  )?.id || null;

  videos = ordered.slice(0, 4).map(item => ({
    id: item.id,
    title: item.snippet?.title || "ke9ine YouTube video"
  }));
}

let previous = {};

try {
  previous = JSON.parse(
    await readFile("videos.json", "utf8")
  );
} catch {}

const next = {
  ...previous,
  live,
  videos: videos.length ? videos : (previous.videos || [])
};

await writeFile(
  "videos.json",
  JSON.stringify(next, null, 2) + "\n"
);

console.log(live ? "LIVE: " + live : "Channel is offline");

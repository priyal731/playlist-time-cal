require("dotenv").config();
const express = require("express");
const axios = require("axios");

const app = express();

app.use(express.static("public"));

const API_KEY = process.env.YOUTUBE_API_KEY;

app.get("/playlist-time", async (req, res) => {

    const playlistId = req.query.id;

    try {

        // STEP 1: Get videos from playlist
        let videoIds = [];
let nextPageToken = null;

do {

    const playlistResponse = await axios.get(
        "https://www.googleapis.com/youtube/v3/playlistItems",
        {
            params: {
                part: "contentDetails",
                maxResults: 50,
                playlistId: playlistId,
                pageToken: nextPageToken,
                key: API_KEY
            }
        }
    );

    playlistResponse.data.items.forEach(item => {
        videoIds.push(item.contentDetails.videoId);
    });

    nextPageToken = playlistResponse.data.nextPageToken;

} while (nextPageToken);

      

        // STEP 2: Get video durations (50-50 batch me)

let totalSeconds = 0;

for (let i = 0; i < videoIds.length; i += 50) {

    const batchIds = videoIds.slice(i, i + 50).join(",");

    const videoResponse = await axios.get(
        "https://www.googleapis.com/youtube/v3/videos",
        {
            params: {
                part: "contentDetails",
                id: batchIds,
                key: API_KEY
            }
        }
    );

    videoResponse.data.items.forEach(video => {
        const duration = video.contentDetails.duration;
        totalSeconds += convertDuration(duration);
    });
}

// STEP 3: Get playlist details (for thumbnail)
const playlistDetails = await axios.get(
    "https://www.googleapis.com/youtube/v3/playlists",
    {
        params: {
            part: "snippet",
            id: playlistId,
            key: API_KEY
        }
    }
);

const thumbnailUrl =
    playlistDetails.data.items[0]?.snippet?.thumbnails?.high?.url || null;

        res.json({
    totalTime: formatTime(totalSeconds),
    totalSeconds: totalSeconds,
    totalVideos: videoIds.length,
    thumbnail: thumbnailUrl
});

    } catch (error) {
    console.log(error.response?.data || error.message);
    res.send("Error fetching playlist");
}
});

// Convert ISO duration → seconds
function convertDuration(duration) {

    const match = duration.match(/PT(\d+H)?(\d+M)?(\d+S)?/);

    const hours = match[1] ? parseInt(match[1]) : 0;
    const minutes = match[2] ? parseInt(match[2]) : 0;
    const seconds = match[3] ? parseInt(match[3]) : 0;

    return hours * 3600 + minutes * 60 + seconds;
}
// Seconds → HH:MM:SS
function formatTime(sec) {

    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;

    return `${h}h ${m}m ${s}s`;
}

app.listen(3000, () => {
    console.log("Server running at http://localhost:3000");
});
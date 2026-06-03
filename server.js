const express = require('express');
const cors = require('cors');
const play = require('play-dl');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs-extra');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

ffmpeg.setFfmpegPath(ffmpegPath);
app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
    res.setHeader("Content-Security-Policy", "script-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'");
    next();
});

app.use(express.static(path.join(__dirname)));
app.use('/downloads', express.static(path.join(__dirname, 'downloads')));
fs.ensureDirSync(path.join(__dirname, 'downloads'));

app.post('/convert', async (req, res) => {
    try {
        const { url, quality } = req.body;
        if (!url) return res.json({ success: false, message: "❌ Please paste a link" });

        const qualityMap = { "128": "128k", "256": "256k", "320": "320k" };
        const bitrate = qualityMap[quality] || "128k";

        const fileId = uuidv4();
        const outputPath = path.join(__dirname, 'downloads', `${fileId}.mp3`);

        const info = await play.video_info(url);
        let title = info.video_details.title.replace(/[<>:"/\\|?*]/g, '');
        if (title.length > 40) title = title.substring(0, 40);

        const stream = await play.stream(url, { quality: 2, discordPlayerCompatibility: true });

        ffmpeg(stream.stream)
            .audioBitrate(bitrate)
            .toFormat('mp3')
            .on('error', (err) => {
                if (!res.headersSent) res.json({ success: false, message: "❌ Failed: " + err.message });
            })
            .on('end', () => {
                res.json({ success: true, fileUrl: `/downloads/${fileId}.mp3`, fileName: `${title}.mp3` });
                setTimeout(() => fs.remove(outputPath).catch(()=>{}), 600000);
            })
            .save(outputPath);

    } catch (err) {
        res.json({ success: false, message: "❌ Error: " + err.message });
    }
});

app.listen(PORT, () => console.log("✅ ONLINE LIVE"));
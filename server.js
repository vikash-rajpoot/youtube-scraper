import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import fs from 'fs';

// Import routes
import scrapeRoutes from './routes/scrapeRoutes.js';
import videoRoutes from './routes/videoRoutes.js';
import jobRoutes from './routes/jobRoutes.js';
import statsRoutes from './routes/statsRoutes.js';

// ES Module equivalents for __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// ===== API Routes =====

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        message: 'YouTube Scraper API is running',
        timestamp: new Date().toISOString()
    });
});

// Serve video files
app.get('/api/videos/play/:filename', (req, res) => {
    try {
        const filename = req.params.filename;
        const filePath = path.join(__dirname, 'downloads', filename);

        // Security: prevent directory traversal
        if (!path.resolve(filePath).startsWith(path.resolve(path.join(__dirname, 'downloads')))) {
            return res.status(403).json({ error: 'Access denied' });
        }

        // Check if file exists
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: 'Video not found' });
        }

        const stat = fs.statSync(filePath);
        const fileSize = stat.size;
        const range = req.headers.range;

        if (range) {
            // Handle range requests for seeking
            const parts = range.replace(/bytes=/, "").split("-");
            const start = parseInt(parts[0], 10);
            const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

            res.writeHead(206, {
                'Content-Range': `bytes ${start}-${end}/${fileSize}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': end - start + 1,
                'Content-Type': 'video/mp4'
            });

            fs.createReadStream(filePath, { start, end }).pipe(res);
        } else {
            res.writeHead(200, {
                'Content-Length': fileSize,
                'Content-Type': 'video/mp4'
            });
            fs.createReadStream(filePath).pipe(res);
        }
    } catch (error) {
        console.error('Error streaming video:', error);
        res.status(500).json({ error: 'Error streaming video' });
    }
});

// Mount routes
app.use('/api/scrape', scrapeRoutes);
app.use('/api/videos', videoRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/stats', statsRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Something went wrong!' });
});
console.log(`📱 UI Dashboard: http://localhost:${PORT}`);
console.log(`📚 API Documentation:`);
console.log(`   - POST   /api/scrape/query            - Scrape by search query`);
console.log(`   - POST   /api/scrape/channel          - Scrape by channel name`);
console.log(`   - GET    /api/jobs                    - Get all jobs`);
console.log(`   - GET    /api/videos                  - Get all videos`);
console.log(`   - GET    /api/stats                   - Get statistics`);
console.log(`\n✨ Ready to accept requests!`);

// Start server
app.listen(PORT, () => {
    console.log(`🚀 YouTube Scraper API running on http://localhost:${PORT}`);
});

export default app;

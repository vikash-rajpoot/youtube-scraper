import {
    scrapeYouTubeSearch,
    scrapeYouTubeChannel,
    downloadVideo,
    buildSearchURL,
    buildChannelURL,
    parseViewCount,
    filterPopularVideos
} from '../scraperService.js';

// In-memory storage (shared across controllers)
const jobs = new Map();
const videos = new Map();
let jobIdCounter = 1;

// Export storage for other controllers
export { jobs, videos };
export const getNextJobId = () => jobIdCounter++;

// Scrape by search query
export const scrapeByQueryVideos = async (req, res) => {
    try {
        console.log("[POST] /api/scrape/query/videos - scrapeByQueryVideos called", { body: req.body });
        const { query, maxVideos = 10, filter = null } = req.body;

        if (!query) {
            return res.status(400).json({
                error: 'query is required',
                example: {
                    query: 'education',
                    maxVideos: 10,
                    filter: 'video' // optional: 'video', 'live', null
                }
            });
        }

        const searchURL = buildSearchURL(query, { filter });

        // Create a job ID for tracking
        const jobId = jobIdCounter++;

        jobs.set(jobId, {
            id: jobId,
            type: 'search-query',
            status: 'running',
            query,
            searchURL,
            maxVideos,
            filter,
            startedAt: new Date(),
            videosCompleted: 0,
            videosFailed: 0,
            totalVideos: 0
        });

        // Return job ID immediately
        res.json({
            message: 'Scraping job started for query',
            jobId,
            query,
            searchURL,
            maxVideos,
            statusUrl: `/api/jobs/${jobId}`
        });

        // Run scraping in background
        (async () => {
            try {
                const job = jobs.get(jobId);

                // Scrape search results
                const videoURLs = await scrapeYouTubeSearch(searchURL);
                const videosToDownload = videoURLs.slice(0, maxVideos);

                job.totalVideos = videosToDownload.length;
                job.videoURLs = videosToDownload;

                // Download videos one by one
                for (let i = 0; i < videosToDownload.length; i++) {
                    try {
                        const videoData = await downloadVideo(videosToDownload[i], i + 1, query);
                        if (videoData && videoData.videoId) {
                            videoData.type = 'query';
                            videos.set(videoData.videoId, videoData);
                        }
                        job.videosCompleted++;
                    } catch (error) {
                        console.error(`Failed to download video ${i + 1}:`, error.message);
                        job.videosFailed++;
                    }

                    // Add delay between downloads
                    if (i < videosToDownload.length - 1) {
                        const delay = parseInt(process.env.DOWNLOAD_DELAY_MS) || 3000;
                        await new Promise(resolve => setTimeout(resolve, delay));
                    }
                }

                job.status = 'completed';
                job.completedAt = new Date();

            } catch (error) {
                const job = jobs.get(jobId);
                if (job) {
                    job.status = 'failed';
                    job.error = error.message;
                    job.completedAt = new Date();
                }
            }
        })();

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Scrape by channel name
export const scrapeByChannel = async (req, res) => {
    try {
        console.log("[POST] /api/scrape/channel - scrapeByChannel called", { body: req.body });
        const { channel, maxVideos = 10, minViewCount = 500000, onlyPopular = true } = req.body;

        if (!channel) {
            return res.status(400).json({
                error: 'channel is required',
                example: {
                    channel: '@BoltaKitchenOfficial',
                    maxVideos: 10,
                    minViewCount: 500000,
                    onlyPopular: true
                },
                note: 'You can use @username, channel ID (UC...), or username'
            });
        }

        // Use 'popular' tab when onlyPopular is true to get videos sorted by popularity
        const tab = onlyPopular ? 'popular' : 'videos';
        const channelURL = buildChannelURL(channel, tab);

        // Create a job ID for tracking
        const jobId = jobIdCounter++;

        jobs.set(jobId, {
            id: jobId,
            type: 'channel',
            status: 'running',
            channel,
            channelURL,
            maxVideos,
            minViewCount,
            onlyPopular,
            startedAt: new Date(),
            videosCompleted: 0,
            videosFailed: 0,
            totalVideos: 0,
            populerVideosFound: 0
        });

        // Return job ID immediately
        res.json({
            message: 'Scraping job started for channel',
            jobId,
            channel,
            channelURL,
            maxVideos,
            minViewCount,
            onlyPopular,
            tab,
            statusUrl: `/api/jobs/${jobId}`
        });

        // Run scraping in background
        (async () => {
            try {
                const job = jobs.get(jobId);

                console.log(`\n📺 Scraping channel: ${channel}`);
                console.log(`📍 Using ${tab} tab: ${channelURL}`);

                // Scrape channel videos with metadata
                const videoDataArray = await scrapeYouTubeChannel(channelURL, true);

                let videosToDownload = videoDataArray.map(v => v.url);
                let popularCount = videoDataArray.length;

                // Filter by view count if requested (additional filter on top of popular tab)
                if (onlyPopular && videoDataArray.length > 0 && minViewCount > 0) {
                    const popularVideos = await filterPopularVideos(videoDataArray, minViewCount);
                    videosToDownload = popularVideos.map(v => v.url);
                    popularCount = videosToDownload.length;
                }

                // Limit to maxVideos
                videosToDownload = videosToDownload.slice(0, maxVideos);

                job.totalVideos = videosToDownload.length;
                job.populerVideosFound = popularCount;
                job.videoURLs = videosToDownload;

                console.log(`\n📥 Starting download of ${videosToDownload.length} videos from channel ${channel}...`);

                // Download videos one by one
                for (let i = 0; i < videosToDownload.length; i++) {
                    try {
                        const videoData = await downloadVideo(videosToDownload[i], i + 1, `channel:${channel}`);
                        if (videoData && videoData.videoId) {
                            videoData.type = 'channel';
                            videoData.isPopular = onlyPopular;
                            videos.set(videoData.videoId, videoData);
                        }
                        job.videosCompleted++;
                    } catch (error) {
                        console.error(`Failed to download video ${i + 1}:`, error.message);
                        job.videosFailed++;
                    }

                    // Add delay between downloads
                    if (i < videosToDownload.length - 1) {
                        const delay = parseInt(process.env.DOWNLOAD_DELAY_MS) || 3000;
                        await new Promise(resolve => setTimeout(resolve, delay));
                    }
                }

                job.status = 'completed';
                job.completedAt = new Date();
                console.log(`\n✅ Channel scraping completed! Downloaded ${job.videosCompleted} videos.`);

            } catch (error) {
                const job = jobs.get(jobId);
                if (job) {
                    job.status = 'failed';
                    job.error = error.message;
                    job.completedAt = new Date();
                }
                console.error('Channel scraping error:', error.message);
            }
        })();

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Scrape by URL (legacy)
export const scrapeByURL = async (req, res) => {
    try {
        const { searchURL, maxVideos = 10, searchQuery } = req.body;

        if (!searchURL) {
            return res.status(400).json({
                error: 'searchURL is required',
                example: {
                    searchURL: 'https://www.youtube.com/results?search_query=education',
                    maxVideos: 10
                },
                note: 'For easier usage, use /api/scrape/query or /api/scrape/channel instead'
            });
        }

        // Create a job ID for tracking
        const jobId = jobIdCounter++;
        const extractedQuery = searchQuery || new URLSearchParams(searchURL.split('?')[1]).get('search_query') || 'unknown';

        jobs.set(jobId, {
            id: jobId,
            type: 'url',
            status: 'running',
            searchURL,
            maxVideos,
            searchQuery: extractedQuery,
            startedAt: new Date(),
            videosCompleted: 0,
            videosFailed: 0,
            totalVideos: 0
        });

        // Return job ID immediately
        res.json({
            message: 'Scraping job started',
            jobId,
            searchURL,
            maxVideos,
            statusUrl: `/api/jobs/${jobId}`
        });

        // Run scraping in background
        (async () => {
            try {
                const job = jobs.get(jobId);

                // Scrape search results
                const videoURLs = await scrapeYouTubeSearch(searchURL);
                const videosToDownload = videoURLs.slice(0, maxVideos);

                job.totalVideos = videosToDownload.length;
                job.videoURLs = videosToDownload;

                // Download videos one by one
                for (let i = 0; i < videosToDownload.length; i++) {
                    try {
                        const videoData = await downloadVideo(videosToDownload[i], i + 1, job.searchQuery);
                        if (videoData && videoData.videoId) {
                            videoData.type = 'url';
                            videos.set(videoData.videoId, videoData);
                        }
                        job.videosCompleted++;
                    } catch (error) {
                        console.error(`Failed to download video ${i + 1}:`, error.message);
                        job.videosFailed++;
                    }

                    // Add delay between downloads
                    if (i < videosToDownload.length - 1) {
                        const delay = parseInt(process.env.DOWNLOAD_DELAY_MS) || 3000;
                        await new Promise(resolve => setTimeout(resolve, delay));
                    }
                }

                job.status = 'completed';
                job.completedAt = new Date();

            } catch (error) {
                const job = jobs.get(jobId);
                if (job) {
                    job.status = 'failed';
                    job.error = error.message;
                    job.completedAt = new Date();
                }
            }
        })();

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const scrapeByQueryReels = async (req, res) => {
    res.status(501).json({ error: 'Scraping YouTube Shorts/Reels is not implemented yet' });
}
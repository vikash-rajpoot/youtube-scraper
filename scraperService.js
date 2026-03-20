import ytdl from '@distube/ytdl-core';
import { exec } from 'child_process';
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const execPromise = promisify(exec);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

// Function to download using system yt-dlp (fallback method)
async function downloadWithYtDlp(url, outputPath, prefix = '') {
    console.log(`${prefix}Using system yt-dlp...`);

    try {
        const command = `yt-dlp -f "best[ext=mp4]/best" --no-playlist -o "${outputPath}" "${url}"`;
        const { stdout, stderr } = await execPromise(command, { timeout: 300000 });

        if (stdout) console.log(stdout);

        console.log(`\n${prefix}✓ Download completed successfully!`);
        console.log(`${prefix}File saved: ${outputPath}\n`);
        return true;
    } catch (error) {
        console.error(`${prefix}yt-dlp error:`, error.message);
        return false;
    }
}

// Function to save/update video in memory (placeholder - can be extended)
async function saveVideoInfo(url, info, searchQuery, searchPosition, status = 'pending', downloadPath = null, error = null) {
    try {
        const videoId = info?.videoDetails?.videoId || url.match(/[?&]v=([^&]+)/)?.[1];

        // Generate direct YouTube thumbnail URL - more reliable than using thumbnails array
        const thumbnailUrl = videoId ? `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg` : '';

        const videoData = {
            videoId,
            url,
            title: info?.videoDetails?.title || 'Unknown',
            description: info?.videoDetails?.description || '',
            duration: parseInt(info?.videoDetails?.lengthSeconds) || 0,
            viewCount: parseInt(info?.videoDetails?.viewCount) || 0,
            likes: parseInt(info?.videoDetails?.likes) || 0,
            channel: {
                name: info?.videoDetails?.author?.name || info?.videoDetails?.ownerChannelName || 'Unknown',
                id: info?.videoDetails?.channelId || '',
                url: info?.videoDetails?.author?.channel_url || '',
                subscriberCount: info?.videoDetails?.author?.subscriber_count || 0
            },
            searchQuery,
            searchPosition,
            position: searchPosition, // For UI display
            downloadStatus: status,
            downloadPath,
            downloadError: error,
            category: info?.videoDetails?.category || 'Unknown',
            tags: info?.videoDetails?.keywords || [],
            thumbnail: thumbnailUrl,
            publishedAt: info?.videoDetails?.publishDate ? new Date(info.videoDetails.publishDate) : null,
            isLive: info?.videoDetails?.isLiveContent || false,
            ageRestricted: info?.videoDetails?.age_restricted || false,
            createdAt: new Date()
        };

        if (status === 'completed') {
            videoData.downloadedAt = new Date();

            if (downloadPath && fs.existsSync(downloadPath)) {
                const stats = fs.statSync(downloadPath);
                videoData.fileSize = stats.size;
            }
        }

        console.log(`${status === 'completed' ? '✓' : 'ℹ'} Video info: ${videoData.title}`);
        return videoData;
    } catch (error) {
        console.error('Error processing video info:', error.message);
        return null;
    }
}

// Function to download YouTube video
async function downloadVideo(url, index = null, searchQuery = '') {
    let videoInfo = null;

    try {
        const prefix = index !== null ? `[${index}] ` : '';
        console.log(`${prefix}Fetching video info...`);

        videoInfo = await ytdl.getInfo(url);

        // Save initial video info
        await saveVideoInfo(url, videoInfo, searchQuery, index, 'downloading', null, null);

        // Create main downloads directory if it doesn't exist
        const downloadsDir = path.join(__dirname, 'downloads');
        if (!fs.existsSync(downloadsDir)) {
            fs.mkdirSync(downloadsDir, { recursive: true });
        }

        // Create subfolder based on searchQuery/channel
        const sanitizeFolderName = (name) => {
            return name
                .toLowerCase()
                .replace(/[^a-z0-9]/gi, '_')
                .replace(/_+/g, '_')
                .replace(/^_|_$/g, '')
                .substring(0, 50);
        };

        const folderName = searchQuery ? sanitizeFolderName(searchQuery) : 'imported';
        const subfolder = path.join(downloadsDir, folderName);

        if (!fs.existsSync(subfolder)) {
            fs.mkdirSync(subfolder, { recursive: true });
        }

        console.log(`${prefix}Title: ${videoInfo.videoDetails.title}`);
        console.log(`${prefix}Duration: ${videoInfo.videoDetails.lengthSeconds} seconds`);

        const fileName = index !== null ? `${index}_video.mp4` : `${Date.now()}_video.mp4`;
        const outputPath = path.join(subfolder, fileName);

        console.log(`${prefix}Downloading to: ${outputPath}`);

        const formats = ytdl.filterFormats(videoInfo.formats, 'videoandaudio');
        if (formats.length === 0) {
            console.log(`${prefix}No combined formats available, trying video-only...`);
            const videoFormats = ytdl.filterFormats(videoInfo.formats, 'videoonly');
            if (videoFormats.length === 0) {
                throw new Error('No downloadable formats found');
            }
        }

        const writeStream = fs.createWriteStream(outputPath);

        const videoStream = ytdl(url, {
            quality: 'highestvideo',
            filter: format => format.container === 'mp4',
            requestOptions: {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'Accept-Language': 'en-US,en;q=0.9',
                }
            }
        });

        videoStream.on('progress', (chunkLength, downloaded, total) => {
            const percent = (downloaded / total * 100).toFixed(2);
            process.stdout.write(`\r${prefix}Download progress: ${percent}% (${(downloaded / 1024 / 1024).toFixed(2)} MB / ${(total / 1024 / 1024).toFixed(2)} MB)`);
        });

        videoStream.pipe(writeStream);

        return new Promise((resolve, reject) => {
            writeStream.on('finish', async () => {
                console.log(`\n${prefix}✓ Download completed successfully!`);
                console.log(`${prefix}File saved: ${outputPath}\n`);
                const videoData = await saveVideoInfo(url, videoInfo, searchQuery, index, 'completed', outputPath, null);
                resolve(videoData);
            });

            writeStream.on('error', async (err) => {
                console.error(`\n${prefix}✗ Error writing file:`, err.message);
                await saveVideoInfo(url, videoInfo, searchQuery, index, 'failed', null, err.message);
                reject(err);
            });

            videoStream.on('error', async (err) => {
                console.error(`\n${prefix}✗ Error downloading video:`, err.message);
                await saveVideoInfo(url, videoInfo, searchQuery, index, 'failed', null, err.message);
                reject(err);
            });
        });

    } catch (error) {
        const prefix = index !== null ? `[${index}] ` : '';
        console.error(`${prefix}ytdl-core error:`, error.message);

        const sanitizeFolderName = (name) => {
            return name
                .toLowerCase()
                .replace(/[^a-z0-9]/gi, '_')
                .replace(/_+/g, '_')
                .replace(/^_|_$/g, '')
                .substring(0, 50);
        };

        const downloadsDir = path.join(__dirname, 'downloads');
        const folderName = searchQuery ? sanitizeFolderName(searchQuery) : 'imported';
        const subfolder = path.join(downloadsDir, folderName);

        if (!fs.existsSync(subfolder)) {
            fs.mkdirSync(subfolder, { recursive: true });
        }

        const fileName = index !== null ? `${index}_video.mp4` : `${Date.now()}_video.mp4`;
        const outputPath = path.join(subfolder, fileName);

        console.log(`${prefix}Trying fallback download method...`);
        const success = await downloadWithYtDlp(url, outputPath, prefix);

        if (!success) {
            await saveVideoInfo(url, videoInfo, searchQuery, index, 'failed', null, 'All download methods failed');
            throw new Error('All download methods failed');
        } else {
            const videoData = await saveVideoInfo(url, videoInfo, searchQuery, index, 'completed', outputPath, null);
            return videoData;
        }
    }
}

// Function to scrape YouTube search results and get video URLs
async function scrapeYouTubeSearch(searchURL) {
    console.log('Launching browser to scrape search results...');

    const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    try {
        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

        console.log('Navigating to search results page...');
        await page.goto(searchURL, { waitUntil: 'networkidle2', timeout: 60000 });

        console.log('Waiting for video content to load...');
        await page.waitForFunction(() => {
            return document.querySelectorAll('a#video-title, a.yt-simple-endpoint[href*="/watch"]').length > 0;
        }, { timeout: 15000 });

        console.log('Scrolling to load more videos...');
        for (let i = 0; i < 3; i++) {
            await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
            await new Promise(resolve => setTimeout(resolve, 2000));
        }

        const videoURLs = await page.evaluate(() => {
            const urls = new Set();

            const addUrl = (href) => {
                if (!href || !href.includes('/watch?v=')) return;
                let url = href.split('&')[0];
                if (url.startsWith('https://')) {
                    urls.add(url);
                } else if (url.startsWith('/')) {
                    urls.add('https://www.youtube.com' + url);
                }
            };

            document.querySelectorAll('ytd-video-renderer a#video-title').forEach(el => {
                addUrl(el.getAttribute('href'));
            });

            document.querySelectorAll('ytd-rich-item-renderer a#video-title-link').forEach(el => {
                addUrl(el.getAttribute('href'));
            });

            document.querySelectorAll('a#video-title').forEach(el => {
                addUrl(el.getAttribute('href'));
            });

            document.querySelectorAll('a#thumbnail[href*="/watch?v="]').forEach(el => {
                addUrl(el.getAttribute('href'));
            });

            document.querySelectorAll('a[href*="/watch?v="]').forEach(el => {
                const href = el.getAttribute('href');
                if (href && !href.includes('&list=')) {
                    addUrl(href);
                }
            });

            return Array.from(urls);
        });

        console.log(`Found ${videoURLs.length} videos in search results\n`);

        console.log('First few videos:');
        videoURLs.slice(0, 3).forEach((url, i) => {
            console.log(`  ${i + 1}. ${url}`);
        });
        console.log('');

        return videoURLs;

    } catch (error) {
        console.error('Error scraping search results:', error.message);
        throw error;
    } finally {
        await browser.close();
    }
}

// Function to download all videos from search results
async function downloadSearchResults(searchURL, maxVideos = 10) {
    try {
        console.log('=== YouTube Video Downloader ===');
        console.log(`Search URL: ${searchURL}\n`);

        const searchQuery = new URLSearchParams(searchURL.split('?')[1]).get('search_query') || 'unknown';
        console.log(`Search Query: ${searchQuery}\n`);

        const videoURLs = await scrapeYouTubeSearch(searchURL);

        if (videoURLs.length === 0) {
            console.log('No videos found in search results');
            return;
        }

        const videosToDownload = videoURLs.slice(0, maxVideos);
        console.log(`Downloading ${videosToDownload.length} out of ${videoURLs.length} videos...\n`);

        for (let i = 0; i < videosToDownload.length; i++) {
            console.log(`\n--- Downloading video ${i + 1} of ${videosToDownload.length} ---`);
            try {
                await downloadVideo(videosToDownload[i], i + 1, searchQuery);
            } catch (error) {
                console.error(`Failed to download video ${i + 1}:`, error.message);
                console.log('Continuing with next video...\n');
            }

            if (i < videosToDownload.length - 1) {
                const delay = parseInt(process.env.DOWNLOAD_DELAY_MS) || 3000;
                console.log(`Waiting ${delay / 1000} seconds before next download...`);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }

        console.log('\n=== All downloads completed! ===\n');

    } catch (error) {
        console.error('Error in downloadSearchResults:', error.message);
    }
}

// Helper function to build YouTube search URL from query
function buildSearchURL(query, options = {}) {
    const { filter = null, sortBy = null } = options;
    let url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;

    // Add filters (e.g., 'video', 'channel', 'playlist')
    // For live videos: sp=CAASAhAJ
    // For videos only: sp=EgIQAQ%253D%253D
    if (filter === 'live') {
        url += '&sp=CAASAhAJ';
    } else if (filter === 'video') {
        url += '&sp=EgIQAQ%253D%253D';
    }

    return url;
}

// Helper function to build YouTube channel URL
// tab options: 'videos' (default), 'popular' (sorted by popularity)
function buildChannelURL(channelIdentifier, tab = 'videos') {
    let baseUrl;

    // Support both channel handles (@username) and channel IDs
    if (channelIdentifier.startsWith('@')) {
        baseUrl = `https://www.youtube.com/${channelIdentifier}/videos`;
    } else if (channelIdentifier.startsWith('UC')) {
        baseUrl = `https://www.youtube.com/channel/${channelIdentifier}/videos`;
    } else {
        // Assume it's a username/handle without @
        baseUrl = `https://www.youtube.com/@${channelIdentifier}/videos`;
    }

    // Add sort parameter for popular videos
    if (tab === 'popular') {
        return `${baseUrl}?view=0&sort=p&flow=grid`;
    }

    return baseUrl;
}

// Helper function to parse view count string to number
function parseViewCount(viewStr) {
    if (!viewStr) return 0;

    const str = viewStr.toLowerCase().trim();

    // Handle "No views" or "0 views"
    if (str.includes('no view')) return 0;

    // Extract number and suffix (K, M, B)
    const match = str.match(/(\d+(?:\.\d+)?)\s*([kmb])?/i);
    if (!match) return 0;

    let num = parseFloat(match[1]);
    const suffix = match[2]?.toLowerCase();

    switch (suffix) {
        case 'k': return num * 1000;
        case 'm': return num * 1000000;
        case 'b': return num * 1000000000;
        default: return Math.floor(num);
    }
}

// Function to scrape channel videos using yt-dlp (more reliable)
async function scrapeYouTubeChannelWithYtDlp(channelURL) {
    console.log('Using yt-dlp to scrape channel videos...');
    console.log('Channel URL:', channelURL);

    try {
        // Use yt-dlp to get video IDs from channel
        const command = `yt-dlp --flat-playlist -j "${channelURL}" | jq -r '.id' 2>/dev/null | head -100`;
        const { stdout, stderr } = await execPromise(command, { timeout: 120000, maxBuffer: 10 * 1024 * 1024 });

        if (stderr && !stderr.includes('WARNING')) {
            console.warn('yt-dlp warning:', stderr);
        }

        const videoIds = stdout
            .split('\n')
            .filter(id => id && id.includes('http') === false)
            .map(id => id.trim())
            .filter(id => id.length > 0);

        console.log(`Found ${videoIds.length} video IDs\n`);

        const videoURLs = videoIds.map(id => `https://www.youtube.com/watch?v=${id}`);

        console.log('First few videos:');
        videoURLs.slice(0, 3).forEach((url, i) => {
            console.log(`  ${i + 1}. ${url}`);
        });
        console.log('');

        return videoURLs;
    } catch (error) {
        console.error('yt-dlp error:', error.message);
        console.log('Falling back to Puppeteer scraping...');
        // Fall back to Puppeteer if yt-dlp fails
        return await scrapeYouTubeChannelWithPuppeteer(channelURL, false);
    }
}

// Renamed original function
async function scrapeYouTubeChannelWithPuppeteer(channelURL, includeMetadata = false) {
    console.log('Launching browser to scrape channel videos...');

    const browser = await puppeteer.launch({
        headless: 'new',
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-web-resources']
    });

    try {
        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        await page.setViewport({ width: 1280, height: 720 });

        console.log('Navigating to channel page:', channelURL);
        try {
            await page.goto(channelURL, { waitUntil: 'networkidle2', timeout: 120000 });
        } catch (err) {
            console.log('Page load timeout, continuing anyway...');
        }

        console.log('Waiting for video content to load...');
        let foundVideos = false;

        try {
            // Wait for any video-related elements (both videos and shorts)
            await page.waitForSelector('a[href*="/watch?v="], a[href*="/shorts/"]', { timeout: 15000 }).catch(() => { });
            foundVideos = true;
        } catch (err) {
            console.log('Video elements not found immediately, scrolling to load...');
        }

        console.log('Scrolling to load more videos...');
        for (let i = 0; i < 8; i++) {
            await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
            await new Promise(resolve => setTimeout(resolve, 1500));

            // Check if videos/shorts are loading
            const videoCount = await page.evaluate(() => {
                const watchLinks = document.querySelectorAll('a[href*="/watch?v="]').length;
                const shortsLinks = document.querySelectorAll('a[href*="/shorts/"]').length;
                return { watchLinks, shortsLinks, total: watchLinks + shortsLinks };
            });
            console.log(`  Scroll ${i + 1}: Found ${videoCount.watchLinks} videos, ${videoCount.shortsLinks} shorts`);

            if (videoCount.total > 0) foundVideos = true;
        }

        console.log('Extracting video URLs from page...');

        const videoData = await page.evaluate(() => {
            const videos = [];
            const urlSet = new Set();

            const addVideo = (href, title = '', viewStr = '', isShort = false) => {
                if (!href) return;

                // Handle both regular videos and shorts
                const isVideoLink = href.includes('/watch?v=');
                const isShortLink = href.includes('/shorts/');

                if (!isVideoLink && !isShortLink) return;

                // Extract video URL, removing list parameters
                let url = href.split('&list=')[0];

                if (!url.startsWith('http')) {
                    url = 'https://www.youtube.com' + url;
                }

                if (!urlSet.has(url)) {
                    urlSet.add(url);
                    videos.push({ url, title, viewStr, isShort: isShortLink });
                }
            };

            // Scrape regular videos
            document.querySelectorAll('a[href*="/watch?v="]').forEach(link => {
                const href = link.getAttribute('href');
                let title = link.getAttribute('title') || link.textContent.trim() || '';

                // Get view count from nearby elements
                let viewStr = '';
                const parent = link.closest('ytd-rich-item-renderer, ytd-grid-video-renderer, a');
                if (parent) {
                    const metaLine = parent.querySelector('#metadata-line');
                    if (metaLine) {
                        const spans = metaLine.querySelectorAll('span');
                        if (spans.length > 0) {
                            viewStr = spans[0].textContent.trim();
                        }
                    }
                }

                addVideo(href, title, viewStr, false);
            });

            // Scrape shorts
            document.querySelectorAll('ytd-rich-item-renderer, ytm-shorts-lockup-view-model-v2').forEach(renderer => {
                const link = renderer.querySelector('a[href*="/shorts/"]');
                if (link) {
                    const href = link.getAttribute('href');
                    const title = link.getAttribute('title') ||
                        renderer.querySelector('h3 a')?.getAttribute('title') ||
                        renderer.querySelector('h3 span')?.textContent?.trim() || '';

                    // Try to get view count for shorts
                    let viewStr = '';
                    const viewElement = renderer.querySelector('.shortsLockupViewModelHostMetadataSubhead, span[aria-label*="views"]');
                    if (viewElement) {
                        viewStr = viewElement.textContent.trim();
                    }

                    addVideo(href, title, viewStr, true);
                }
            });

            return videos;
        });

        console.log(`\n✓ Found ${videoData.length} videos/shorts in channel\n`);

        if (videoData.length === 0) {
            console.log('⚠️  No videos found! This might mean:');
            console.log('   - Channel doesn\'t exist or is private');
            console.log('   - YouTube blocked the scraper');
            console.log('   - Videos haven\'t loaded properly');
        }

        if (includeMetadata && videoData.length > 0) {
            const videosCount = videoData.filter(v => !v.isShort).length;
            const shortsCount = videoData.filter(v => v.isShort).length;
            console.log(`Content breakdown: ${videosCount} videos, ${shortsCount} shorts`);
            console.log('Sample content:');
            videoData.slice(0, Math.min(5, videoData.length)).forEach((video, i) => {
                const type = video.isShort ? '📱 Short' : '🎬 Video';
                console.log(`  ${i + 1}. ${type}: ${video.title.substring(0, 50)} | Views: ${video.viewStr}`);
            });
        } else if (videoData.length > 0) {
            console.log('First few items:');
            videoData.slice(0, Math.min(3, videoData.length)).forEach((video, i) => {
                console.log(`  ${i + 1}. ${video.url}`);
            });
        }
        console.log('');

        if (includeMetadata) {
            return videoData;
        } else {
            return videoData.map(v => v.url);
        }

    } catch (error) {
        console.error('Error scraping channel:', error.message);
        throw error;
    } finally {
        await browser.close();
    }
}

// New wrapper function that tries yt-dlp first, then falls back to Puppeteer
// Function to scrape YouTube channel videos with metadata
async function scrapeYouTubeChannel(channelURL, includeMetadata = false) {
    console.log('\n📺 Starting channel scraping...');
    console.log('Channel URL:', channelURL);
    console.log(`Metadata extraction: ${includeMetadata ? 'enabled' : 'disabled'}\n`);

    // Check if URL has sort parameters (popular tab) - skip yt-dlp as it doesn't support sort params
    const hasPopularSort = channelURL.includes('sort=p');

    if (!hasPopularSort) {
        try {
            // Try yt-dlp first (more reliable for standard videos tab)
            console.log('🔍 Attempting to use yt-dlp for scraping...');
            const videoURLs = await scrapeYouTubeChannelWithYtDlp(channelURL);

            if (videoURLs && videoURLs.length > 0) {
                console.log(`✅ Successfully scraped ${videoURLs.length} videos using yt-dlp`);
                return includeMetadata ?
                    videoURLs.map(url => ({ url, title: '', viewStr: '' })) :
                    videoURLs;
            }
        } catch (error) {
            console.log('yt-dlp failed, error:', error.message);
        }
    } else {
        console.log('📊 Popular tab detected - using Puppeteer for proper sorting...');
    }

    // Fall back to Puppeteer (or use directly for popular tab)
    console.log('Falling back to Puppeteer...\n');
    return await scrapeYouTubeChannelWithPuppeteer(channelURL, includeMetadata);
}

// Function to filter videos by popularity (view count)
async function filterPopularVideos(videoDataArray, minViewCount = 500000) {
    console.log(`\nFiltering videos with minimum ${minViewCount.toLocaleString()} views...`);

    const popularVideos = videoDataArray.filter(video => {
        const viewCount = parseViewCount(video.viewStr);
        return viewCount >= minViewCount;
    });

    console.log(`Found ${popularVideos.length} popular videos out of ${videoDataArray.length}\n`);

    popularVideos.forEach((video, i) => {
        const viewCount = parseViewCount(video.viewStr);
        console.log(`  ${i + 1}. ${video.title.substring(0, 60)} | ${viewCount.toLocaleString()} views`);
    });
    console.log('');

    return popularVideos;
}

export {
    downloadVideo,
    scrapeYouTubeSearch,
    scrapeYouTubeChannel,
    downloadSearchResults,
    saveVideoInfo,
    downloadWithYtDlp,
    buildSearchURL,
    buildChannelURL,
    parseViewCount,
    filterPopularVideos
};
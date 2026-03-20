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

// MongoDB - NOTE: These files don't exist in current structure
// const connectDB = require('./config/database');
// const Video = require('./models/Video');

// YouTube video URL
const searchURL = 'https://www.youtube.com/results?search_query=education&sp=CAASAhAJ';

// Function to download using system yt-dlp (fallback method)
async function downloadWithYtDlp(url, outputPath, prefix = '') {
    console.log(`${prefix}Using system yt-dlp...`);

    try {
        // Use system yt-dlp instead of npm package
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

// Function to save/update video in database
async function saveVideoToDB(url, info, searchQuery, searchPosition, status = 'pending', downloadPath = null, error = null) {
    try {
        const videoId = info?.videoDetails?.videoId || url.match(/[?&]v=([^&]+)/)?.[1];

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
            searchURL,
            searchPosition,
            downloadStatus: status,
            downloadPath,
            downloadError: error,
            category: info?.videoDetails?.category || 'Unknown',
            tags: info?.videoDetails?.keywords || [],
            thumbnail: info?.videoDetails?.thumbnails?.[0]?.url || '',
            publishedAt: info?.videoDetails?.publishDate ? new Date(info.videoDetails.publishDate) : null,
            isLive: info?.videoDetails?.isLiveContent || false,
            ageRestricted: info?.videoDetails?.age_restricted || false,
        };

        if (status === 'completed') {
            videoData.downloadedAt = new Date();

            // Get file size if file exists
            if (downloadPath && fs.existsSync(downloadPath)) {
                const stats = fs.statSync(downloadPath);
                videoData.fileSize = stats.size;
            }
        }

        // Upsert: update if exists, insert if not
        const video = await Video.findOneAndUpdate(
            { videoId },
            videoData,
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        console.log(`${status === 'completed' ? '✓' : 'ℹ'} Video saved to database: ${videoData.title}`);
        return video;
    } catch (error) {
        console.error('Error saving to database:', error.message);
        return null;
    }
}

// Function to download YouTube video
async function downloadVideo(url, index = null, searchQuery = '') {
    let videoInfo = null;

    try {
        const prefix = index !== null ? `[${index}] ` : '';
        console.log(`${prefix}Fetching video info...`);

        // Get video info first
        videoInfo = await ytdl.getInfo(url);

        // Save to DB with downloading status
        await saveVideoToDB(url, videoInfo, searchQuery, index, 'downloading', null, null);

        // Create downloads directory if it doesn't exist
        if (!fs.existsSync(path.join(__dirname, 'downloads'))) {
            fs.mkdirSync(path.join(__dirname, 'downloads'));
        }

        console.log(`${prefix}Title: ${videoInfo.videoDetails.title}`);
        console.log(`${prefix}Duration: ${videoInfo.videoDetails.lengthSeconds} seconds`);

        const fileName = index !== null ? `${index}_video.mp4` : 'video.mp4';
        const outputPath = path.join(__dirname, 'downloads', fileName);

        console.log(`${prefix}Downloading to: ${outputPath}`);

        // Check available formats
        const formats = ytdl.filterFormats(videoInfo.formats, 'videoandaudio');
        if (formats.length === 0) {
            console.log(`${prefix}No combined formats available, trying video-only...`);
            const videoFormats = ytdl.filterFormats(videoInfo.formats, 'videoonly');
            if (videoFormats.length === 0) {
                throw new Error('No downloadable formats found');
            }
        }

        // Create write stream
        const writeStream = fs.createWriteStream(outputPath);

        // Download video with improved options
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

        // Track download progress
        videoStream.on('progress', (chunkLength, downloaded, total) => {
            const percent = (downloaded / total * 100).toFixed(2);
            process.stdout.write(`\r${prefix}Download progress: ${percent}% (${(downloaded / 1024 / 1024).toFixed(2)} MB / ${(total / 1024 / 1024).toFixed(2)} MB)`);
        });

        // Pipe the video stream to the file
        videoStream.pipe(writeStream);

        // Return a promise that resolves when download completes
        return new Promise((resolve, reject) => {
            writeStream.on('finish', async () => {
                console.log(`\n${prefix}✓ Download completed successfully!`);
                console.log(`${prefix}File saved: ${outputPath}\n`);

                // Update database with completed status
                await saveVideoToDB(url, videoInfo, searchQuery, index, 'completed', outputPath, null);
                resolve();
            });

            writeStream.on('error', async (err) => {
                console.error(`\n${prefix}✗ Error writing file:`, err.message);

                // Update database with failed status
                await saveVideoToDB(url, videoInfo, searchQuery, index, 'failed', null, err.message);
                reject(err);
            });

            videoStream.on('error', async (err) => {
                console.error(`\n${prefix}✗ Error downloading video:`, err.message);

                // Update database with failed status
                await saveVideoToDB(url, videoInfo, searchQuery, index, 'failed', null, err.message);
                reject(err);
            });
        });

    } catch (error) {
        const prefix = index !== null ? `[${index}] ` : '';
        console.error(`${prefix}ytdl-core error:`, error.message);

        // Try fallback method with yt-dlp
        const fileName = index !== null ? `${index}_video.mp4` : 'video.mp4';
        const outputPath = path.join(__dirname, 'downloads', fileName);

        // Create downloads directory if it doesn't exist
        if (!fs.existsSync(path.join(__dirname, 'downloads'))) {
            fs.mkdirSync(path.join(__dirname, 'downloads'));
        }

        console.log(`${prefix}Trying fallback download method...`);
        const success = await downloadWithYtDlp(url, outputPath, prefix);

        if (!success) {
            // Update database with failed status
            await saveVideoToDB(url, videoInfo, searchQuery, index, 'failed', null, 'All download methods failed');
            throw new Error('All download methods failed');
        } else {
            // Update database with completed status
            await saveVideoToDB(url, videoInfo, searchQuery, index, 'completed', outputPath, null);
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

        // Set user agent to avoid detection
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

        console.log('Navigating to search results page...');
        await page.goto(searchURL, { waitUntil: 'networkidle2', timeout: 60000 });

        // Wait for any video content to load (handles both regular and live videos)
        console.log('Waiting for video content to load...');
        await page.waitForFunction(() => {
            return document.querySelectorAll('a#video-title, a.yt-simple-endpoint[href*="/watch"]').length > 0;
        }, { timeout: 15000 });

        // Scroll to load more videos
        console.log('Scrolling to load more videos...');
        for (let i = 0; i < 3; i++) {
            await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
            await new Promise(resolve => setTimeout(resolve, 2000));
        }

        // Extract video URLs - handles multiple video element types (regular, live, shorts)
        const videoURLs = await page.evaluate(() => {
            const urls = new Set();

            // Helper function to properly format URL
            const addUrl = (href) => {
                if (!href || !href.includes('/watch?v=')) return;
                let url = href.split('&')[0]; // Remove extra params
                // Check if it's already a full URL
                if (url.startsWith('https://')) {
                    urls.add(url);
                } else if (url.startsWith('/')) {
                    urls.add('https://www.youtube.com' + url);
                }
            };

            // Method 1: Standard video renderer links
            document.querySelectorAll('ytd-video-renderer a#video-title').forEach(el => {
                addUrl(el.getAttribute('href'));
            });

            // Method 2: Rich item renderer (used for some searches)
            document.querySelectorAll('ytd-rich-item-renderer a#video-title-link').forEach(el => {
                addUrl(el.getAttribute('href'));
            });

            // Method 3: Any anchor with video-title id
            document.querySelectorAll('a#video-title').forEach(el => {
                addUrl(el.getAttribute('href'));
            });

            // Method 4: Thumbnail links
            document.querySelectorAll('a#thumbnail[href*="/watch?v="]').forEach(el => {
                addUrl(el.getAttribute('href'));
            });

            // Method 5: Generic watch links
            document.querySelectorAll('a[href*="/watch?v="]').forEach(el => {
                const href = el.getAttribute('href');
                if (href && !href.includes('&list=')) {
                    addUrl(href);
                }
            });

            return Array.from(urls);
        });

        console.log(`Found ${videoURLs.length} videos in search results\n`);

        // Log first few URLs for debugging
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
        console.log('=== YouTube Video Downloader (with Database) ===');
        console.log(`Search URL: ${searchURL}\n`);

        // Extract search query from URL for database
        const searchQuery = new URLSearchParams(searchURL.split('?')[1]).get('search_query') || 'unknown';
        console.log(`Search Query: ${searchQuery}\n`);

        // Scrape search results to get video URLs
        const videoURLs = await scrapeYouTubeSearch(searchURL);

        if (videoURLs.length === 0) {
            console.log('No videos found in search results');
            return;
        }

        // Limit the number of videos to download
        const videosToDownload = videoURLs.slice(0, maxVideos);
        console.log(`Downloading ${videosToDownload.length} out of ${videoURLs.length} videos...\n`);

        // Download videos one by one (to avoid rate limiting)
        for (let i = 0; i < videosToDownload.length; i++) {
            console.log(`\n--- Downloading video ${i + 1} of ${videosToDownload.length} ---`);
            try {
                await downloadVideo(videosToDownload[i], i + 1, searchQuery);
            } catch (error) {
                console.error(`Failed to download video ${i + 1}:`, error.message);
                console.log('Continuing with next video...\n');
            }

            // Add delay between downloads to avoid rate limiting
            if (i < videosToDownload.length - 1) {
                const delay = parseInt(process.env.DOWNLOAD_DELAY_MS) || 3000;
                console.log(`Waiting ${delay / 1000} seconds before next download...`);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }

        console.log('\n=== All downloads completed! ===');

        // Print statistics
        const stats = await Video.getStatistics(searchQuery);
        console.log('\n--- Database Statistics ---');
        console.log(`Total videos saved: ${stats.totalVideos || 0}`);
        console.log(`Completed downloads: ${stats.completedDownloads || 0}`);
        console.log(`Failed downloads: ${stats.failedDownloads || 0}`);
        console.log(`Total file size: ${((stats.totalFileSize || 0) / 1024 / 1024).toFixed(2)} MB\n`);

    } catch (error) {
        console.error('Error in downloadSearchResults:', error.message);
    }
}

// Main execution
async function main() {
    try {
        // Connect to MongoDB
        await connectDB();

        // Download all videos from search results
        const maxVideos = parseInt(process.env.MAX_VIDEOS_TO_DOWNLOAD) || 10;
        await downloadSearchResults(searchURL, maxVideos);

    } catch (error) {
        console.error('Error in main:', error.message);
    } finally {
        // Close MongoDB connection
        setTimeout(() => {
            process.exit(0);
        }, 1000);
    }
}

// Run the main function
main();

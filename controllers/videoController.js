import { downloadVideo } from '../scraperService.js';
import { jobs, videos, getNextJobId } from './scrapeController.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DOWNLOADS_DIR = path.join(path.dirname(__dirname), 'downloads');

// Download a single video
export const downloadSingleVideo = async (req, res) => {
    try {
        const { url, searchQuery = 'api-request' } = req.body;

        if (!url) {
            return res.status(400).json({
                error: 'url is required',
                example: { url: 'https://www.youtube.com/watch?v=VIDEO_ID' }
            });
        }

        // Create a job for tracking
        const jobId = getNextJobId();
        jobs.set(jobId, {
            id: jobId,
            status: 'running',
            type: 'single-video',
            url,
            startedAt: new Date()
        });

        res.json({
            message: 'Download started',
            jobId,
            url,
            statusUrl: `/api/jobs/${jobId}`
        });

        // Download in background
        (async () => {
            try {
                const videoData = await downloadVideo(url, null, searchQuery);
                if (videoData && videoData.videoId) {
                    videoData.type = 'single';
                    videos.set(videoData.videoId, videoData);
                }
                const job = jobs.get(jobId);
                if (job) {
                    job.status = 'completed';
                    job.completedAt = new Date();
                    job.videoData = videoData;
                }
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

// Get all videos from downloads folder and memory
export const getAllVideos = (req, res) => {
    try {
        const {
            limit = 50,
            skip = 0,
            searchQuery,
            status,
            type,
            folder
        } = req.query;

        let allVideos = [];

        // Get videos from memory
        allVideos = Array.from(videos.values());

        // Scan downloads folder for any files that aren't in memory (organized by subfolder)
        if (fs.existsSync(DOWNLOADS_DIR)) {
            const folders = fs.readdirSync(DOWNLOADS_DIR, { withFileTypes: true }).filter(d => d.isDirectory());

            folders.forEach(folderEntry => {
                const folderPath = path.join(DOWNLOADS_DIR, folderEntry.name);
                const files = fs.readdirSync(folderPath);

                files.forEach(file => {
                    if (file.endsWith('.mp4') || file.endsWith('.webm') || file.endsWith('.mov')) {
                        // Check if this video is already in memory
                        const filePath = path.join(folderPath, file);
                        const existingVideo = allVideos.find(v => {
                            const vPath = v.downloadPath || '';
                            return vPath === filePath;
                        });

                        if (!existingVideo) {
                            // Create video entry from file
                            const stats = fs.statSync(filePath);

                            // Extract position from filename (e.g., "1_video.mp4" -> position 1)
                            const match = file.match(/^(\d+)_/);
                            const position = match ? parseInt(match[1]) : null;

                            const videoData = {
                                videoId: `file_${folderEntry.name}_${file}`,
                                title: file.replace(/\.[^/.]+$/, ''), // Remove extension
                                description: '',
                                duration: 0,
                                viewCount: 0,
                                likes: 0,
                                channel: {
                                    name: 'Downloaded',
                                    id: '',
                                    url: '',
                                    subscriberCount: 0
                                },
                                searchQuery: folderEntry.name === 'imported' ? 'imported' : folderEntry.name,
                                searchPosition: position,
                                position: position,
                                downloadStatus: 'completed',
                                downloadPath: filePath,
                                downloadError: null,
                                category: 'Unknown',
                                tags: [],
                                thumbnail: '',
                                publishedAt: null,
                                isLive: false,
                                ageRestricted: false,
                                fileSize: stats.size,
                                downloadedAt: stats.mtime,
                                createdAt: stats.mtime,
                                type: folderEntry.name === 'imported' ? 'imported' : 'query',
                                folder: folderEntry.name
                            };

                            allVideos.push(videoData);
                        }
                    }
                });
            });
        }

        // Filter by folder
        if (folder) {
            allVideos = allVideos.filter(v => v.folder === folder || v.searchQuery === folder);
        }

        // Filter by search query
        if (searchQuery && searchQuery !== 'imported') {
            allVideos = allVideos.filter(v =>
                v.searchQuery === searchQuery ||
                v.searchQuery === 'imported' ||
                v.title.toLowerCase().includes(searchQuery.toLowerCase())
            );
        }

        // Filter by type (query/channel/imported)
        if (type) {
            allVideos = allVideos.filter(v => v.type === type);
        }

        // Filter by download status
        if (status) {
            allVideos = allVideos.filter(v => v.downloadStatus === status);
        }

        // Sort by created date descending
        allVideos.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        // Pagination
        const total = allVideos.length;
        const paginatedVideos = allVideos.slice(parseInt(skip), parseInt(skip) + parseInt(limit));

        res.json({
            videos: paginatedVideos,
            pagination: {
                total,
                limit: parseInt(limit),
                skip: parseInt(skip),
                hasMore: total > (parseInt(skip) + paginatedVideos.length)
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get specific video
export const getVideoById = (req, res) => {
    try {
        const video = videos.get(req.params.videoId);

        if (!video) {
            return res.status(404).json({ error: 'Video not found' });
        }

        res.json(video);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get folders/categories
export const getFolders = (req, res) => {
    try {
        const folders = [];

        if (fs.existsSync(DOWNLOADS_DIR)) {
            const entries = fs.readdirSync(DOWNLOADS_DIR, { withFileTypes: true }).filter(d => d.isDirectory());

            entries.forEach(entry => {
                const folderPath = path.join(DOWNLOADS_DIR, entry.name);
                const files = fs.readdirSync(folderPath).filter(f => f.endsWith('.mp4') || f.endsWith('.webm') || f.endsWith('.mov'));

                if (files.length > 0) {
                    folders.push({
                        name: entry.name,
                        displayName: entry.name === 'imported' ? '📥 Imported' : `🔍 ${entry.name.replace(/_/g, ' ')}`,
                        videoCount: files.length,
                        path: entry.name
                    });
                }
            });
        }

        // Sort with imported at the end
        folders.sort((a, b) => {
            if (a.name === 'imported') return 1;
            if (b.name === 'imported') return -1;
            return a.name.localeCompare(b.name);
        });

        res.json(folders);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get statistics
export const getStats = (req, res) => {
    try {
        const { searchQuery } = req.query;
        let allVideos = Array.from(videos.values());

        // Scan downloads folder for any files that aren't in memory
        if (fs.existsSync(DOWNLOADS_DIR)) {
            const files = fs.readdirSync(DOWNLOADS_DIR);

            files.forEach(file => {
                if (file.endsWith('.mp4') || file.endsWith('.webm') || file.endsWith('.mov')) {
                    const existingVideo = allVideos.find(v => {
                        const fileName = path.basename(v.downloadPath || '');
                        return fileName === file;
                    });

                    if (!existingVideo) {
                        const filePath = path.join(DOWNLOADS_DIR, file);
                        const stats = fs.statSync(filePath);

                        allVideos.push({
                            videoId: `file_${file}`,
                            title: file.replace(/\.[^/.]+$/, ''),
                            fileSize: stats.size,
                            downloadStatus: 'completed',
                            searchQuery: 'imported',
                            downloadPath: filePath,
                            createdAt: stats.mtime,
                            type: 'imported'
                        });
                    }
                }
            });
        }

        // Filter by search query if provided
        if (searchQuery) {
            allVideos = allVideos.filter(v => v.searchQuery === searchQuery);
        }

        const completedVideos = allVideos.filter(v => v.downloadStatus === 'completed');
        const stats = {
            totalVideos: allVideos.length,
            completedDownloads: completedVideos.length,
            failedDownloads: allVideos.filter(v => v.downloadStatus === 'failed').length,
            totalFileSize: completedVideos
                .filter(v => v.fileSize)
                .reduce((sum, v) => sum + v.fileSize, 0)
        };

        res.json(stats);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Delete video record
export const deleteVideo = (req, res) => {
    try {
        const video = videos.get(req.params.videoId);

        if (!video) {
            return res.status(404).json({ error: 'Video not found' });
        }

        videos.delete(req.params.videoId);
        res.json({
            message: 'Video deleted successfully',
            video
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

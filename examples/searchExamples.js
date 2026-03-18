const connectDB = require('./config/database');
const Video = require('./models/Video');

/**
 * Example usage of the Video model's search and filter capabilities
 */

async function exampleSearches() {
    try {
        await connectDB();

        console.log('=== MongoDB Video Search Examples ===\n');

        // 1. Search by text (searches in title, description, channel name, tags)
        console.log('1. Text Search for "education":');
        const textSearch = await Video.searchVideos({
            searchText: 'education',
            limit: 5
        });
        console.log(`Found ${textSearch.pagination.total} videos`);
        textSearch.videos.forEach(v => console.log(`  - ${v.title}`));
        console.log('');

        // 2. Filter by download status
        console.log('2. Completed Downloads:');
        const completed = await Video.searchVideos({
            downloadStatus: 'completed',
            sortBy: 'downloadedAt',
            sortOrder: 'desc',
            limit: 5
        });
        console.log(`Found ${completed.pagination.total} completed downloads`);
        console.log('');

        // 3. Filter by view count range
        console.log('3. Videos with 10k-100k views:');
        const viewRange = await Video.searchVideos({
            minViews: 10000,
            maxViews: 100000,
            sortBy: 'viewCount',
            sortOrder: 'desc',
            limit: 5
        });
        console.log(`Found ${viewRange.pagination.total} videos in this range`);
        console.log('');

        // 4. Filter by duration (videos between 5-10 minutes)
        console.log('4. Videos 5-10 minutes long:');
        const durationRange = await Video.searchVideos({
            minDuration: 300, // 5 minutes in seconds
            maxDuration: 600, // 10 minutes
            limit: 5
        });
        console.log(`Found ${durationRange.pagination.total} videos`);
        console.log('');

        // 5. Filter by search query
        console.log('5. Videos from "education" search:');
        const bySearchQuery = await Video.searchVideos({
            searchQuery: 'education',
            sortBy: 'viewCount',
            sortOrder: 'desc',
            limit: 5
        });
        console.log(`Found ${bySearchQuery.pagination.total} videos`);
        console.log('');

        // 6. Filter by channel
        console.log('6. Videos from a specific channel:');
        const byChannel = await Video.searchVideos({
            channelName: 'TED',
            limit: 5
        });
        console.log(`Found ${byChannel.pagination.total} videos from this channel`);
        console.log('');

        // 7. Filter by date range
        console.log('7. Videos downloaded in last 7 days:');
        const last7Days = new Date();
        last7Days.setDate(last7Days.getDate() - 7);
        const recentDownloads = await Video.searchVideos({
            startDate: last7Days,
            downloadStatus: 'completed',
            limit: 5
        });
        console.log(`Found ${recentDownloads.pagination.total} recent downloads`);
        console.log('');

        // 8. Complex filter combination
        console.log('8. Complex filter (education search, completed, >50k views):');
        const complex = await Video.searchVideos({
            searchQuery: 'education',
            downloadStatus: 'completed',
            minViews: 50000,
            sortBy: 'viewCount',
            sortOrder: 'desc',
            limit: 5
        });
        console.log(`Found ${complex.pagination.total} videos matching all criteria`);
        complex.videos.forEach(v => {
            console.log(`  - ${v.title} (${v.viewCount.toLocaleString()} views)`);
        });
        console.log('');

        // 9. Get statistics
        console.log('9. Overall Statistics:');
        const stats = await Video.getStatistics();
        console.log(`  Total Videos: ${stats.totalVideos || 0}`);
        console.log(`  Total Views: ${(stats.totalViews || 0).toLocaleString()}`);
        console.log(`  Total Likes: ${(stats.totalLikes || 0).toLocaleString()}`);
        console.log(`  Avg Duration: ${Math.round(stats.avgDuration || 0)} seconds`);
        console.log(`  Avg Views: ${Math.round(stats.avgViews || 0).toLocaleString()}`);
        console.log(`  Completed: ${stats.completedDownloads || 0}`);
        console.log(`  Failed: ${stats.failedDownloads || 0}`);
        console.log(`  Total Size: ${((stats.totalFileSize || 0) / 1024 / 1024 / 1024).toFixed(2)} GB`);
        console.log('');

        // 10. Get statistics for specific search query
        console.log('10. Statistics for "education" search:');
        const eduStats = await Video.getStatistics('education');
        console.log(`  Total Videos: ${eduStats.totalVideos || 0}`);
        console.log(`  Completed: ${eduStats.completedDownloads || 0}`);
        console.log('');

        // 11. Pagination example
        console.log('11. Pagination (Page 2, 5 per page):');
        const paginated = await Video.searchVideos({
            downloadStatus: 'completed',
            page: 2,
            limit: 5,
            sortBy: 'createdAt',
            sortOrder: 'desc'
        });
        console.log(`Page ${paginated.pagination.page} of ${paginated.pagination.pages}`);
        console.log(`Total: ${paginated.pagination.total} videos`);
        console.log('');

        // 12. Find specific video by ID
        console.log('12. Find by Video ID:');
        const firstVideo = await Video.findOne({});
        if (firstVideo) {
            const byId = await Video.findOne({ videoId: firstVideo.videoId });
            console.log(`  Found: ${byId.title}`);
            console.log(`  Duration: ${byId.formattedDuration}`);
            console.log(`  Engagement: ${byId.engagementRate}%`);
        }
        console.log('');

        // 13. Filter live videos
        console.log('13. Live Videos:');
        const liveVideos = await Video.searchVideos({
            isLive: true,
            limit: 5
        });
        console.log(`Found ${liveVideos.pagination.total} live videos`);
        console.log('');

        // 14. Failed downloads
        console.log('14. Failed Downloads (for retry):');
        const failed = await Video.searchVideos({
            downloadStatus: 'failed',
            limit: 10
        });
        console.log(`Found ${failed.pagination.total} failed downloads`);
        failed.videos.forEach(v => {
            console.log(`  - ${v.title}`);
            console.log(`    Error: ${v.downloadError}`);
        });
        console.log('');

        process.exit(0);

    } catch (error) {
        console.error('Error:', error.message);
        process.exit(1);
    }
}

// Example of updating a video
async function updateVideoExample() {
    await connectDB();

    const video = await Video.findOne({});
    if (video) {
        video.downloadStatus = 'completed';
        video.quality = '1080p';
        await video.save();
        console.log('Video updated:', video.title);
    }

    process.exit(0);
}

// Example of deleting old failed downloads
async function cleanupFailedDownloads() {
    await connectDB();

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const result = await Video.deleteMany({
        downloadStatus: 'failed',
        createdAt: { $lt: thirtyDaysAgo }
    });

    console.log(`Deleted ${result.deletedCount} old failed downloads`);
    process.exit(0);
}

// Run examples
if (require.main === module) {
    exampleSearches();

    // Uncomment to run other examples:
    // updateVideoExample();
    // cleanupFailedDownloads();
}

module.exports = {
    exampleSearches,
    updateVideoExample,
    cleanupFailedDownloads
};

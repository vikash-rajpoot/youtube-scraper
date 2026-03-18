const connectDB = require('./config/database');
const Video = require('./models/Video');
require('dotenv').config();

/**
 * Simple test to verify MongoDB connection
 */

async function testConnection() {
    try {
        console.log('Testing MongoDB connection...\n');

        // Try to connect
        await connectDB();

        // Count existing videos
        const count = await Video.countDocuments();
        console.log(`Connection successful! Found ${count} existing videos in database.\n`);

        // Get statistics if any videos exist
        if (count > 0) {
            const stats = await Video.getStatistics();
            console.log('Database Statistics:');
            console.log(`  Total videos: ${stats.totalVideos || 0}`);
            console.log(`  Completed downloads: ${stats.completedDownloads || 0}`);
            console.log(`  Failed downloads: ${stats.failedDownloads || 0}`);
            console.log(`  Total file size: ${((stats.totalFileSize || 0) / 1024 / 1024).toFixed(2)} MB\n`);
        }

        console.log('✓ MongoDB connection test completed successfully!\n');
        process.exit(0);

    } catch (error) {
        console.error('✗ MongoDB connection test failed:', error.message);
        process.exit(1);
    }
}

testConnection();

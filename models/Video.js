const mongoose = require('mongoose');

const videoSchema = new mongoose.Schema({
    // Video Basic Information
    videoId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },
    url: {
        type: String,
        required: true,
        unique: true
    },
    title: {
        type: String,
        required: true,
        index: true // For text search
    },
    description: {
        type: String,
        default: ''
    },

    // Video Metadata
    duration: {
        type: Number, // in seconds
        default: 0
    },
    viewCount: {
        type: Number,
        default: 0,
        index: true
    },
    likes: {
        type: Number,
        default: 0
    },
    dislikes: {
        type: Number,
        default: 0
    },

    // Channel Information
    channel: {
        name: {
            type: String,
            index: true
        },
        id: String,
        url: String,
        subscriberCount: Number
    },

    // Search Context
    searchQuery: {
        type: String,
        required: true,
        index: true
    },
    searchURL: {
        type: String,
        required: true
    },
    searchPosition: {
        type: Number, // Position in search results
        default: 0
    },

    // Download Information
    downloadStatus: {
        type: String,
        enum: ['pending', 'downloading', 'completed', 'failed'],
        default: 'pending',
        index: true
    },
    downloadPath: {
        type: String,
        default: null
    },
    fileSize: {
        type: Number, // in bytes
        default: 0
    },
    downloadError: {
        type: String,
        default: null
    },
    downloadedAt: {
        type: Date,
        default: null
    },

    // Category and Tags
    category: {
        type: String,
        index: true
    },
    tags: [{
        type: String,
        index: true
    }],

    // Quality Information
    quality: {
        type: String,
        enum: ['144p', '240p', '360p', '480p', '720p', '1080p', '1440p', '2160p', 'unknown'],
        default: 'unknown'
    },
    format: {
        type: String,
        default: 'mp4'
    },

    // Additional Metadata
    thumbnail: {
        type: String // URL to thumbnail
    },
    publishedAt: {
        type: Date,
        index: true
    },
    language: {
        type: String,
        default: 'en'
    },

    // Analytics
    engagementRate: {
        type: Number, // Calculated: (likes / views) * 100
        default: 0
    },

    // Flags
    isLive: {
        type: Boolean,
        default: false,
        index: true
    },
    isShorts: {
        type: Boolean,
        default: false,
        index: true
    },
    ageRestricted: {
        type: Boolean,
        default: false
    },

}, {
    timestamps: true, // Adds createdAt and updatedAt automatically
    collection: 'videos'
});

// Text index for full-text search
videoSchema.index({
    title: 'text',
    description: 'text',
    'channel.name': 'text',
    tags: 'text'
});

// Compound indexes for common queries
videoSchema.index({ searchQuery: 1, createdAt: -1 });
videoSchema.index({ downloadStatus: 1, createdAt: -1 });
videoSchema.index({ viewCount: -1, createdAt: -1 });
videoSchema.index({ publishedAt: -1 });
videoSchema.index({ category: 1, viewCount: -1 });

// Virtual for formatted duration
videoSchema.virtual('formattedDuration').get(function () {
    const hours = Math.floor(this.duration / 3600);
    const minutes = Math.floor((this.duration % 3600) / 60);
    const seconds = this.duration % 60;

    if (hours > 0) {
        return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
});

// Instance method to calculate engagement rate
videoSchema.methods.calculateEngagementRate = function () {
    if (this.viewCount > 0) {
        this.engagementRate = ((this.likes / this.viewCount) * 100).toFixed(2);
    }
    return this.engagementRate;
};

// Static method for advanced search with filters
videoSchema.statics.searchVideos = async function (filters = {}) {
    const query = {};

    // Text search
    if (filters.searchText) {
        query.$text = { $search: filters.searchText };
    }

    // Search query filter
    if (filters.searchQuery) {
        query.searchQuery = new RegExp(filters.searchQuery, 'i');
    }

    // Download status filter
    if (filters.downloadStatus) {
        query.downloadStatus = filters.downloadStatus;
    }

    // Category filter
    if (filters.category) {
        query.category = filters.category;
    }

    // Duration filter (in seconds)
    if (filters.minDuration || filters.maxDuration) {
        query.duration = {};
        if (filters.minDuration) query.duration.$gte = filters.minDuration;
        if (filters.maxDuration) query.duration.$lte = filters.maxDuration;
    }

    // View count filter
    if (filters.minViews || filters.maxViews) {
        query.viewCount = {};
        if (filters.minViews) query.viewCount.$gte = filters.minViews;
        if (filters.maxViews) query.viewCount.$lte = filters.maxViews;
    }

    // Date range filter
    if (filters.startDate || filters.endDate) {
        query.createdAt = {};
        if (filters.startDate) query.createdAt.$gte = new Date(filters.startDate);
        if (filters.endDate) query.createdAt.$lte = new Date(filters.endDate);
    }

    // Published date filter
    if (filters.publishedAfter || filters.publishedBefore) {
        query.publishedAt = {};
        if (filters.publishedAfter) query.publishedAt.$gte = new Date(filters.publishedAfter);
        if (filters.publishedBefore) query.publishedAt.$lte = new Date(filters.publishedBefore);
    }

    // Quality filter
    if (filters.quality) {
        query.quality = filters.quality;
    }

    // Language filter
    if (filters.language) {
        query.language = filters.language;
    }

    // Live/Shorts filters
    if (filters.isLive !== undefined) {
        query.isLive = filters.isLive;
    }
    if (filters.isShorts !== undefined) {
        query.isShorts = filters.isShorts;
    }

    // Channel filter
    if (filters.channelName) {
        query['channel.name'] = new RegExp(filters.channelName, 'i');
    }

    // Tags filter
    if (filters.tags && filters.tags.length > 0) {
        query.tags = { $in: filters.tags };
    }

    // Sort options
    const sortOptions = {};
    if (filters.sortBy) {
        sortOptions[filters.sortBy] = filters.sortOrder === 'asc' ? 1 : -1;
    } else {
        sortOptions.createdAt = -1; // Default: newest first
    }

    // Pagination
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    // Execute query
    const videos = await this.find(query)
        .sort(sortOptions)
        .skip(skip)
        .limit(limit)
        .exec();

    const total = await this.countDocuments(query);

    return {
        videos,
        pagination: {
            total,
            page,
            limit,
            pages: Math.ceil(total / limit)
        }
    };
};

// Static method to get statistics
videoSchema.statics.getStatistics = async function (searchQuery = null) {
    const match = searchQuery ? { searchQuery } : {};

    const stats = await this.aggregate([
        { $match: match },
        {
            $group: {
                _id: null,
                totalVideos: { $sum: 1 },
                totalViews: { $sum: '$viewCount' },
                totalLikes: { $sum: '$likes' },
                avgDuration: { $avg: '$duration' },
                avgViews: { $avg: '$viewCount' },
                completedDownloads: {
                    $sum: { $cond: [{ $eq: ['$downloadStatus', 'completed'] }, 1, 0] }
                },
                failedDownloads: {
                    $sum: { $cond: [{ $eq: ['$downloadStatus', 'failed'] }, 1, 0] }
                },
                totalFileSize: { $sum: '$fileSize' }
            }
        }
    ]);

    return stats[0] || {};
};

// Pre-save hook to extract videoId from URL
videoSchema.pre('save', function (next) {
    if (this.url && !this.videoId) {
        const match = this.url.match(/[?&]v=([^&]+)/);
        if (match) {
            this.videoId = match[1];
        }
    }

    // Calculate engagement rate before saving
    if (this.viewCount > 0 && this.likes > 0) {
        this.calculateEngagementRate();
    }

    next();
});

const Video = mongoose.model('Video', videoSchema);

module.exports = Video;

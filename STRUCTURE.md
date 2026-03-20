# Code Structure

The YouTube Scraper API is now organized using the MVC (Model-View-Controller) pattern for better maintainability and scalability.

## Directory Structure

```
youtubeScraper/
├── server.js                 # Main application entry point
├── scraperService.js         # Core scraping & downloading logic
├── package.json              # Dependencies
├── .env                      # Environment variables
│
├── controllers/              # Business logic
│   ├── scrapeController.js  # Scraping operations
│   ├── videoController.js   # Video management
│   └── jobController.js     # Job tracking
│
├── routes/                   # API route definitions
│   ├── scrapeRoutes.js      # /api/scrape routes
│   ├── videoRoutes.js       # /api/videos routes
│   ├── jobRoutes.js         # /api/jobs routes
│   └── statsRoutes.js       # /api/stats routes
│
├── config/                   # Configuration files
│   └── database.js          # MongoDB config (legacy)
│
├── models/                   # Data models
│   └── Video.js             # Video schema (legacy)
│
├── downloads/                # Downloaded video files
│
└── examples/                 # Example usage
    ├── searchExamples.js
    └── apiExamples.js
```

## Architecture Overview

### 1. **server.js** (Main Entry Point)
- Initializes Express app
- Sets up middleware (CORS, body-parser)
- Mounts route modules
- Starts the HTTP server

### 2. **Routes** (`/routes`)
Define API endpoints and map them to controller functions:

- **scrapeRoutes.js** - Scraping endpoints
  - `POST /api/scrape/query` → scrapeController.scrapeByQuery
  - `POST /api/scrape/channel` → scrapeController.scrapeByChannel
  - `POST /api/scrape` → scrapeController.scrapeByURL

- **videoRoutes.js** - Video management
  - `POST /api/videos/download` → videoController.downloadSingleVideo
  - `GET /api/videos` → videoController.getAllVideos
  - `GET /api/videos/:videoId` → videoController.getVideoById
  - `DELETE /api/videos/:videoId` → videoController.deleteVideo

- **jobRoutes.js** - Job tracking
  - `GET /api/jobs/:jobId` → jobController.getJobById
  - `GET /api/jobs` → jobController.getAllJobs

- **statsRoutes.js** - Statistics
  - `GET /api/stats` → videoController.getStats

### 3. **Controllers** (`/controllers`)
Contain the business logic for handling requests:

- **scrapeController.js**
  - Manages scraping jobs (by query, channel, URL)
  - Coordinates video downloads
  - Tracks job progress
  - Maintains in-memory storage (jobs, videos, jobIdCounter)

- **videoController.js**
  - Single video downloads
  - Fetching video data
  - Video statistics
  - Video deletion

- **jobController.js**
  - Fetch job status
  - List all jobs

### 4. **scraperService.js** (Core Service)
Low-level scraping and downloading functions:
- `scrapeYouTubeSearch()` - Scrape search results
- `scrapeYouTubeChannel()` - Scrape channel videos
- `downloadVideo()` - Download a single video
- `buildSearchURL()` - Helper to build search URLs
- `buildChannelURL()` - Helper to build channel URLs

## Data Flow

```
Client Request
    ↓
Route (maps URL to controller)
    ↓
Controller (business logic)
    ↓
Service (scraping/downloading)
    ↓
Response to Client
```

## Adding New Features

### Add a new endpoint:

1. **Create/Update Controller** (`controllers/`)
```javascript
// controllers/myController.js
exports.myFunction = async (req, res) => {
    // Your logic here
    res.json({ message: 'Success' });
};
```

2. **Create/Update Route** (`routes/`)
```javascript
// routes/myRoutes.js
const express = require('express');
const router = express.Router();
const myController = require('../controllers/myController');

router.get('/endpoint', myController.myFunction);

module.exports = router;
```

3. **Mount Route in server.js**
```javascript
const myRoutes = require('./routes/myRoutes');
app.use('/api/my', myRoutes);
```

## Benefits of This Structure

✅ **Separation of Concerns** - Routes, business logic, and services are separated
✅ **Maintainability** - Easy to find and update specific functionality
✅ **Scalability** - Simple to add new features without cluttering files
✅ **Testability** - Controllers and services can be tested independently
✅ **Readability** - Clear organization makes code easier to understand

## Starting the Server

```bash
# Development mode with auto-reload
npm run server:dev

# Production mode
npm run server
```

## Environment Variables

Create a `.env` file:
```env
PORT=3000
DOWNLOAD_DELAY_MS=3000
MAX_VIDEOS_TO_DOWNLOAD=10
```

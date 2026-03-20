# YouTube Scraper REST API Documentation

## Getting Started

### Installation
```bash
npm install
```

### Start the Server
```bash
npm run server        # Production mode
npm run server:dev    # Development mode with auto-reload
```

The API will be available at `http://localhost:3000` by default.

## API Endpoints

### 📋 Health Check

**GET** `/api/health`

Check if the API is running.

**Response:**
```json
{
  "status": "ok",
  "message": "YouTube Scraper API is running"
}
```

---

### 🔍 Scrape by Search Query (Recommended)

**POST** `/api/scrape/query`

Start a new scraping job using a search query. This is the easiest way to scrape videos.

**Request Body:**
```json
{
  "query": "education",
  "maxVideos": 10,
  "filter": "video"  // optional: "video", "live", or null
}
```

**Response:**
```json
{
  "message": "Scraping job started for query",
  "jobId": 1,
  "query": "education",
  "searchURL": "https://www.youtube.com/results?search_query=education",
  "maxVideos": 10,
  "statusUrl": "/api/jobs/1"
}
```

**Example:**
```bash
curl -X POST http://localhost:3000/api/scrape/query \
  -H "Content-Type: application/json" \
  -d '{
    "query": "machine learning tutorial",
    "maxVideos": 5,
    "filter": "video"
  }'
```

---

### 📺 Scrape by Channel Name (Recommended)

**POST** `/api/scrape/channel`

Start a new scraping job for a specific YouTube channel.

**Request Body:**
```json
{
  "channel": "@username",
  "maxVideos": 10
}
```

**Channel formats supported:**
- `@username` - Channel handle (e.g., `@TED`)
- `UC...` - Channel ID (e.g., `UCAuUUnT6oDeKwE6v1NGQxug`)
- `username` - Plain username

**Response:**
```json
{
  "message": "Scraping job started for channel",
  "jobId": 2,
  "channel": "@TED",
  "channelURL": "https://www.youtube.com/@TED/videos",
  "maxVideos": 10,
  "statusUrl": "/api/jobs/2"
}
```

**Example:**
```bash
curl -X POST http://localhost:3000/api/scrape/channel \
  -H "Content-Type: application/json" \
  -d '{
    "channel": "@TED",
    "maxVideos": 5
  }'
```

---

### 🔍 Start Scraping Job (Legacy - URL)

**POST** `/api/scrape`

Start a new scraping and downloading job using a full YouTube URL.

**Request Body:**
```json
{
  "searchURL": "https://www.youtube.com/results?search_query=education&sp=CAASAhAJ",
  "maxVideos": 10,
  "searchQuery": "education" // optional
}
```

**Note:** For easier usage, consider using `/api/scrape/query` or `/api/scrape/channel` instead.

**Response:**
```json
{
  "message": "Scraping job started",
  "jobId": 1,
  "searchURL": "https://www.youtube.com/results?search_query=education&sp=CAASAhAJ",
  "maxVideos": 10,
  "statusUrl": "/api/jobs/1"
}
```

**Example:**
```bash
curl -X POST http://localhost:3000/api/scrape \
  -H "Content-Type: application/json" \
  -d '{
    "searchURL": "https://www.youtube.com/results?search_query=education&sp=CAASAhAJ",
    "maxVideos": 5
  }'
```

---

### 📊 Get Job Status

**GET** `/api/jobs/:jobId`

Get the status and progress of a scraping job.

**Response:**
```json
{
  "id": 1,
  "status": "running",
  "searchURL": "https://www.youtube.com/results?search_query=education",
  "maxVideos": 10,
  "searchQuery": "education",
  "startedAt": "2026-03-18T10:30:00.000Z",
  "videosCompleted": 3,
  "videosFailed": 0,
  "totalVideos": 10
}
```

**Status values:**
- `running` - Job is currently in progress
- `completed` - Job finished successfully
- `failed` - Job encountered an error

**Example:**
```bash
curl http://localhost:3000/api/jobs/1
```

---

### 📝 Get All Jobs

**GET** `/api/jobs`

Get a list of all scraping jobs.

**Response:**
```json
[
  {
    "id": 1,
    "status": "completed",
    "searchURL": "https://www.youtube.com/results?search_query=education",
    "maxVideos": 10,
    "videosCompleted": 10,
    "videosFailed": 0,
    "startedAt": "2026-03-18T10:30:00.000Z",
    "completedAt": "2026-03-18T10:45:00.000Z"
  }
]
```

**Example:**
```bash
curl http://localhost:3000/api/jobs
```

---

### ⬇️ Download Single Video

**POST** `/api/videos/download`

Download a single YouTube video.

**Request Body:**
```json
{
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "searchQuery": "api-request" // optional
}
```

**Response:**
```json
{
  "message": "Download started",
  "jobId": 2,
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "statusUrl": "/api/jobs/2"
}
```

**Example:**
```bash
curl -X POST http://localhost:3000/api/videos/download \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
  }'
```

---

### 📹 Get All Videos

**GET** `/api/videos`

Get all videos from the database with pagination and filtering.

**Query Parameters:**
- `limit` (default: 50) - Number of videos per page
- `skip` (default: 0) - Number of videos to skip
- `searchQuery` - Filter by search query
- `status` - Filter by download status (`pending`, `downloading`, `completed`, `failed`)
- `sortBy` (default: -createdAt) - Sort field

**Response:**
```json
{
  "videos": [
    {
      "videoId": "dQw4w9WgXcQ",
      "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "title": "Rick Astley - Never Gonna Give You Up",
      "description": "Official video...",
      "duration": 212,
      "viewCount": 1234567890,
      "likes": 12345678,
      "channel": {
        "name": "Rick Astley",
        "id": "UC-lHJZR3Gqxm24_Vd_AJ5Yw",
        "subscriberCount": 5000000
      },
      "downloadStatus": "completed",
      "downloadPath": "/path/to/video.mp4",
      "fileSize": 25600000,
      "thumbnail": "https://...",
      "createdAt": "2026-03-18T10:30:00.000Z"
    }
  ],
  "pagination": {
    "total": 100,
    "limit": 50,
    "skip": 0,
    "hasMore": true
  }
}
```

**Examples:**
```bash
# Get first 50 videos
curl http://localhost:3000/api/videos

# Get videos for specific search query
curl "http://localhost:3000/api/videos?searchQuery=education"

# Get only completed downloads
curl "http://localhost:3000/api/videos?status=completed"

# Pagination
curl "http://localhost:3000/api/videos?limit=20&skip=40"
```

---

### 🎬 Get Specific Video

**GET** `/api/videos/:videoId`

Get details of a specific video by its YouTube video ID.

**Response:**
```json
{
  "videoId": "dQw4w9WgXcQ",
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "title": "Rick Astley - Never Gonna Give You Up",
  "downloadStatus": "completed",
  "downloadPath": "/path/to/video.mp4",
  "channel": {
    "name": "Rick Astley"
  }
}
```

**Example:**
```bash
curl http://localhost:3000/api/videos/dQw4w9WgXcQ
```

---

### 📈 Get Statistics

**GET** `/api/stats`

Get download statistics.

**Query Parameters:**
- `searchQuery` (optional) - Filter stats by search query

**Response:**
```json
{
  "totalVideos": 100,
  "completedDownloads": 85,
  "failedDownloads": 5,
  "totalFileSize": 2560000000
}
```

**Examples:**
```bash
# Get overall stats
curl http://localhost:3000/api/stats

# Get stats for specific search query
curl "http://localhost:3000/api/stats?searchQuery=education"
```

---

### 🗑️ Delete Video

**DELETE** `/api/videos/:videoId`

Delete a video record from the database.

**Response:**
```json
{
  "message": "Video deleted successfully",
  "video": {
    "videoId": "dQw4w9WgXcQ",
    "title": "Rick Astley - Never Gonna Give You Up"
  }
}
```

**Example:**
```bash
curl -X DELETE http://localhost:3000/api/videos/dQw4w9WgXcQ
```

---

## Environment Variables

Create a `.env` file in the root directory:

```env
# MongoDB Connection
MONGODB_URI=mongodb://localhost:27017/youtube-scraper

# Server Port
PORT=3000

# Download Settings
MAX_VIDEOS_TO_DOWNLOAD=10
DOWNLOAD_DELAY_MS=3000
```

## Error Responses

All endpoints return error responses in the following format:

```json
{
  "error": "Error message describing what went wrong"
}
```

**Common HTTP Status Codes:**
- `200` - Success
- `400` - Bad Request (missing or invalid parameters)
- `404` - Not Found
- `500` - Internal Server Error

## Usage Flow

1. **Start a scraping job:**
   ```bash
   POST /api/scrape
   ```

2. **Check job status:**
   ```bash
   GET /api/jobs/:jobId
   ```

3. **View downloaded videos:**
   ```bash
   GET /api/videos
   ```

4. **Get statistics:**
   ```bash
   GET /api/stats
   ```

## Notes

- Jobs run asynchronously in the background
- Use the job status endpoint to track progress
- Videos are automatically saved to the database
- Download files are stored in the `downloads/` directory
- The API uses in-memory job tracking (jobs are lost on server restart)

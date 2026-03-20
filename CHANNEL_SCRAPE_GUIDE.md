# YouTube Channel Scraping Guide - Popular Videos Only

This guide explains how to scrape YouTube channels and download only the popular videos.

## Features

✅ **Channel Video Scraping** - Extracts all videos from a YouTube channel  
✅ **Popularity Filtering** - Automatically filters videos by view count  
✅ **Metadata Extraction** - Captures view counts, titles, and video information  
✅ **Organized Downloads** - Saves videos in folders by channel name  
✅ **Background Processing** - Job-based async processing with status tracking  

## API Endpoint

### POST `/api/scrape/channel`

Scrapes a YouTube channel and downloads popular videos.

#### Request Body

```json
{
  "channel": "@BoltaKitchenOfficial",
  "maxVideos": 10,
  "minViewCount": 500000,
  "onlyPopular": true
}
```

#### Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `channel` | string | **required** | Channel identifier: `@username`, channel ID (`UC...`), or username |
| `maxVideos` | number | 10 | Maximum number of videos to download |
| `minViewCount` | number | 500000 | Minimum view count threshold for "popular" videos |
| `onlyPopular` | boolean | true | Filter videos by popularity (view count >= minViewCount) |

#### Response

```json
{
  "message": "Scraping job started for channel",
  "jobId": 1,
  "channel": "@BoltaKitchenOfficial",
  "channelURL": "https://www.youtube.com/@BoltaKitchenOfficial/videos",
  "maxVideos": 10,
  "minViewCount": 500000,
  "onlyPopular": true,
  "statusUrl": "/api/jobs/1"
}
```

## Examples

### Example 1: Scrape BoltaKitchenOfficial - Only Popular Videos

```bash
curl -X POST http://localhost:3000/api/scrape/channel \
  -H "Content-Type: application/json" \
  -d '{
    "channel": "@BoltaKitchenOfficial",
    "maxVideos": 10,
    "minViewCount": 500000,
    "onlyPopular": true
  }'
```

**What it does:**
- Scrapes all videos from @BoltaKitchenOfficial
- Filters to only videos with 500K+ views
- Downloads up to 10 popular videos
- Saves them in: `downloads/channel_boltakitchenofficila/`

### Example 2: Download All Channel Videos (No Filter)

```bash
curl -X POST http://localhost:3000/api/scrape/channel \
  -H "Content-Type: application/json" \
  -d '{
    "channel": "@BoltaKitchenOfficial",
    "maxVideos": 20,
    "onlyPopular": false
  }'
```

**What it does:**
- Downloads all/first 20 videos from channel (no popularity filter)
- Saves them in: `downloads/channel_boltakitchenofficila/`

### Example 3: Strict Popularity Filter (1M+ Views)

```bash
curl -X POST http://localhost:3000/api/scrape/channel \
  -H "Content-Type: application/json" \
  -d '{
    "channel": "@TED",
    "maxVideos": 5,
    "minViewCount": 1000000,
    "onlyPopular": true
  }'
```

**What it does:**
- Only downloads TED videos with 1M+ views
- Downloads maximum 5 videos
- Saves them in: `downloads/channel_ted/`

### Example 4: Using Channel ID

```bash
curl -X POST http://localhost:3000/api/scrape/channel \
  -H "Content-Type: application/json" \
  -d '{
    "channel": "UCkRfArvrzheW2E7b6SVV7vA",
    "maxVideos": 10,
    "minViewCount": 500000
  }'
```

## Checking Job Status

Use the returned `statusUrl` to track scraping progress:

```bash
curl http://localhost:3000/api/jobs/{jobId}
```

### Job Status Response

```json
{
  "id": 1,
  "type": "channel",
  "status": "running",
  "channel": "@BoltaKitchenOfficial",
  "totalVideos": 6,
  "populerVideosFound": 6,
  "videosCompleted": 2,
  "videosFailed": 0,
  "startedAt": "2024-03-19T10:30:00.000Z"
}
```

## Output Folder Structure

Videos are organized by channel name:

```
downloads/
├── channel_boltakitchenofficila/
│   ├── 1_video.mp4        (Most popular video)
│   ├── 2_video.mp4        (2nd most popular)
│   └── ...
├── channel_ted/
│   ├── 1_video.mp4
│   ├── 2_video.mp4
│   └── ...
└── karan_aujla/           (Existing example)
```

## Understanding Popularity Filtering

### View Count Parsing

The system automatically parses view count strings and converts them:

| View String | Parsed Value |
|------------|--------------|
| "11M views" | 11,000,000 |
| "1.8M views" | 1,800,000 |
| "919K views" | 919,000 |
| "500K views" | 500,000 |
| "10K views" | 10,000 |

### Default Thresholds

| Category | Min Views | Use Case |
|----------|-----------|----------|
| **Very Popular** | 1,000,000+ | Viral/trending content |
| **Popular** | 500,000+ | Well-received content (default) |
| **Moderately Popular** | 100,000+ | Decent reach |
| **Low Popularity** | 10,000+ | Niche content |

## Best Practices

1. **Start Conservative**: Begin with `500000` min views, adjust based on results
2. **Check Job Status**: Monitor progress before downloading the next batch
3. **Batch Processing**: Consider the channel size and set appropriate `maxVideos`
4. **Small Delays**: System adds 3-second delays between downloads to avoid throttling
5. **Use Channel Handle**: Prefer `@username` format for better channel resolution

## Troubleshooting

### No videos found after scraping?
- Verify the channel name is correct (use `@` prefix)
- Check if the channel exists and is public
- Try with `onlyPopular: false` to see all available videos

### Downloads failing?
- Check internet connection
- Verify YouTube isn't blocking the IP
- Check available disk space
- Reviews logs for specific error messages

### Found 0 popular videos?
- Reduce the `minViewCount` threshold
- The channel might have no videos meeting the threshold
- Try a different channel

## Retrieving Downloaded Video Information

After scraping, you can get information about downloaded videos:

```bash
# Get all downloaded videos metadata
curl http://localhost:3000/api/videos

# Get specific job details
curl http://localhost:3000/api/jobs/{jobId}
```

## Examples - Real Channels

### Cooking Channel (Similar to BoltaKitchenOfficial)

```json
{
  "channel": "@cookingwithranveer",
  "maxVideos": 15,
  "minViewCount": 300000,
  "onlyPopular": true
}
```

### Educational Channel

```json
{
  "channel": "@techtutorials",
  "maxVideos": 10,
  "minViewCount": 100000,
  "onlyPopular": true
}
```

### Music Channel

```json
{
  "channel": "@musicchannel",
  "maxVideos": 20,
  "minViewCount": 5000000,
  "onlyPopular": true
}
```

---

**Note**: All times are tracked in UTC. Downloaded folders follow the nomenclature pattern: `downloads/{channel_name_sanitized}/`

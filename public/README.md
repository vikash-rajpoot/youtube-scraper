# YouTube Scraper UI

A modern, user-friendly dashboard for the YouTube Scraper API.

## Features

✨ **Scrape by Search Query** - Find and download videos based on search terms
📺 **Scrape by Channel** - Download videos from specific YouTube channels
📥 **Single Video Download** - Download individual videos by URL
📊 **Real-time Job Tracking** - Monitor scraping progress in real-time
🎬 **Video Library** - View all downloaded videos with metadata
📈 **Statistics Dashboard** - Track download stats and file sizes
🔍 **Advanced Filtering** - Filter videos by status, search query, and more

## Getting Started

### 1. Start the Server

```bash
npm run server
```

or with auto-reload:

```bash
npm run server:dev
```

### 2. Open the UI

Navigate to: **http://localhost:3000**

## Using the Dashboard

### Scrape by Search Query

1. Enter your search query (e.g., "machine learning tutorial")
2. Set the maximum number of videos to download
3. Optionally select a filter (All Videos, Videos Only, or Live Videos)
4. Click "Start Scraping"

**Example Queries:**
- `python programming tutorial`
- `music production`
- `cooking recipes`
- `fitness workout`

### Scrape by Channel

1. Enter the channel name in one of these formats:
   - `@username` (e.g., @TED)
   - Channel ID (e.g., UCAuUUnT6oDeKwE6v1NGQxug)
   - Username without @ (e.g., TED)
2. Set the maximum number of videos
3. Click "Start Scraping"

**Example Channels:**
- `@TED`
- `@mkbhd`
- `@Veritasium`

### Download Single Video

1. Paste the full YouTube video URL
2. Click "Download"

**Example URL:**
```
https://www.youtube.com/watch?v=dQw4w9WgXcQ
```

## Dashboard Sections

### Active Jobs

- Monitor all ongoing scraping/download jobs
- See progress, status, and completion time
- Jobs auto-refresh every 3 seconds
- Color-coded status indicators:
  - 🟡 Yellow = Running
  - 🟢 Green = Completed
  - 🔴 Red = Failed

### Downloaded Videos

Each video displays:
- **Thumbnail** - Video preview image
- **Title** - Video name
- **Channel** - Channel that published the video
- **Metrics** - Views, likes, duration, file size
- **Tags** - Search query, status, position

**Filters:**
- Filter by download status (All, Completed, Downloading, Failed)
- Search by query name
- Pagination for large collections

### Statistics

Real-time stats showing:
- Total videos downloaded
- Completed downloads
- Failed downloads
- Total storage used

## Video Information Display

For each video, you can see:

📺 **Channel Information**
- Channel name
- Subscriber count
- Channel URL

🔍 **Search Context**
- Which search query found this video
- Position in search results
- Related tags

📊 **Video Metrics**
- View count
- Like count
- Duration
- File size

📂 **Download Status**
- Pending
- Downloading
- Completed
- Failed

## API Endpoints Used

The UI interacts with these API endpoints:

- `POST /api/scrape/query` - Start scraping by search
- `POST /api/scrape/channel` - Start scraping by channel
- `POST /api/videos/download` - Download single video
- `GET /api/jobs` - Get all jobs
- `GET /api/videos` - Get all videos
- `GET /api/stats` - Get statistics

## Customization

### Change API URL

Edit `public/app.js` and update:
```javascript
const API_BASE_URL = 'http://localhost:3000/api';
```

### Modify Colors

Edit `public/styles.css` and change the CSS variables:
```css
:root {
    --primary: #ff0000;
    --background: #0f0f0f;
    /* ... more variables ... */
}
```

### Adjust Polling Interval

Edit `public/app.js` to change how often jobs refresh:
```javascript
// Default: every 3 seconds
jobsInterval = setInterval(loadJobs, 3000);
```

## Responsive Design

The UI is fully responsive and works on:
- 💻 Desktop computers
- 📱 Mobile phones
- 📲 Tablets

## Browser Support

- Chrome (recommended)
- Firefox
- Safari
- Edge

## Troubleshooting

**UI not loading?**
- Make sure the server is running
- Check that you're accessing http://localhost:3000
- Clear browser cache and reload

**Jobs not updating?**
- Check browser console for errors
- Verify API is accessible
- Check CORS settings

**Videos not displaying?**
- Ensure videos have been downloaded
- Check the status filter isn't hiding them
- Try refreshing the page

## Tips

💡 **Pro Tips:**
- Use specific search queries for better results
- Start with fewer videos (2-5) to test
- Monitor the jobs section for progress
- Use filters to find specific videos quickly
- Check statistics to track your downloads

🎯 **Best Practices:**
- Don't set `maxVideos` too high to avoid rate limiting
- Wait for jobs to complete before starting new ones
- Use descriptive search queries
- Regularly check storage space

## Features Coming Soon

- [ ] Bulk video deletion
- [ ] Export video list
- [ ] Dark/Light theme toggle
- [ ] Advanced search filters
- [ ] Download history charts
- [ ] Video preview player

## Need Help?

Check the main [API.md](../API.md) for detailed API documentation.

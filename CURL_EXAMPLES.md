# Quick cURL Examples - YouTube Channel Scraping

## Scrape BoltaKitchenOfficial - Popular Videos Only

Save only videos with 500K+ views to `downloads/channel_boltakitchenofficila/`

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

## Scrape Without Popularity Filter

Get all channel videos (first 20):

```bash
curl -X POST http://localhost:3000/api/scrape/channel \
  -H "Content-Type: application/json" \
  -d '{
    "channel": "@BoltaKitchenOfficial",
    "maxVideos": 20,
    "onlyPopular": false
  }'
```

## Use Different View Count Threshold

Get videos with at least 1 million views:

```bash
curl -X POST http://localhost:3000/api/scrape/channel \
  -H "Content-Type: application/json" \
  -d '{
    "channel": "@BoltaKitchenOfficial",
    "maxVideos": 5,
    "minViewCount": 1000000,
    "onlyPopular": true
  }'
```

## Check Job Status

Replace `{jobId}` with the actual job ID returned:

```bash
curl http://localhost:3000/api/jobs/1
```

## Get All Downloaded Videos Info

```bash
curl http://localhost:3000/api/videos
```

## Example Channels to Try

```bash
# TED Talks
curl -X POST http://localhost:3000/api/scrape/channel \
  -H "Content-Type: application/json" \
  -d '{"channel": "@TED", "maxVideos": 5, "minViewCount": 500000}'

# Music Channel
curl -X POST http://localhost:3000/api/scrape/channel \
  -H "Content-Type: application/json" \
  -d '{"channel": "@musicchannel", "maxVideos": 5, "minViewCount": 1000000}'
```

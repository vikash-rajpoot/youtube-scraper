#!/bin/bash

# YouTube Scraper API Examples
# Make sure the server is running: npm run server

BASE_URL="http://localhost:3000"

echo "=== YouTube Scraper API Examples ==="
echo ""

# 1. Health Check
echo "1. Health Check"
curl -s "$BASE_URL/api/health" | jq
echo ""
echo "---"
echo ""

# 2. Scrape by Search Query
echo "2. Scrape by Search Query"
QUERY_RESPONSE=$(curl -s -X POST "$BASE_URL/api/scrape/query" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "machine learning tutorial",
    "maxVideos": 3,
    "filter": "video"
  }')

echo "$QUERY_RESPONSE" | jq
QUERY_JOB_ID=$(echo "$QUERY_RESPONSE" | jq -r '.jobId')
echo ""
echo "---"
echo ""

# 3. Scrape by Channel Name
echo "3. Scrape by Channel Name"
CHANNEL_RESPONSE=$(curl -s -X POST "$BASE_URL/api/scrape/channel" \
  -H "Content-Type: application/json" \
  -d '{
    "channel": "@TED",
    "maxVideos": 3
  }')

echo "$CHANNEL_RESPONSE" | jq
CHANNEL_JOB_ID=$(echo "$CHANNEL_RESPONSE" | jq -r '.jobId')
echo ""
echo "---"
echo ""

# 4. Check Job Status (Query)
echo "4. Check Job Status (Query Job)"
sleep 5
curl -s "$BASE_URL/api/jobs/$QUERY_JOB_ID" | jq
echo ""
echo "---"
echo ""

# 5. Check Job Status (Channel)
echo "5. Check Job Status (Channel Job)"
curl -s "$BASE_URL/api/jobs/$CHANNEL_JOB_ID" | jq
echo ""
echo "---"
echo ""

# 6. Get All Jobs
echo "6. Get All Jobs"
curl -s "$BASE_URL/api/jobs" | jq
echo ""
echo "---"
echo ""

# 7. Download Single Video
echo "7. Download Single Video"
curl -s -X POST "$BASE_URL/api/videos/download" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
  }' | jq
echo ""
echo "---"
echo ""

# 8. Get Statistics
echo "8. Get Statistics"
sleep 2
curl -s "$BASE_URL/api/stats" | jq
echo ""
echo "---"
echo ""

# 9. Get All Videos
echo "9. Get All Videos"
curl -s "$BASE_URL/api/videos?limit=5" | jq
echo ""

echo "=== Examples completed ==="

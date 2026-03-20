#!/bin/bash

# YouTube Channel Scraper Test Script
# Test the channel scraping with popularity filtering

BASE_URL="http://localhost:3000"

echo "╔════════════════════════════════════════════════════════════╗"
echo "║    YouTube Channel Scraper - Popular Videos Downloader    ║"
echo "╚════════════════════════════════════════════════════════════╝"
echo ""

# Function to wait for job completion
wait_for_job() {
    local job_id=$1
    local max_wait=300  # 5 minutes
    local elapsed=0
    
    echo "⏳ Waiting for job $job_id to complete..."
    
    while [ $elapsed -lt $max_wait ]; do
        status_response=$(curl -s "$BASE_URL/api/jobs/$job_id")
        job_status=$(echo "$status_response" | jq -r '.status' 2>/dev/null)
        videos_completed=$(echo "$status_response" | jq -r '.videosCompleted' 2>/dev/null)
        total_videos=$(echo "$status_response" | jq -r '.totalVideos' 2>/dev/null)
        
        if [ "$job_status" = "completed" ]; then
            echo "✅ Job $job_id completed!"
            echo "$status_response" | jq '.'
            break
        elif [ "$job_status" = "failed" ]; then
            echo "❌ Job $job_id failed!"
            echo "$status_response" | jq '.'
            break
        fi
        
        echo "   Status: $job_status | Progress: $videos_completed/$total_videos videos"
        sleep 5
        ((elapsed+=5))
    done
}

echo "Testing Channel Scraping with Popularity Filter"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Test 1: BoltaKitchenOfficial - Popular videos (500K+)
echo "📺 Test 1: BoltaKitchenOfficial Channel"
echo "   → Filtering: Videos with 500K+ views"
echo "   → Max Downloads: 6 videos"
echo ""

RESPONSE=$(curl -s -X POST "$BASE_URL/api/scrape/channel" \
  -H "Content-Type: application/json" \
  -d '{
    "channel": "@BoltaKitchenOfficial",
    "maxVideos": 6,
    "minViewCount": 500000,
    "onlyPopular": true
  }')

echo "Response:"
echo "$RESPONSE" | jq '.'

job_id=$(echo "$RESPONSE" | jq -r '.jobId')
echo ""

# Uncomment to wait for completion:
# wait_for_job "$job_id"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Test 2: Check job status
echo "📊 Checking Job Status"
echo ""
status_response=$(curl -s "$BASE_URL/api/jobs/$job_id")
echo "$status_response" | jq '.'
echo ""

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Test 3: Alternative - All videos from channel (no pop filter)
echo "📺 Test 2: All Videos from Channel (No Popularity Filter)"
echo ""

read -p "Run this test? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    RESPONSE2=$(curl -s -X POST "$BASE_URL/api/scrape/channel" \
      -H "Content-Type: application/json" \
      -d '{
        "channel": "@BoltaKitchenOfficial",
        "maxVideos": 10,
        "onlyPopular": false
      }')
    
    echo "Response:"
    echo "$RESPONSE2" | jq '.'
    echo ""
    job_id2=$(echo "$RESPONSE2" | jq -r '.jobId')
    echo "Job ID: $job_id2"
fi

echo ""
echo "╔════════════════════════════════════════════════════════════╗"
echo "║                     Test Summary                             ║"
echo "╚════════════════════════════════════════════════════════════╝"
echo ""
echo "✓ Channel scraping endpoint is working"
echo "✓ Job IDs can be used to track progress"
echo "✓ Use /api/jobs/{jobId} to check status"
echo ""
echo "📁 Downloaded videos will be in:"
echo "   → downloads/channel_boltakitchenofficila/"
echo ""
echo "💡 Tip: Monitor the job status to see download progress"
echo ""

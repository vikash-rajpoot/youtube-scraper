#!/bin/bash

echo "🚀 Starting YouTube Scraper..."
echo ""

# Kill any existing server on port 3000
lsof -ti:3000 | xargs kill -9 2>/dev/null

# Start the server
npm run dev &

# Wait for server to start
echo "⏳ Waiting for server to start..."
sleep 3

# Open browser
if command -v open &> /dev/null; then
    # macOS
    open http://localhost:3000
elif command -v xdg-open &> /dev/null; then
    # Linux
    xdg-open http://localhost:3000
elif command -v start &> /dev/null; then
    # Windows
    start http://localhost:3000
fi

echo ""
echo "✨ YouTube Scraper Dashboard"
echo "🌐 UI: http://localhost:3000"
echo "📡 API: http://localhost:3000/api"
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

# Keep the script running
wait

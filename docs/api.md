# API Reference

## Library endpoints

### GET /yt/top

Returns the most-watched videos from your history.

**Query parameters:**
- `n` (optional): Number of videos to return (default: 50, max: 200)
- `days` (optional): Filter to videos watched in the last N days
- `channel` (optional): Filter to a specific channel ID
- `group` (optional): Set to "channel" to group results by channel

**Response:**
```json
{
  "items": [
    {
      "id": "dQw4w9WgXcQ",
      "title": "Video title",
      "author": "Channel name",
      "authorId": "UCxxxxxxxxxxxxxxxxxxx",
      "len": 212,
      "published": 1234567890,
      "views": 1000000,
      "live": false,
      "count": 5,
      "at": 1234567890
    }
  ],
  "total": 10
}
```

**Example:**
```bash
curl "http://localhost:3010/api/p/yt/top?n=10&days=30"
```

### GET /yt/top/stats

Returns aggregate watch statistics.

**Query parameters:**
- `n` (optional): Number of top videos to consider (default: 10)

**Response:**
```json
{
  "totalWatches": 150,
  "uniqueVideos": 45,
  "avgWatches": 3.33,
  "topChannel": {
    "id": "UCxxxxxxxxxxxxxxxxxxx",
    "name": "Channel name",
    "watches": 25
  }
}
```

### GET /yt/hist

Returns watch history.

**Query parameters:**
- `n` (optional): Number of items to return (default: 40, max: 200)
- `o` (optional): Offset for pagination
- `q` (optional): Search query (matches title and author)
- `sort` (optional): Set to "frequency" to sort by watch count

**Response:**
```json
{
  "items": [
    {
      "id": "dQw4w9WgXcQ",
      "title": "Video title",
      "author": "Channel name",
      "authorId": "UCxxxxxxxxxxxxxxxxxxx",
      "len": 212,
      "published": 1234567890,
      "views": 1000000,
      "at": 1234567890
    }
  ],
  "total": 100
}
```

**Example with frequency sort:**
```bash
curl "http://localhost:3010/api/p/yt/hist?n=20&sort=frequency"
```

### POST /yt/pl/new

Creates a new playlist.

**Request body:**
```json
{
  "title": "My playlist",
  "type": "top-watched"  // optional: create auto-updating top watched playlist
}
```

**Response:**
```json
{
  "ok": true,
  "id": "HPxxxxxxxxxxxxxxxx",
  "playlist": {
    "title": "My playlist",
    "count": 0,
    "first": null,
    "updated": 1234567890
  }
}
```

**Example:**
```bash
curl -X POST "http://localhost:3010/api/p/yt/pl/new" \
  -H "Content-Type: application/json" \
  -d '{"title": "Top watched", "type": "top-watched"}'
```

## Notes

- All endpoints require authentication if the server has accounts enabled
- Top watched playlists with `type: "top-watched"` automatically update when watch history changes
- Shorts videos are excluded from top watched calculations
- Watch count is calculated from history entries (each entry represents one watch)
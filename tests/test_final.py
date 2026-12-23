#!/usr/bin/env python3
"""Final E2E test - tests core functionality without YouTube dependency."""
import json
import time
import urllib.request
import sys

SERVER_URL = "http://127.0.0.1:3011"


def api_get(path):
    req = urllib.request.Request(f"{SERVER_URL}{path}")
    with urllib.request.urlopen(req, timeout=5) as resp:
        return json.loads(resp.read().decode())


def api_post(path, data):
    req = urllib.request.Request(
        f"{SERVER_URL}{path}",
        data=json.dumps(data).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=5) as resp:
        return json.loads(resp.read().decode())


def test():
    print("Testing top-watched-videos (local data only)...")
    
    # 1. Add videos to history
    print("\n1. Adding videos to history...")
    videos = [
        {"id": "dQw4w9WgXcQ", "title": "Video 1", "author": "Author 1", "authorId": "UC1", "len": 212},
        {"id": "jNQXAC9IVRw", "title": "Video 2", "author": "Author 2", "authorId": "UC2", "len": 180},
        {"id": "9bZkp7q19f0", "title": "Video 3", "author": "Author 1", "authorId": "UC1", "len": 240},
    ]
    
    for vid in videos:
        api_post("/api/p/yt/watched", {"id": vid["id"], "watched": True, "meta": vid})
    
    print("   Added 3 videos")
    
    # 2. Query /yt/top
    print("\n2. Querying /yt/top...")
    top = api_get("/api/p/yt/top?n=10")
    assert "items" in top
    assert len(top["items"]) == 3
    print(f"   Got {len(top['items'])} videos")
    
    # 3. Test filters
    print("\n3. Testing filters...")
    top_channel = api_get("/api/p/yt/top?channel=UC1&n=10")
    assert all(item["authorId"] == "UC1" for item in top_channel["items"])
    print(f"   Channel filter: {len(top_channel['items'])} videos")
    
    top_grouped = api_get("/api/p/yt/top?group=channel&n=10")
    assert "groups" in top_grouped
    print(f"   Group filter: {len(top_grouped['groups'])} groups")
    
    # 4. Create playlist
    print("\n4. Creating playlist...")
    pl = api_post("/api/p/yt/pl/new", {"title": "My Playlist"})
    assert "id" in pl
    print(f"   Created playlist {pl['id']}")
    
    # 5. Stats
    print("\n5. Querying stats...")
    stats = api_get("/api/p/yt/top/stats")
    assert "totalVideos" in stats
    print(f"   Stats: {stats['totalVideos']} videos, {stats['uniqueChannels']} channels")
    
    # 6. History sort
    print("\n6. Testing history...")
    hist = api_get("/api/p/yt/hist?n=10")
    assert "items" in hist
    print(f"   History: {len(hist['items'])} items")
    
    print("\n✅ All tests passed!")


if __name__ == "__main__":
    try:
        test()
    except Exception as e:
        print(f"\n❌ Error: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
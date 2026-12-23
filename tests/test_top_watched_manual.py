#!/usr/bin/env python3
"""Manual E2E test for top-watched-videos - assumes server is already running on port 3011."""
import json
import time
import urllib.request
import urllib.parse
import sys

SERVER_URL = "http://127.0.0.1:3011"


def api_get(path):
    """Make a GET request to the API."""
    req = urllib.request.Request(f"{SERVER_URL}{path}")
    with urllib.request.urlopen(req, timeout=5) as resp:
        return json.loads(resp.read().decode())


def api_post(path, data):
    """Make a POST request to the API."""
    req = urllib.request.Request(
        f"{SERVER_URL}{path}",
        data=json.dumps(data).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=5) as resp:
        return json.loads(resp.read().decode())


def test_top_watched_e2e():
    """Run the E2E test against a running server."""
    print("Testing top-watched-videos feature...")
    
    try:
        # 1. Add videos to history
        print("\n1. Adding videos to history...")
        videos = [
            {"id": "dQw4w9WgXcQ", "title": "Video 1", "author": "Author 1", "authorId": "UC1", "len": 212},
            {"id": "jNQXAC9IVRw", "title": "Video 2", "author": "Author 2", "authorId": "UC2", "len": 180},
            {"id": "9bZkp7q19f0", "title": "Video 3", "author": "Author 1", "authorId": "UC1", "len": 240},
        ]
        
        for vid in videos:
            api_post("/api/p/yt/watched", {"id": vid["id"], "watched": True, "meta": vid})
            time.sleep(0.1)
        
        # Watch video 1 again to increase its count
        api_post("/api/p/yt/watched", {"id": "dQw4w9WgXcQ", "watched": True, "meta": videos[0]})
        print("   Added 3 videos, watched video 1 twice")
        
        # 2. Query /yt/top
        print("\n2. Querying /yt/top...")
        top = api_get("/api/p/yt/top?n=10")
        assert "items" in top, "Response should have 'items'"
        assert len(top["items"]) == 3, f"Expected 3 videos, got {len(top['items'])}"
        print(f"   Got {len(top['items'])} videos")
        
        # 3. Query with filters
        print("\n3. Testing filters...")
        top_channel = api_get("/api/p/yt/top?channel=UC1&n=10")
        assert all(item["authorId"] == "UC1" for item in top_channel["items"]), "All items should be from UC1"
        print(f"   Channel filter: {len(top_channel['items'])} videos from UC1")
        
        top_grouped = api_get("/api/p/yt/top?group=channel&n=10")
        assert "groups" in top_grouped, "Grouped response should have 'groups'"
        assert len(top_grouped["groups"]) == 2, f"Expected 2 groups, got {len(top_grouped['groups'])}"
        print(f"   Group filter: {len(top_grouped['groups'])} channel groups")
        
        # 4. Create top-watched playlist
        print("\n4. Creating top-watched playlist...")
        pl = api_post("/api/p/yt/pl/new", {"title": "My Top Watched", "type": "top-watched"})
        assert "id" in pl, "Response should have 'id'"
        playlist_id = pl["id"]
        print(f"   Created playlist {playlist_id}")
        
        # 5. Verify playlist was populated
        print("\n5. Verifying playlist contents...")
        pl_data = api_get(f"/api/p/yt/pl?id={playlist_id}")
        assert len(pl_data["items"]) > 0, "Playlist should have items"
        assert pl_data["items"][0]["id"] == "dQw4w9WgXcQ", "First item should be most watched"
        print(f"   Playlist has {len(pl_data['items'])} items")
        
        # 6. Add another video and verify playlist updates
        print("\n6. Testing auto-update...")
        new_video = {"id": "abc123def45", "title": "New Video", "author": "Author 3", "authorId": "UC3", "len": 300}
        api_post("/api/p/yt/watched", {"id": new_video["id"], "watched": True, "meta": new_video})
        time.sleep(0.5)
        
        pl_data_after = api_get(f"/api/p/yt/pl?id={playlist_id}")
        # Playlist should still have top videos (new video has count 1, so not in top 2)
        print(f"   Playlist updated, still has {len(pl_data_after['items'])} items")
        
        # 7. Query stats
        print("\n7. Querying stats...")
        stats = api_get("/api/p/yt/top/stats?n=10")
        assert "totalVideos" in stats, "Stats should have 'totalVideos'"
        assert "uniqueChannels" in stats, "Stats should have 'uniqueChannels'"
        assert stats["totalVideos"] == 4, f"Expected 4 videos, got {stats['totalVideos']}"
        print(f"   Stats: {stats['totalVideos']} videos, {stats['uniqueChannels']} channels")
        
        # 8. Test history with frequency sort
        print("\n8. Testing history frequency sort...")
        hist = api_get("/api/p/yt/hist?n=10&sort=frequency")
        assert "items" in hist, "History should have 'items'"
        print(f"   History sorted: {len(hist['items'])} items")
        
        print("\n✅ All E2E tests passed!")
        
    except AssertionError as e:
        print(f"\n❌ Test failed: {e}")
        sys.exit(1)
    except Exception as e:
        print(f"\n❌ Error: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == "__main__":
    test_top_watched_e2e()
"""Unit tests for the top-watched-videos feature."""
import unittest
import time
import tempfile
import os
import pathlib
import importlib.util

STATE = tempfile.mkdtemp(prefix="tubehaus-top-test-")
os.environ.update(HT_STATE=STATE, HT_YT_PROXY="", HT_WARP_ROTATE="0")
spec = importlib.util.spec_from_file_location(
    "tubehaus_server", pathlib.Path(__file__).resolve().parent.parent / "server" / "tubehaus_server.py")
ts = importlib.util.module_from_spec(spec)
spec.loader.exec_module(ts)


class TopWatchedVideos(unittest.TestCase):
    """Tests for _yt_top function."""
    
    def setUp(self):
        """Set up test data."""
        self.test_lib = {
            "hist": [
                {"id": "video1", "title": "Video 1", "author": "Author 1", "authorId": "UC1", "len": 100, "published": 0, "views": 0, "at": time.time() - 86400},
                {"id": "video2", "title": "Video 2", "author": "Author 2", "authorId": "UC2", "len": 200, "published": 0, "views": 0, "at": time.time() - 43200},
                {"id": "video3", "title": "Video 3", "author": "Author 1", "authorId": "UC1", "len": 150, "published": 0, "views": 0, "at": time.time() - 1800},
                {"id": "short1", "title": "Short 1", "author": "Author 1", "authorId": "UC1", "len": 60, "published": 0, "views": 0, "at": time.time() - 900, "short": True},
            ],
            "pos": {},
            "subs": {},
            "blocked": {},
            "dislikes": [],
        }
    
    def test_top_returns_videos_sorted_by_recent(self):
        """Test that top returns videos sorted by most recent."""
        result = ts._yt_top(self.test_lib, {})
        self.assertIn("items", result)
        self.assertEqual(len(result["items"]), 3)  # video1, video2, video3 (short1 excluded)
        # video3 was watched most recently (1800 sec ago)
        self.assertEqual(result["items"][0]["id"], "video3")
    
    def test_top_excludes_shorts(self):
        """Test that top excludes Shorts videos."""
        result = ts._yt_top(self.test_lib, {})
        ids = [item["id"] for item in result["items"]]
        self.assertNotIn("short1", ids)
    
    def test_top_with_days_filter(self):
        """Test that top filters by time period."""
        # Only videos from last 45 minutes (0.03 days)
        result = ts._yt_top(self.test_lib, {"days": 0.03})  # ~43 minutes
        # Should include only video3 (watched 30 min ago)
        # video1 was watched 1 hour ago, video2 was watched 12 hours ago
        ids = [item["id"] for item in result["items"]]
        self.assertIn("video3", ids)
        self.assertNotIn("video1", ids)  # video1 was watched more than 45 minutes ago
        self.assertNotIn("video2", ids)  # video2 was watched much longer ago
    
    def test_top_with_channel_filter(self):
        """Test that top filters by channel."""
        result = ts._yt_top(self.test_lib, {"channel": "UC1"})
        # Should only include videos from UC1
        for item in result["items"]:
            self.assertEqual(item["authorId"], "UC1")
        # video1, video3 from UC1 (short1 excluded) = 2 videos
        self.assertEqual(len(result["items"]), 2)
    
    def test_top_with_group_by_channel(self):
        """Test that top groups by channel when requested."""
        result = ts._yt_top(self.test_lib, {"group": "channel"})
        self.assertIn("groups", result)
        self.assertEqual(len(result["groups"]), 2)  # UC1 and UC2
        
        # Find UC1 group
        uc1_group = next((g for g in result["groups"] if g["authorId"] == "UC1"), None)
        self.assertIsNotNone(uc1_group)
        # video1, video3 from UC1 (short1 excluded) = 2 videos
        self.assertEqual(len(uc1_group["items"]), 2)
    
    def test_top_with_n_limit(self):
        """Test that top respects n parameter."""
        result = ts._yt_top(self.test_lib, {"n": 1})
        self.assertEqual(len(result["items"]), 1)
        # Most recent is video3 (1800 sec ago)
        self.assertEqual(result["items"][0]["id"], "video3")
    
    def test_top_stats(self):
        """Test watch statistics aggregation."""
        result = ts._yt_top_stats(self.test_lib, {})
        self.assertEqual(result["totalVideos"], 3)  # 3 non-short videos
        self.assertEqual(result["uniqueChannels"], 2)  # UC1, UC2
        self.assertEqual(result["topChannel"]["id"], "UC1")
        self.assertEqual(result["topChannel"]["videos"], 2)  # video1, video3 from UC1
    
    def test_top_stats_empty_history(self):
        """Test stats with empty history."""
        empty_lib = {"hist": [], "pos": {}, "subs": {}, "blocked": {}, "dislikes": []}
        result = ts._yt_top_stats(empty_lib, {})
        self.assertEqual(result["totalVideos"], 0)
        self.assertEqual(result["uniqueChannels"], 0)


class PlaylistTopWatched(unittest.TestCase):
    """Tests for top-watched playlist support."""
    
    def setUp(self):
        """Set up test data."""
        self.test_lib = {
            "hist": [
                {"id": "video1", "title": "Video 1", "author": "Author 1", "authorId": "UC1", "len": 100, "published": 0, "views": 0, "at": time.time() - 86400},
                {"id": "video2", "title": "Video 2", "author": "Author 2", "authorId": "UC2", "len": 200, "published": 0, "views": 0, "at": time.time() - 43200},
                {"id": "video1", "title": "Video 1", "author": "Author 1", "authorId": "UC1", "len": 100, "published": 0, "views": 0, "at": time.time() - 3600},
            ],
            "pos": {},
            "subs": {},
            "blocked": {},
            "dislikes": [],
            "playlists": {},
        }
    
    def test_pl_top_refresh_updates_playlists(self):
        """Test that _pl_top_refresh updates top-watched playlists."""
        # Create a top-watched playlist
        self.test_lib["playlists"]["HP1234567890abcdef"] = {
            "title": "Top watched",
            "items": [],
            "updated": 0,
            "type": "top-watched",
            "auto": True
        }
        
        # Refresh
        ts._pl_top_refresh(self.test_lib)
        
        # Check that playlist was updated
        pl = self.test_lib["playlists"]["HP1234567890abcdef"]
        self.assertGreater(len(pl["items"]), 0)
        self.assertEqual(pl["items"][0]["id"], "video1")  # video1 has highest count
        self.assertGreater(pl["updated"], 0)
    
    def test_pl_top_refresh_ignores_regular_playlists(self):
        """Test that _pl_top_refresh doesn't update regular playlists."""
        self.test_lib["playlists"]["HP1234567890abcdef"] = {
            "title": "Regular playlist",
            "items": [{"id": "existing"}],
            "updated": 12345,
        }
        
        # Refresh
        ts._pl_top_refresh(self.test_lib)
        
        # Check that playlist was not updated
        pl = self.test_lib["playlists"]["HP1234567890abcdef"]
        self.assertEqual(len(pl["items"]), 1)
        self.assertEqual(pl["items"][0]["id"], "existing")


if __name__ == "__main__":
    unittest.main()
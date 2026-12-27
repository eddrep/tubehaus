/* Ordinary video results shared by the standalone app and diagnostic. */
function tubeHausVideoResults(data) {
  'use strict';
  var videos = [];
  var contents = data.contents || {};
  var layout = contents.twoColumnSearchResultsRenderer || {};
  var sections = (layout.primaryContents || {}).sectionListRenderer || {};
  var seen = new Set();
  function add(item) {
    var video = item.videoRenderer;
    var lockup = item.lockupViewModel;
    var id, title, thumbnails;
    if (video) {
      id = video.videoId;
      thumbnails = video.thumbnail && video.thumbnail.thumbnails;
      title = video.title && (video.title.simpleText ||
        (video.title.runs || []).map(function (run) { return run.text; }).join(''));
    } else if (lockup && lockup.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO') {
      id = lockup.contentId;
      var image = (lockup.contentImage || {}).thumbnailViewModel || {};
      thumbnails = (image.image || {}).sources;
      var meta = (lockup.metadata || {}).lockupMetadataViewModel || {};
      title = meta.title && meta.title.content;
    }
    if (!id || !/^[\w-]{11}$/.test(id) || !title || seen.has(id)) return;
    seen.add(id);
    var images = (thumbnails || []).filter(function (image) { return /^https:\/\//.test(image.url); });
    var preview = images.find(function (image) { return image.width >= 320; }) || images[images.length - 1];
    videos.push({ id: id, title: title, thumbnail: preview ? preview.url : '' });
  }
  (sections.contents || []).forEach(function (section) {
    var group = section.itemSectionRenderer || {};
    (group.contents || []).forEach(add);
  });
  return videos;
}

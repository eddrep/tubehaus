(function () {
  'use strict';
  var video = document.getElementById('player');
  var results = document.getElementById('results');
  var stream = document.getElementById('stream');
  function log(message) {
    results.textContent += new Date().toISOString().slice(11, 19) + ' ' + message + '\n';
    console.log(message);
  }
  document.getElementById('runtime').textContent = navigator.userAgent;
  log('Локальная страница запущена: ' + location.protocol);
  log('MP4/H.264/AAC: ' + (video.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"') || 'не заявлено'));
  log('MediaSource: ' + typeof window.MediaSource);
  function request(endpoint, body, callback) {
    var controller = new AbortController();
    var timeout = setTimeout(function () { controller.abort(); }, 20000);
    body.context = { client: { clientName: 'WEB', clientVersion: '2.20261210.10.00' } };
    fetch('https://www.youtube.com/youtubei/v1/' + endpoint + '?prettyPrint=false', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: controller.signal
    }).then(function (response) {
      log(endpoint + ': HTTP ' + response.status);
      if (response.ok) return response.json().then(callback);
    }).catch(function (error) {
      log(endpoint + ': ' + (error.name === 'AbortError' ? 'тайм-аут' : error.message));
    }).then(function () { clearTimeout(timeout); });
  }
  var matches = document.getElementById('matches');
  var searchSequence = 0;
  function showMatches(data) {
    tubeHausVideoResults(data).forEach(function (item) {
      var button = document.createElement('button');
      button.textContent = item.title;
      button.dataset.videoId = item.id;
      button.onclick = function () {
        document.getElementById('videoId').value = item.id;
        openYoutube(item.id);
      };
      matches.appendChild(button);
    });
    if (matches.firstChild) matches.firstChild.focus();
    else matches.textContent = 'Видео не найдены';
  }
  document.getElementById('search').onclick = function () {
    var query = document.getElementById('query').value.trim();
    var sequence = ++searchSequence;
    matches.textContent = '';
    if (!query) return;
    request('search', { query: query }, function (data) {
      if (sequence !== searchSequence) return;
      showMatches(data);
      log('Найдено видео: ' + matches.querySelectorAll('button').length);
    });
  };
  document.getElementById('metadata').onclick = function () {
    var id = document.getElementById('videoId').value.trim();
    if (!/^[\w-]{11}$/.test(id)) { log('Введите корректный ID видео'); return; }
    request('player', { videoId: id }, function (data) {
      var status = data.playabilityStatus || {};
      var details = data.videoDetails || {};
      log('Видео: ' + (details.title || id) + '; доступность: ' + (status.status || 'неизвестно'));
      if (status.reason) log(status.reason);
      var formats = (data.streamingData || {}).formats || [];
      var format = formats.find(function (item) {
        return item.url && item.mimeType && video.canPlayType(item.mimeType);
      });
      if (format) { stream.value = format.url; log('Совместимый поток: ' + format.mimeType); }
      else log('Прямой совместимый поток не найден');
    });
  };
  document.getElementById('embed').onclick = function () {
    var id = document.getElementById('videoId').value.trim();
    if (!/^[\w-]{11}$/.test(id)) { log('Введите корректный ID видео'); return; }
    location.href = 'embed.html?id=' + encodeURIComponent(id);
  };
  function openYoutube(id) {
    if (!/^[\w-]{11}$/.test(id)) { log('Введите корректный ID видео'); return; }
    var appId = '9Ur5IzDKqV.TizenYouTube';
    var url = 'https://www.youtube.com/watch?v=' + id;
    log('Открываем видео ' + id + ' в YouTube');
    try {
      var payload = new tizen.ApplicationControlData('PAYLOAD', ['#play?v=' + id]);
      var control = new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/view',
        url, null, null, [payload]);
      tizen.application.launchAppControl(control, appId, function () {
        log('Телевизор принял запрос на запуск YouTube');
      }, function (error) { log('Не удалось открыть YouTube: ' + error.message); });
    } catch (error) { log('Ошибка запуска YouTube: ' + error.message); }
  }
  document.getElementById('openYoutube').onclick = function () {
    openYoutube(document.getElementById('videoId').value.trim());
  };
  document.getElementById('play').onclick = function () {
    if (!/^https:\/\//i.test(stream.value)) { log('Введите HTTPS URL доступного видео'); return; }
    video.src = stream.value;
    var playing = video.play();
    if (playing && playing.catch) playing.catch(function (error) { log('play: ' + error.message); });
  };
  document.getElementById('seek').onclick = function () {
    if (isFinite(video.duration)) video.currentTime = Math.min(video.currentTime + 30, video.duration);
  };
  ['loadedmetadata', 'playing', 'pause', 'seeked', 'ended', 'error'].forEach(function (event) {
    video.addEventListener(event, function () {
      log(event + ': ' + Math.round(video.currentTime) + ' с' + (video.error ? ', код ' + video.error.code : ''));
    });
  });
  var minuteLogged = false;
  video.addEventListener('timeupdate', function () {
    if (video.currentTime >= 60 && !minuteLogged) { minuteLogged = true; log('Позиция достигла 60 секунд'); }
  });
  video.addEventListener('loadstart', function () { minuteLogged = false; });
  document.addEventListener('keydown', function (event) {
    if (event.keyCode === 10009 && window.tizen) window.tizen.application.getCurrentApplication().exit();
    if (event.keyCode !== 38 && event.keyCode !== 40) return;
    var controls = Array.prototype.slice.call(document.querySelectorAll('input, button, video'));
    var index = controls.indexOf(document.activeElement);
    var next = Math.max(0, Math.min(controls.length - 1, index + (event.keyCode === 38 ? -1 : 1)));
    event.preventDefault();
    controls[next].focus();
  });
  document.getElementById('query').focus();
}());

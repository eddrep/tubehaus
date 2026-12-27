(function () {
  'use strict';
  var status = document.getElementById('status');
  var play = document.getElementById('play');
  var id = new URLSearchParams(location.search).get('id') || '';
  var player;
  var timeout;
  function display(text) { status.textContent = text; console.log(text); }
  function back() { location.replace('index.html'); }
  document.getElementById('back').onclick = back;
  document.addEventListener('keydown', function (e) { if (e.keyCode === 10009) back(); });
  play.disabled = true;
  if (!/^[\w-]{11}$/.test(id)) { display('Некорректный ID видео'); return; }
  var appId = tizen.application.getCurrentApplication().appInfo.id;
  var identity = 'https://' + appId.toLowerCase();
  play.onclick = function () { player.playVideo(); };
  window.onYouTubeIframeAPIReady = function () {
    display('API загружен, ожидание плеера');
    player = new YT.Player('player', { videoId: id, width: 960, height: 540,
      playerVars: { playsinline: 1, widget_referrer: identity },
      events: {
        onReady: function () { clearTimeout(timeout); display('Плеер готов'); play.disabled = false; play.focus(); },
        onStateChange: function (e) { display('Состояние ' + e.data + ', позиция ' + Math.floor(player.getCurrentTime()) + ' с'); },
        onError: function (e) { clearTimeout(timeout); display('Ошибка YouTube ' + e.data); },
        onAutoplayBlocked: function () { display('Нажмите кнопку воспроизведения в плеере'); }
      }
    });
  };
  var script = document.createElement('script');
  script.src = 'https://www.youtube.com/iframe_api';
  script.onerror = function () { clearTimeout(timeout); display('Не удалось загрузить YouTube IFrame API'); };
  timeout = setTimeout(function () { display('Плеер не ответил за 25 секунд'); }, 25000);
  document.head.appendChild(script);
}());

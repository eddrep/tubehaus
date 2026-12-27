import '../../../scripts/tv-polyfills.js';
import { libAll, libQuery, libPost } from '../../../web/y/locallib.js';
import { isWatchedPos } from '../../../web/y/watched.js';

(function () {
  'use strict';
  function el(id) { return document.getElementById(id); }
  var query = el('query'), catalog = el('catalog'), watch = el('watch'), results = el('results');
  var status = el('status'), toggle = el('toggle');
  var origin, frame, selected, request, playerTimer;
  var setupFailure = '';
  var history = el('history'), historyItems = el('historyItems'), historyLimit = 30;
  var selectedItem, lastPosition, lastWrite, privateMode = false;
  try { privateMode = localStorage.getItem('tubehaus.private') === '1'; } catch (error) {}
  function updatePrivate() {
    el('private').textContent = 'Инкогнито: ' + (privateMode ? 'вкл.' : 'выкл.');
    el('private').setAttribute('aria-pressed', String(privateMode));
  }
  updatePrivate();
  el('private').onclick = function () {
    privateMode = !privateMode;
    updatePrivate();
    try { localStorage.setItem('tubehaus.private', privateMode ? '1' : '0'); }
    catch (error) { el('notice').textContent = 'Настройка действует до выхода из приложения.'; }
  };
  var externalPlayerEnabled = false;
  try { externalPlayerEnabled = localStorage.getItem('tubehaus.externalPlayer') === '1'; } catch (error) {}
  function updateExternalPlayer() {
    el('manualQuality').hidden = !externalPlayerEnabled;
    el('externalPlayer').setAttribute('aria-pressed', String(externalPlayerEnabled));
    el('externalPlayer').textContent = 'Показывать кнопку «Качество в YouTube»: ' + (externalPlayerEnabled ? 'вкл.' : 'выкл.');
  }
  updateExternalPlayer();
  function showSettings(open) {
    el('playerSettings').hidden = !open;
    el('settings').setAttribute('aria-expanded', String(open));
    el(open ? 'externalPlayer' : 'settings').focus();
  }
  el('settings').onclick = function () { showSettings(el('playerSettings').hidden); };
  el('externalPlayer').onclick = function () {
    externalPlayerEnabled = !externalPlayerEnabled;
    updateExternalPlayer();
    try { localStorage.setItem('tubehaus.externalPlayer', externalPlayerEnabled ? '1' : '0'); }
    catch (error) { el('notice').textContent = 'Настройка действует до выхода из приложения.'; }
  };
  function positionFor(id) {
    var params = new URLSearchParams();
    params.set('ids', id);
    return libQuery('pos', params)[id];
  }
  function savePosition(force) {
    if (privateMode || !lastPosition || !selectedItem) return;
    if (!force && Date.now() - lastWrite < 5000) return;
    lastWrite = Date.now();
    try {
      libPost('pos', { id: selectedItem.id, t: lastPosition.t, len: lastPosition.len,
        meta: { id: selectedItem.id, title: selectedItem.title, len: lastPosition.len } });
    } catch (error) { status.textContent = 'Не удалось сохранить позицию в памяти телевизора.'; }
  }
  window.addEventListener('pagehide', function () { savePosition(true); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) savePosition(true); });
  function renderHistory() {
    historyItems.textContent = '';
    var library = libAll();
    var items = library.hist.slice(0, historyLimit);
    items.forEach(function (item) { historyItems.appendChild(videoCard(item, library.pos[item.id])); });
    if (!items.length) historyItems.textContent = 'История пока пуста.';
    el('more').hidden = items.length >= library.hist.length;
  }
  function libraryView(open) {
    results.hidden = open;
    history.hidden = !open;
    el('library').setAttribute('aria-pressed', String(open));
    el('notice').textContent = '';
    if (open) { historyLimit = 30; renderHistory(); (historyItems.firstElementChild || el('library')).focus(); }
  }
  el('library').onclick = function () { libraryView(history.hidden); };
  el('more').onclick = function () {
    var firstNew = historyItems.children.length;
    historyLimit += 30;
    renderHistory();
    if (historyItems.children[firstNew]) historyItems.children[firstNew].focus();
  };

  var qualityLabels = { tiny: '144p', small: '240p', medium: '360p', large: '480p', hd720: '720p',
    hd1080: '1080p', hd1440: '1440p', hd2160: '2160p', hd2880: '2880p', highres: 'Высокое' };
  var worker = new Worker('local-player-worker.js');
  function failSetup() {
    setupFailure = 'Телевизору не удалось запустить встроенный плеер.';
    if (!watch.hidden) status.textContent = setupFailure;
  }
  worker.onerror = failSetup;
  worker.onmessage = function (event) {
    var port = event.data.port;
    if (!Number.isInteger(port) || port < 1 || port > 65535) { failSetup(); return; }
    origin = 'http://127.0.0.1:' + port;
    if (selected && !watch.hidden && !frame) loadPlayer();
  };
  var page = new XMLHttpRequest();
  page.open('GET', 'player.html');
  page.onload = function () { if (page.responseText) worker.postMessage(page.responseText); else failSetup(); };
  page.onerror = failSetup;
  page.send();

  function loadPlayer() {
    frame = document.createElement('iframe');
    frame.title = 'Видеоплеер';
    frame.setAttribute('allow', 'autoplay; fullscreen');
    frame.tabIndex = -1;
    var pos = privateMode ? null : positionFor(selectedItem.id);
    var start = pos && !isWatchedPos(pos) ? Math.max(0, Math.floor(pos[0])) : 0;
    frame.src = origin + '/player#id=' + encodeURIComponent(selectedItem.id) + '&start=' + start;
    el('videoSurface').appendChild(frame);
    playerTimer = setTimeout(function () { status.textContent = 'Плеер не ответил. Вернитесь к поиску и откройте видео ещё раз.'; }, 25000);
  }
  function showVideo(button, item) {
    selectedItem = item;
    lastPosition = null;
    lastWrite = 0;
    selected = button;
    el('quality').textContent = 'Качество: авто';
    catalog.hidden = true;
    watch.hidden = false;
    el('title').textContent = item.title;
    status.textContent = setupFailure || 'Загрузка видео…';
    toggle.textContent = 'Воспроизвести';
    elapsed = 0;
    duration = 0;
    isLive = false;
    el('transportPlay').textContent = toggle.textContent;
    el('screen').focus();
    if (origin) loadPlayer();
  }
  var fullscreen = false;
  var transport = el('transport'), seek = el('seek');
  var elapsed = 0, duration = 0, preview = null, isLive = false;
  function clockTime(seconds) {
    var minutes = Math.floor(seconds / 60);
    var prefix = minutes >= 60 ? Math.floor(minutes / 60) + ':' : '';
    return prefix + (prefix ? String(minutes % 60).padStart(2, '0') : minutes) + ':' +
      String(Math.floor(seconds % 60)).padStart(2, '0');
  }
  function drawTransport() {
    var value = preview === null ? elapsed : preview;
    seek.max = duration;
    seek.value = value;
    seek.disabled = !duration;
    seek.setAttribute('aria-valuetext', clockTime(value));
    el('elapsed').textContent = clockTime(value);
    el('duration').textContent = duration ? clockTime(duration) : '—';
    el('seekHint').textContent = duration ? '← → выбрать момент · OK подтвердить · Назад закрыть' :
      (isLive ? 'Прямой эфир' : 'Ожидание длительности видео…');
  }
  function openTransport() {
    transport.hidden = false;
    drawTransport();
    (duration ? seek : el('transportPlay')).focus();
  }
  function closeTransport() {
    preview = null;
    transport.hidden = true;
    el('screen').focus();
  }
  function moveSeek(direction, repeat) {
    if (!duration) return;
    var step = repeat ? 30 : 10;
    preview = Math.max(0, Math.min(duration, (preview === null ? elapsed : preview) + step * direction));
    drawTransport();
  }
  seek.oninput = function () { preview = Number(seek.value); drawTransport(); };
  el('transportPlay').onclick = function () { toggle.click(); };
  function setFullscreen(active) {
    fullscreen = active;
    document.body.classList.toggle('fullscreen', active);
    el(active ? 'screen' : 'expand').focus();
  }
  el('expand').onclick = function () { setFullscreen(true); };
  el('manualQuality').onclick = function () {
    if (!externalPlayerEnabled || !selectedItem) return;
    savePosition(true);
    var url = 'https://www.youtube.com/tv#/watch?v=' + encodeURIComponent(selectedItem.id);
    window.location.assign(url);
  };
  function back() {
    if (!transport.hidden) { closeTransport(); return; }
    if (fullscreen) { setFullscreen(false); return; }
    if (watch.hidden && !el('playerSettings').hidden) { showSettings(false); return; }
    if (watch.hidden && !history.hidden) { libraryView(false); el('library').focus(); return; }
    if (watch.hidden) { if (window.tizen) tizen.application.getCurrentApplication().exit(); return; }
    savePosition(true);
    lastPosition = null;
    clearTimeout(playerTimer);
    if (frame) { frame.remove(); frame = null; }
    watch.hidden = true;
    catalog.hidden = false;
    if (!history.hidden) {
      renderHistory();
      selected = historyItems.querySelector('[data-video-id="' + selectedItem.id + '"]') || el('library');
    }
    if (selected) selected.focus();
  }
  window.addEventListener('message', function (event) {
    if (!frame || event.origin !== origin || event.source !== frame.contentWindow || !event.data) return;
    var message = event.data;
    if (message.type === 'live') {
      isLive = true;
      duration = elapsed = 0;
      preview = null;
      if (!transport.hidden) { drawTransport(); el('transportPlay').focus(); }
      return;
    }
    if (message.type === 'position') {
      var pos = message.value;
      if (!pos || !Number.isFinite(pos.t) || !Number.isFinite(pos.len) || pos.t < 0 || pos.len <= 0) return;
      var firstDuration = !duration;
      duration = pos.len;
      elapsed = Math.min(duration, pos.t);
      if (!transport.hidden) {
        drawTransport();
        if (firstDuration) seek.focus();
      }
      if (!privateMode && pos.t >= 1) {
        lastPosition = { t: Math.min(pos.t, pos.len), len: pos.len };
        savePosition(pos.force === true);
      }
      return;
    }
    if (message.type === 'quality') {
      var label = qualityLabels[message.value];
      el('quality').textContent = label ? 'Качество: авто · ' + label : 'Качество: авто';
      return;
    }
    clearTimeout(playerTimer);
    if (message.type === 'back') { back(); return; }
    if (message.type === 'ready') status.textContent = 'Плеер готов';
    if (message.type === 'blocked') status.textContent = 'Нажмите «Воспроизвести»';
    if (message.type === 'error') {
      if (!transport.hidden) closeTransport();
      if (fullscreen) setFullscreen(false);
      status.textContent = message.value;
    }
    if (message.type === 'state') {
      var playing = message.value === 1;
      toggle.textContent = playing ? 'Пауза' : 'Воспроизвести';
      el('transportPlay').textContent = toggle.textContent;
      if (message.value === 1 || message.value === 2) status.textContent = '';
      if (message.value === 0) status.textContent = 'Просмотр завершён';
    }
  });
  ['toggle', 'rewind', 'forward'].forEach(function (command) {
    el(command).onclick = function () { if (frame) frame.contentWindow.postMessage(command, origin); };
  });
  el('back').onclick = back;

  function videoCard(item, pos) {
    var button = document.createElement('button');
    button.className = 'video-card';
    var image = document.createElement('img');
    image.alt = '';
    var fallback = 'https://i.ytimg.com/vi/' + item.id + '/mqdefault.jpg';
    image.onerror = function () {
      if (image.src !== fallback) image.src = fallback;
      else image.style.visibility = 'hidden';
    };
    image.src = item.thumbnail || fallback;
    var title = document.createElement('span');
    title.textContent = item.title;
    button.appendChild(image);
    if (pos && pos[0] > 0) {
      var progress = document.createElement('small');
      progress.textContent = isWatchedPos(pos) ? 'Просмотрено' : 'Продолжить с ' +
        Math.floor(pos[0] / 60) + ':' + String(pos[0] % 60).padStart(2, '0');
      title.appendChild(progress);
    }
    button.appendChild(title);
    button.dataset.videoId = item.id;
    button.onclick = function () { showVideo(button, item); };
    return button;
  }
  el('search').onsubmit = function (event) {
    event.preventDefault();
    if (request) {
      request.abort();
      request = null;
    }
    libraryView(false);
    var term = query.value.trim();
    results.textContent = '';
    if (!term) { el('notice').textContent = ''; query.focus(); return; }
    el('notice').textContent = 'Идёт поиск…';
    var controller = new AbortController();
    request = controller;
    var timeout = setTimeout(function () { controller.abort(); }, 20000);
    fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
      body: JSON.stringify({ query: term, context: { client: { clientName: 'WEB', clientVersion: '2.20261210.10.00' } } })
    }).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).then(function (data) {
      if (request !== controller) return;
      var items = tubeHausVideoResults(data);
      items.forEach(function (item) { results.appendChild(videoCard(item)); });
      el('notice').textContent = items.length ? '' : 'Видео не найдены';
      if (history.hidden && !catalog.hidden && results.firstChild) results.firstChild.focus();
    }).catch(function () {
      if (request === controller) el('notice').textContent = 'Поиск недоступен. Проверьте интернет и нажмите «Найти» ещё раз.';
    }).then(function () { clearTimeout(timeout); });
  };
  document.addEventListener('keydown', function (event) {
    if (event.keyCode === 10009) { event.preventDefault(); back(); return; }
    var key = event.keyCode;
    if (!transport.hidden) {
      if ([13, 27, 37, 38, 39, 40].indexOf(key) < 0) return;
      event.preventDefault();
      if (key === 27) closeTransport();
      if (key === 38 && duration) seek.focus();
      if (key === 40) el('transportPlay').focus();
      if (key === 37 || key === 39) {
        if (duration) seek.focus();
        moveSeek(key === 37 ? -1 : 1, event.repeat);
      }
      if (key === 13 && !event.repeat) {
        if (document.activeElement === el('transportPlay')) { toggle.click(); return; }
        if (preview !== null && frame) frame.contentWindow.postMessage({ seekTo: preview }, origin);
        closeTransport();
      }
      return;
    }
    if (!watch.hidden && (fullscreen || document.activeElement === el('screen'))) {
      if (key === 13 || (fullscreen && key >= 37 && key <= 40)) {
        event.preventDefault();
        if (!event.repeat) openTransport();
        return;
      }
      if (fullscreen && key === 27) { event.preventDefault(); setFullscreen(false); return; }
    }
    if (key < 37 || key > 40 || (document.activeElement === query && (key === 37 || key === 39))) return;
    var section = watch.hidden ? catalog : watch;
    var controls = Array.prototype.filter.call(section.querySelectorAll('#screen, input, button'), function (control) { return control.offsetWidth > 0; });
    var index = Array.prototype.indexOf.call(controls, document.activeElement);
    var next = Math.max(0, Math.min(controls.length - 1, index + (key === 37 || key === 38 ? -1 : 1)));
    event.preventDefault();
    controls[next].focus();
  });
  query.focus();
}());

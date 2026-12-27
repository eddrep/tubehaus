(function () {
  'use strict';
  var retry = document.getElementById('retry');
  var status = document.getElementById('status');
  function failed() {
    status.textContent = 'Не удалось открыть TubeHaus TV. Проверьте, что приложение установлено.';
    retry.hidden = false;
    retry.focus();
  }
  function launch() {
    retry.hidden = true;
    status.textContent = 'Открывается TubeHaus…';
    try {
      tizen.application.launch('THausLocal.TubeHaus', function () {
        tizen.application.getCurrentApplication().exit();
      }, failed);
    } catch (error) { failed(); }
  }
  document.addEventListener('keydown', function (event) {
    if (event.keyCode === 10009) tizen.application.getCurrentApplication().exit();
  });
  retry.onclick = launch;
  launch();
}());

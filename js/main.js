// Screen routing: home → host (TV) or join (phone).
(function () {
  'use strict';
  const { $, startSnow, toast } = FX;

  function show(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    scrollTo(0, 0);
  }

  const params = new URLSearchParams(location.search);
  const room = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const small = Math.min(innerWidth, innerHeight) < 600;
  startSnow(small ? 50 : 120);

  Host.bindEditor();

  $('#hostBtn').onclick = () => { show('screen-host'); Host.start(); };
  $('#goJoinBtn').onclick = () => { show('screen-join'); Player.setupForm(''); $('#jCode').focus(); };
  $('#joinBack').onclick = () => { history.replaceState(null, '', location.pathname); show('screen-home'); };

  $('#musicBtn').onclick = () => {
    Sound.init();
    Sound.music(!Sound.musicOn);
    $('#musicBtn').classList.toggle('off', !Sound.musicOn);
  };
  $('#fsBtn').onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => toast('Full screen isn\'t allowed here.'));
  };

  if (room) { show('screen-join'); Player.setupForm(room); }
  else if (params.has('host')) { show('screen-host'); Host.start(); } // bookmarkable TV link: ?host
})();

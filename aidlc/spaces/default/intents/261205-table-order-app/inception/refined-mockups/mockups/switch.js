(function () {
  var buttons = [].slice.call(document.querySelectorAll('[data-show]'));
  var states = [].slice.call(document.querySelectorAll('.mock-state'));
  function show(id) {
    states.forEach(function (s) { s.hidden = s.id !== id; });
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-show') === id)); });
  }
  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      var id = b.getAttribute('data-show');
      show(id);
      try { history.replaceState(null, '', '?state=' + id); } catch (e) { /* file:// in some browsers */ }
    });
  });
  var q = new URLSearchParams(location.search).get('state');
  show(q && document.getElementById(q) ? q : states[0].id);
})();

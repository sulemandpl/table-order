/* Mockup state switcher (mockup chrome, not part of the app). Same behaviour as v1's:
   a button with data-show="<id>" shows the .mock-state with that id; ?state=<id> opens it directly. */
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

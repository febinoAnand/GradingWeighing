/* =========================================================
   View mode: "mobile" or "web" (chosen on the login page)
   Loaded in <head> of every page so the layout is set before paint.
   - mobile : always the phone layout; on a wide screen it is shown
              in a centred phone-width frame.
   - web    : full responsive layout (sidebar on laptops, compact
              sidebar on tablets, phone layout on small screens).
   ========================================================= */
(function () {
  var KEY = 'viewMode';
  var root = document.documentElement;

  function apply() {
    var mode = localStorage.getItem(KEY);
    var w = window.innerWidth;
    var mobile = mode === 'mobile' || w < 768;
    root.classList.toggle('is-mobile', mobile);
    root.classList.toggle('phone-frame', mode === 'mobile' && w > 500);
  }

  window.getViewMode = function () { return localStorage.getItem(KEY); };
  window.setViewMode = function (mode) { localStorage.setItem(KEY, mode); apply(); };

  apply();
  window.addEventListener('resize', apply);

  // No view chosen yet → go to the login page, which asks first.
  var onLogin = /(^|\/)(index\.html)?$/.test(location.pathname);
  if (!localStorage.getItem(KEY) && !onLogin) location.replace('index.html');
})();

// Runs before first paint so the page never flashes the wrong theme.
;(function () {
  var saved = null
  try {
    saved = localStorage.getItem('openutils:theme')
  } catch (e) {}
  var dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  document.documentElement.classList.toggle('dark', dark)
})()

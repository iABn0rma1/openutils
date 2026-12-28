// Runs before first paint so the page never flashes the wrong theme.
;(function () {
  var saved = null
  try {
    saved = localStorage.getItem('openutils:theme')
  } catch (e) {}
  var dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  document.documentElement.classList.toggle('dark', dark)

  // Markdown Studio: hide the prerendered page until the right document is ready.
  if (/^\/markdown-studio\/?$/.test(location.pathname)) {
    var last = null
    var seen = '1'
    try {
      last = localStorage.getItem('openutils:md-last')
      seen = localStorage.getItem('openutils:md-seen')
    } catch (e) {}
    var handed = false
    try {
      handed = !!sessionStorage.getItem('openutils:handoff')
    } catch (e) {}
    if (last || handed || /^#s=/.test(location.hash)) document.documentElement.classList.add('md-wait')
    else if (!seen && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.classList.add('md-intro')
  }
})()

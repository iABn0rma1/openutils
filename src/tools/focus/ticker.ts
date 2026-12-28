// Browsers slow down timers in tabs nobody is looking at, by up to a minute. Timers in a worker keep time.
setInterval(() => postMessage(0), 250)

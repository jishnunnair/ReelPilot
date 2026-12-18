const button = document.getElementById('toggle')
button.addEventListener('click', () => {
  const morning = button.getAttribute('aria-pressed') !== 'true'
  button.setAttribute('aria-pressed', String(morning))
  button.textContent = morning ? 'Try evening ↻' : 'Try morning ↻'
  document.getElementById('yt').textContent = morning ? 'Today · 9:00 AM' : 'Today · 6:00 PM'
  document.getElementById('ig').textContent = morning ? 'Today · 10:30 AM' : 'Today · 7:30 PM'
})

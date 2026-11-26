// Apply a saved theme before first paint so there is no light/dark flash.
try {
  var t = localStorage.getItem('atlas-theme');
  if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
} catch {
  /* storage blocked: fall back to the system theme */
}

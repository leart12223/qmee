// ================= BOOT =================
(function boot() {
  load();
  if (P && !P.intro) { showTitle(); return; }
  showTitle();
})();
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

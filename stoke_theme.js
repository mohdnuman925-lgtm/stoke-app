    window.getStokeTheme = function () {
      try {
        return localStorage.getItem('stoke_theme_mode') || 'light';
      } catch (e) {
        return 'light';
      }
    };
    window.setStokeTheme = function (mode) {
      try {
        localStorage.setItem('stoke_theme_mode', mode);
        var isDark = mode === 'dark' || (mode === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
        document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
        var meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', isDark ? '#111510' : '#FFFFFF');
        window.dispatchEvent(new CustomEvent('stoke-theme-change', { detail: { mode: mode, isDark: isDark } }));
      } catch (e) { }
    };
    if (window.matchMedia) {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
        if (window.getStokeTheme() === 'system') {
          window.setStokeTheme('system');
        }
      });
    }

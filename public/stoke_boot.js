    (function () {
      try {
        var params = new URLSearchParams(window.location.search);
        var qTheme = params.get('theme');
        if (qTheme === 'light' || qTheme === 'dark' || qTheme === 'system') {
          localStorage.setItem('stoke_theme_mode', qTheme);
        }
        var mode = localStorage.getItem('stoke_theme_mode') || 'light';
        var isDark = mode === 'dark';
        document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
        var meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', isDark ? '#111510' : '#FFFFFF');
      } catch (e) { }
    })();

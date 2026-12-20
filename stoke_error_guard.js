    function reportAppError(title, err) {
      var str = (err && err.stack ? err.stack : String(err));
      if (!str || str.indexOf('[BABEL]') !== -1 || str.indexOf('deoptimised') !== -1) return;
      if (str.indexOf('chrome-extension:') !== -1 || str.indexOf('moz-extension:') !== -1 || str.indexOf('ms-browser-extension:') !== -1) return;
      if (str.indexOf('Script error.') !== -1 || str.indexOf('ResizeObserver') !== -1 || str.indexOf('NetworkError') !== -1 || str.indexOf('Failed to fetch') !== -1) return;
      if (str.indexOf('security purposes') !== -1 || str.indexOf('rate limit') !== -1 || str.indexOf('bluetooth') !== -1 || str.indexOf('AudioContext') !== -1 || str.indexOf('AbortError') !== -1) return;
      console.warn('Stoke runtime notice:', title, str);
    }
    window.addEventListener('error', function (e) {
      if (!e) return;
      if (e.filename && (e.filename.indexOf('extension') !== -1 || e.filename.indexOf('chrome') !== -1 || e.filename.indexOf('moz') !== -1)) return;
      if (e.message && (e.message.indexOf('[BABEL]') !== -1 || e.message.indexOf('deoptimised') !== -1 || e.message.indexOf('Script error') !== -1 || e.message.indexOf('ResizeObserver') !== -1)) return;
      reportAppError('Application Notice (' + (e.filename || 'app') + ':' + (e.lineno || 0) + ')', e.message || e.error);
    });

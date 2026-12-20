    if (typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
      navigator.serviceWorker.getRegistrations().then(function (regs) {
        for (var i = 0; i < regs.length; i++) {
          if (regs[i] && regs[i].update) regs[i].update().catch(function () { });
        }
      }).catch(function () { });
    }

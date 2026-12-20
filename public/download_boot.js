    // Auto-trigger download if accessed directly
    window.addEventListener('DOMContentLoaded', function () {
      var params = new URLSearchParams(window.location.search);
      if (params.get('auto') === '1') {
        var a = document.getElementById('main-dl');
        if (a) a.click();
      }
    });

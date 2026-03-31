(function() {
  if (window.__figmaDesignChecker_pageCapture_loaded) {
    return;
  }
  window.__figmaDesignChecker_pageCapture_loaded = true;

  window.__figmaDesignChecker_getPageInfo = function() {
    return {
      url: window.location.href,
      title: document.title,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      scrollHeight: document.documentElement.scrollHeight,
      scrollWidth: document.documentElement.scrollWidth
    };
  };

  window.__figmaDesignChecker_scrollToTop = function() {
    window.scrollTo(0, 0);
    return new Promise(resolve => setTimeout(resolve, 100));
  };

  window.__figmaDesignChecker_hideScrollbars = function() {
    const style = document.createElement('style');
    style.id = '__figma-design-checker-hide-scrollbars';
    style.textContent = `
      ::-webkit-scrollbar { display: none !important; }
      * { scrollbar-width: none !important; }
    `;
    document.head.appendChild(style);
  };

  window.__figmaDesignChecker_showScrollbars = function() {
    const style = document.getElementById('__figma-design-checker-hide-scrollbars');
    if (style) {
      style.remove();
    }
  };

  console.log('Figma Design Checker: Page capture helper loaded');
})();

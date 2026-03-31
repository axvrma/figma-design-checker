(function() {
  if (window.__figmaDesignChecker_domExtractor_loaded) {
    return;
  }
  window.__figmaDesignChecker_domExtractor_loaded = true;

  window.__figmaDesignChecker_extractDOM = function() {
    const components = [];
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    const interactiveSelectors = [
      'button', 'a', 'input', 'select', 'textarea',
      '[role="button"]', '[role="link"]', '[role="tab"]',
      '[role="menuitem"]', '[role="checkbox"]', '[role="radio"]',
      '[onclick]', '[ng-click]', '[v-on:click]', '[@click]'
    ];

    const componentSelectors = [
      'nav', 'header', 'footer', 'main', 'aside', 'article', 'section',
      '[class*="card"]', '[class*="Card"]',
      '[class*="button"]', '[class*="Button"]', '[class*="btn"]', '[class*="Btn"]',
      '[class*="modal"]', '[class*="Modal"]', '[class*="dialog"]', '[class*="Dialog"]',
      '[class*="dropdown"]', '[class*="Dropdown"]', '[class*="menu"]', '[class*="Menu"]',
      '[class*="nav"]', '[class*="Nav"]',
      '[class*="header"]', '[class*="Header"]',
      '[class*="footer"]', '[class*="Footer"]',
      '[class*="sidebar"]', '[class*="Sidebar"]',
      '[class*="form"]', '[class*="Form"]',
      '[class*="input"]', '[class*="Input"]',
      '[class*="table"]', '[class*="Table"]',
      '[class*="list"]', '[class*="List"]',
      '[class*="item"]', '[class*="Item"]',
      '[class*="avatar"]', '[class*="Avatar"]',
      '[class*="badge"]', '[class*="Badge"]', '[class*="chip"]', '[class*="Chip"]',
      '[class*="tooltip"]', '[class*="Tooltip"]',
      '[class*="alert"]', '[class*="Alert"]', '[class*="toast"]', '[class*="Toast"]',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'p', 'span', 'div',
      'img', 'svg', 'icon',
      'ul', 'ol', 'li',
      'table', 'tr', 'td', 'th'
    ];

    const allSelectors = [...new Set([...interactiveSelectors, ...componentSelectors])];
    
    function isVisible(el) {
      if (!el) return false;
      
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        return false;
      }
      
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return false;
      }
      
      if (rect.bottom < 0 || rect.top > viewportHeight || 
          rect.right < 0 || rect.left > viewportWidth) {
        return false;
      }
      
      return true;
    }

    function getComponentType(el) {
      const tagName = el.tagName.toLowerCase();
      const className = (el.className || '').toString().toLowerCase();
      const role = el.getAttribute('role');
      
      if (tagName === 'button' || role === 'button' || className.includes('btn') || className.includes('button')) {
        return 'button';
      }
      if (tagName === 'input' || tagName === 'textarea' || tagName === 'select') {
        return 'input';
      }
      if (tagName === 'a' || role === 'link') {
        return 'link';
      }
      if (tagName === 'img' || tagName === 'svg' || className.includes('icon') || className.includes('image')) {
        return 'image';
      }
      if (tagName === 'nav' || role === 'navigation' || className.includes('nav')) {
        return 'navigation';
      }
      if (className.includes('card')) {
        return 'card';
      }
      if (className.includes('modal') || className.includes('dialog') || role === 'dialog') {
        return 'modal';
      }
      if (className.includes('dropdown') || className.includes('menu')) {
        return 'dropdown';
      }
      if (tagName.match(/^h[1-6]$/)) {
        return 'heading';
      }
      if (tagName === 'p' || (tagName === 'span' && el.innerText?.length > 20)) {
        return 'text';
      }
      if (tagName === 'table' || className.includes('table')) {
        return 'table';
      }
      if (tagName === 'ul' || tagName === 'ol' || className.includes('list')) {
        return 'list';
      }
      if (className.includes('header')) {
        return 'header';
      }
      if (className.includes('footer')) {
        return 'footer';
      }
      if (className.includes('sidebar')) {
        return 'sidebar';
      }
      
      return 'container';
    }

    function extractStyles(el) {
      const computed = window.getComputedStyle(el);
      
      return {
        width: computed.width,
        height: computed.height,
        padding: computed.padding,
        margin: computed.margin,
        backgroundColor: computed.backgroundColor,
        color: computed.color,
        fontSize: computed.fontSize,
        fontWeight: computed.fontWeight,
        fontFamily: computed.fontFamily,
        lineHeight: computed.lineHeight,
        borderRadius: computed.borderRadius,
        border: computed.border,
        boxShadow: computed.boxShadow,
        display: computed.display,
        flexDirection: computed.flexDirection,
        justifyContent: computed.justifyContent,
        alignItems: computed.alignItems,
        gap: computed.gap,
        position: computed.position,
        textAlign: computed.textAlign,
        opacity: computed.opacity
      };
    }

    function generateSelector(el) {
      if (el.id) {
        return `#${el.id}`;
      }
      
      const path = [];
      let current = el;
      
      while (current && current !== document.body && path.length < 4) {
        let selector = current.tagName.toLowerCase();
        
        if (current.id) {
          selector = `#${current.id}`;
          path.unshift(selector);
          break;
        }
        
        if (current.className && typeof current.className === 'string') {
          const classes = current.className.trim().split(/\s+/).filter(c => {
            return c && !c.match(/^(css-|sc-|emotion-|styled-|_)/);
          });
          if (classes.length > 0) {
            selector += '.' + classes.slice(0, 2).join('.');
          }
        }
        
        path.unshift(selector);
        current = current.parentElement;
      }
      
      return path.join(' > ');
    }

    const processedElements = new Set();

    allSelectors.forEach(selector => {
      try {
        const elements = document.querySelectorAll(selector);
        
        elements.forEach(el => {
          if (processedElements.has(el)) return;
          if (!isVisible(el)) return;
          
          const rect = el.getBoundingClientRect();
          
          if (rect.width < 10 || rect.height < 10) return;
          
          processedElements.add(el);
          
          const component = {
            id: `comp_${components.length}`,
            tagName: el.tagName.toLowerCase(),
            type: getComponentType(el),
            className: typeof el.className === 'string' ? el.className : '',
            selector: generateSelector(el),
            text: (el.innerText || el.textContent || '').trim().substring(0, 100),
            boundingBox: {
              x: Math.round(rect.left),
              y: Math.round(rect.top),
              width: Math.round(rect.width),
              height: Math.round(rect.height),
              xPercent: Math.round((rect.left / viewportWidth) * 100),
              yPercent: Math.round((rect.top / viewportHeight) * 100),
              widthPercent: Math.round((rect.width / viewportWidth) * 100),
              heightPercent: Math.round((rect.height / viewportHeight) * 100)
            },
            styles: extractStyles(el),
            attributes: {
              id: el.id || null,
              role: el.getAttribute('role'),
              ariaLabel: el.getAttribute('aria-label'),
              placeholder: el.getAttribute('placeholder'),
              type: el.getAttribute('type'),
              href: el.getAttribute('href')
            }
          };
          
          components.push(component);
        });
      } catch (e) {
        console.warn('Error processing selector:', selector, e);
      }
    });

    components.sort((a, b) => {
      if (a.boundingBox.y !== b.boundingBox.y) {
        return a.boundingBox.y - b.boundingBox.y;
      }
      return a.boundingBox.x - b.boundingBox.x;
    });

    return {
      success: true,
      components: components.slice(0, 100),
      metadata: {
        totalFound: components.length,
        viewportWidth,
        viewportHeight,
        url: window.location.href,
        title: document.title,
        timestamp: new Date().toISOString()
      }
    };
  };

  console.log('Figma Design Checker: DOM extractor loaded');
})();

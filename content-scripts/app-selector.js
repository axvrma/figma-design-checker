(function() {
  if (window.__figmaDesignChecker_selector_active) {
    return;
  }
  window.__figmaDesignChecker_selector_active = true;

  let hoveredElement = null;
  let overlay = null;
  let tooltip = null;
  let instructionBanner = null;
  let bannerPosition = 'top';
  const BANNER_HEIGHT = 44;
  const PROXIMITY_THRESHOLD = 80;

  function createOverlay() {
    overlay = document.createElement('div');
    overlay.id = '__figma-design-checker-overlay';
    overlay.style.cssText = `
      position: fixed;
      pointer-events: none;
      border: 2px solid #0066FF;
      background: rgba(0, 102, 255, 0.1);
      z-index: 2147483646;
      transition: all 0.1s ease;
      display: none;
    `;
    document.body.appendChild(overlay);

    tooltip = document.createElement('div');
    tooltip.id = '__figma-design-checker-tooltip';
    tooltip.style.cssText = `
      position: fixed;
      background: #1a1a1a;
      color: #fff;
      padding: 6px 10px;
      border-radius: 4px;
      font-size: 12px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      z-index: 2147483647;
      pointer-events: none;
      max-width: 300px;
      word-break: break-all;
      display: none;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    `;
    document.body.appendChild(tooltip);

    instructionBanner = document.createElement('div');
    instructionBanner.id = '__figma-design-checker-banner';
    instructionBanner.style.cssText = `
      position: fixed;
      top: 0;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(0, 102, 255, 0.95);
      color: #fff;
      padding: 10px 20px;
      font-size: 13px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      z-index: 2147483647;
      text-align: center;
      box-shadow: 0 2px 12px rgba(0,0,0,0.25);
      border-radius: 0 0 8px 8px;
      transition: top 0.2s ease, bottom 0.2s ease, border-radius 0.2s ease;
      pointer-events: none;
      max-width: 90%;
      white-space: nowrap;
    `;
    instructionBanner.innerHTML = `
      <span style="opacity: 0.9;">Click element to capture</span>
      <span style="margin: 0 8px; opacity: 0.5;">|</span>
      <kbd style="background: rgba(255,255,255,0.2); padding: 2px 8px; border-radius: 3px; font-size: 11px;">Esc</kbd>
      <span style="opacity: 0.7; margin-left: 4px;">to cancel</span>
    `;
    document.body.appendChild(instructionBanner);
  }

  function updateBannerPosition(mouseY) {
    if (!instructionBanner) return;
    
    const windowHeight = window.innerHeight;
    
    if (bannerPosition === 'top' && mouseY < PROXIMITY_THRESHOLD) {
      bannerPosition = 'bottom';
      instructionBanner.style.top = 'auto';
      instructionBanner.style.bottom = '0';
      instructionBanner.style.borderRadius = '8px 8px 0 0';
    } else if (bannerPosition === 'bottom' && mouseY > windowHeight - PROXIMITY_THRESHOLD) {
      bannerPosition = 'top';
      instructionBanner.style.bottom = 'auto';
      instructionBanner.style.top = '0';
      instructionBanner.style.borderRadius = '0 0 8px 8px';
    }
  }

  function updateOverlay(element) {
    if (!element || !overlay) return;

    const rect = element.getBoundingClientRect();
    
    overlay.style.display = 'block';
    overlay.style.top = rect.top + 'px';
    overlay.style.left = rect.left + 'px';
    overlay.style.width = rect.width + 'px';
    overlay.style.height = rect.height + 'px';

    const tagName = element.tagName.toLowerCase();
    const className = element.className && typeof element.className === 'string' 
      ? '.' + element.className.trim().split(/\s+/).slice(0, 2).join('.')
      : '';
    const id = element.id ? `#${element.id}` : '';
    
    tooltip.textContent = `${tagName}${id}${className}`;
    tooltip.style.display = 'block';
    
    let tooltipTop = rect.top - 30;
    const bannerAtTop = bannerPosition === 'top';
    const bannerAtBottom = bannerPosition === 'bottom';
    
    if (bannerAtTop && tooltipTop < BANNER_HEIGHT + 10) {
      tooltipTop = rect.bottom + 5;
    } else if (tooltipTop < 10) {
      tooltipTop = rect.bottom + 5;
    }
    
    if (bannerAtBottom && tooltipTop > window.innerHeight - BANNER_HEIGHT - 40) {
      tooltipTop = rect.top - 30;
    }
    
    tooltip.style.top = tooltipTop + 'px';
    tooltip.style.left = Math.max(5, rect.left) + 'px';
  }

  function hideOverlay() {
    if (overlay) overlay.style.display = 'none';
    if (tooltip) tooltip.style.display = 'none';
  }

  function handleMouseMove(e) {
    updateBannerPosition(e.clientY);
    
    const element = document.elementFromPoint(e.clientX, e.clientY);
    
    if (element && 
        element !== overlay && 
        element !== tooltip &&
        element !== instructionBanner &&
        !element.id?.startsWith('__figma-design-checker')) {
      hoveredElement = element;
      updateOverlay(element);
    }
  }

  function handleClick(e) {
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    if (hoveredElement) {
      window.__figmaDesignChecker_selectedElement = hoveredElement;
      
      const computed = window.getComputedStyle(hoveredElement);
      const elementInfo = {
        tagName: hoveredElement.tagName.toLowerCase(),
        className: typeof hoveredElement.className === 'string' ? hoveredElement.className : '',
        id: hoveredElement.id || '',
        textContent: (hoveredElement.textContent || '').trim().substring(0, 100),
        styles: {
          padding: computed.padding,
          fontSize: computed.fontSize,
          color: computed.color,
          backgroundColor: computed.backgroundColor
        }
      };

      chrome.storage.local.set({ pendingElementData: elementInfo }, () => {
        chrome.runtime.sendMessage({
          type: 'ELEMENT_SELECTED',
          data: elementInfo
        });
      });

      cleanup();
    }

    return false;
  }

  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      cleanup();
      chrome.storage.local.set({ 
        elementSelectionCancelled: true,
        pendingElementData: null 
      }, () => {
        chrome.runtime.sendMessage({
          type: 'ELEMENT_SELECTION_CANCELLED'
        });
      });
    }
  }

  function cleanup() {
    document.removeEventListener('mousemove', handleMouseMove, true);
    document.removeEventListener('click', handleClick, true);
    document.removeEventListener('keydown', handleKeyDown, true);
    
    if (overlay && overlay.parentNode) {
      overlay.parentNode.removeChild(overlay);
    }
    if (tooltip && tooltip.parentNode) {
      tooltip.parentNode.removeChild(tooltip);
    }
    if (instructionBanner && instructionBanner.parentNode) {
      instructionBanner.parentNode.removeChild(instructionBanner);
    }
    
    overlay = null;
    tooltip = null;
    instructionBanner = null;
    hoveredElement = null;
    window.__figmaDesignChecker_selector_active = false;
  }

  window.__figmaDesignChecker_cleanup = cleanup;

  createOverlay();
  
  document.addEventListener('mousemove', handleMouseMove, true);
  document.addEventListener('click', handleClick, true);
  document.addEventListener('keydown', handleKeyDown, true);

  console.log('Figma Design Checker: Element selector activated. Click an element or press Escape to cancel.');
})();

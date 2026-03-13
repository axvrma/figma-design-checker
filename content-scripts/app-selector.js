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
      border: 3px solid #5856D6;
      background: rgba(88, 86, 214, 0.08);
      z-index: 2147483646;
      transition: all 0.2s cubic-bezier(0.2, 0, 0, 1);
      display: none;
      border-radius: 16px;
    `;
    document.body.appendChild(overlay);

    tooltip = document.createElement('div');
    tooltip.id = '__figma-design-checker-tooltip';
    tooltip.style.cssText = `
      position: fixed;
      background: #322F35;
      color: #F5EFF7;
      padding: 10px 16px;
      border-radius: 100px;
      font-size: 12px;
      font-weight: 500;
      line-height: 16px;
      letter-spacing: 0.4px;
      font-family: 'Roboto', system-ui, sans-serif;
      z-index: 2147483647;
      pointer-events: none;
      max-width: 300px;
      word-break: break-all;
      display: none;
      box-shadow: 0 1px 3px rgba(0,0,0,0.3), 0 4px 8px 3px rgba(0,0,0,0.15);
    `;
    document.body.appendChild(tooltip);

    instructionBanner = document.createElement('div');
    instructionBanner.id = '__figma-design-checker-banner';
    instructionBanner.style.cssText = `
      position: fixed;
      top: 12px;
      left: 50%;
      transform: translateX(-50%);
      background: #5856D6;
      color: #FFFFFF;
      padding: 12px 28px;
      font-size: 14px;
      font-weight: 500;
      line-height: 20px;
      letter-spacing: 0.1px;
      font-family: 'Roboto', system-ui, sans-serif;
      z-index: 2147483647;
      text-align: center;
      box-shadow: 0 2px 6px 2px rgba(88, 86, 214, 0.3), 0 1px 2px rgba(0,0,0,0.3);
      border-radius: 100px;
      transition: top 0.3s cubic-bezier(0.2, 0, 0, 1), bottom 0.3s cubic-bezier(0.2, 0, 0, 1);
      pointer-events: none;
      max-width: 90%;
      display: flex;
      align-items: center;
      gap: 16px;
    `;
    instructionBanner.innerHTML = `
      <span style="display: flex; align-items: center; gap: 8px;">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" style="opacity: 0.9;">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
        </svg>
        Click element to capture
      </span>
      <span style="opacity: 0.4;">|</span>
      <span style="display: flex; align-items: center; gap: 6px; opacity: 0.9;">
        <kbd style="background: rgba(255,255,255,0.2); padding: 4px 12px; border-radius: 100px; font-size: 11px; font-family: 'Roboto Mono', monospace; font-weight: 400;">Esc</kbd>
        to cancel
      </span>
    `;
    document.body.appendChild(instructionBanner);
  }

  function updateBannerPosition(mouseY) {
    if (!instructionBanner) return;
    
    const windowHeight = window.innerHeight;
    
    if (bannerPosition === 'top' && mouseY < PROXIMITY_THRESHOLD) {
      bannerPosition = 'bottom';
      instructionBanner.style.top = 'auto';
      instructionBanner.style.bottom = '12px';
    } else if (bannerPosition === 'bottom' && mouseY > windowHeight - PROXIMITY_THRESHOLD) {
      bannerPosition = 'top';
      instructionBanner.style.bottom = 'auto';
      instructionBanner.style.top = '12px';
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

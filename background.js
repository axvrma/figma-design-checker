const MessageType = {
  GET_FIGMA_SPECS: 'GET_FIGMA_SPECS',
  GET_APP_STYLES: 'GET_APP_STYLES',
  START_ELEMENT_SELECTION: 'START_ELEMENT_SELECTION',
  ELEMENT_SELECTED: 'ELEMENT_SELECTED',
  STOP_ELEMENT_SELECTION: 'STOP_ELEMENT_SELECTION',
  PING: 'PING'
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === MessageType.PING) {
    sendResponse({ success: true });
    return true;
  }

  if (message.type === MessageType.GET_FIGMA_SPECS) {
    handleGetFigmaSpecs(message.tabId)
      .then(sendResponse)
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }

  if (message.type === MessageType.GET_APP_STYLES) {
    handleGetAppStyles(message.tabId, message.selector)
      .then(sendResponse)
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }

  if (message.type === MessageType.START_ELEMENT_SELECTION) {
    handleStartElementSelection(message.tabId)
      .then(sendResponse)
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }

  if (message.type === MessageType.STOP_ELEMENT_SELECTION) {
    handleStopElementSelection(message.tabId)
      .then(sendResponse)
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }

  return false;
});

async function handleGetFigmaSpecs(tabId) {
  try {
    await ensureContentScriptLoaded(tabId, 'figma');
    
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      func: extractFigmaSpecs
    });

    if (results && results[0] && results[0].result) {
      return { success: true, data: results[0].result };
    }
    
    return { success: false, error: 'No data returned from Figma' };
  } catch (error) {
    console.error('Error getting Figma specs:', error);
    return { success: false, error: error.message };
  }
}

async function handleGetAppStyles(tabId, selector) {
  try {
    await ensureContentScriptLoaded(tabId, 'app');
    
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      func: extractAppStyles,
      args: [selector]
    });

    if (results && results[0] && results[0].result) {
      return { success: true, data: results[0].result };
    }
    
    return { success: false, error: 'No styles returned from app' };
  } catch (error) {
    console.error('Error getting app styles:', error);
    return { success: false, error: error.message };
  }
}

async function handleStartElementSelection(tabId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content-scripts/app-selector.js']
    });
    
    return { success: true };
  } catch (error) {
    console.error('Error starting element selection:', error);
    return { success: false, error: error.message };
  }
}

async function handleStopElementSelection(tabId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        if (window.__figmaDesignChecker_cleanup) {
          window.__figmaDesignChecker_cleanup();
        }
      }
    });
    
    return { success: true };
  } catch (error) {
    console.error('Error stopping element selection:', error);
    return { success: false, error: error.message };
  }
}

async function ensureContentScriptLoaded(tabId, type) {
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      func: (scriptType) => {
        return window[`__figmaDesignChecker_${scriptType}_loaded`] === true;
      },
      args: [type]
    });

    if (!results || !results[0] || !results[0].result) {
      const scriptFile = type === 'figma' 
        ? 'content-scripts/figma-extractor.js'
        : 'content-scripts/app-extractor.js';
      
      await chrome.scripting.executeScript({
        target: { tabId },
        files: [scriptFile]
      });
    }
  } catch (error) {
    console.warn('Content script injection warning:', error);
  }
}

function extractFigmaSpecs() {
  const result = {
    success: false,
    specs: null,
    error: null,
    debugInfo: {}
  };

  try {
    const devModeSelectors = [
      '[data-testid="design-panel"]',
      '[class*="design_panel"]',
      '[class*="inspect"]',
      '[class*="properties"]',
      '[class*="right_panel"]',
      '[class*="rightPanel"]',
      '[class*="property-panel"]',
      '[class*="css-panel"]',
      '[class*="code-panel"]'
    ];

    let devModePanel = null;
    for (const selector of devModeSelectors) {
      devModePanel = document.querySelector(selector);
      if (devModePanel) {
        result.debugInfo.foundSelector = selector;
        break;
      }
    }

    const allText = document.body.innerText;
    const specs = {
      layout: {},
      typography: {},
      colors: [],
      effects: {},
      raw: {}
    };

    const paddingMatch = allText.match(/padding[:\s]+(\d+(?:px)?(?:\s+\d+(?:px)?)*)/i);
    if (paddingMatch) {
      specs.layout.padding = paddingMatch[1];
    }

    const gapMatch = allText.match(/(?:gap|spacing|item-spacing)[:\s]+(\d+(?:px)?)/i);
    if (gapMatch) {
      specs.layout.gap = gapMatch[1];
    }

    const widthMatch = allText.match(/(?:^|\s)W[:\s]+(\d+(?:px)?)/m);
    const heightMatch = allText.match(/(?:^|\s)H[:\s]+(\d+(?:px)?)/m);
    if (widthMatch) specs.layout.width = widthMatch[1];
    if (heightMatch) specs.layout.height = heightMatch[1];

    const fontSizeMatch = allText.match(/(?:font-size|size)[:\s]+(\d+(?:px)?)/i);
    const fontWeightMatch = allText.match(/(?:font-weight|weight)[:\s]+(\d+|bold|normal|medium|semibold)/i);
    const lineHeightMatch = allText.match(/(?:line-height)[:\s]+(\d+(?:px|%)?)/i);
    const fontFamilyMatch = allText.match(/(?:font-family|font)[:\s]+([A-Za-z\s]+)(?:,|$)/i);

    if (fontSizeMatch) specs.typography.fontSize = fontSizeMatch[1];
    if (fontWeightMatch) specs.typography.fontWeight = fontWeightMatch[1];
    if (lineHeightMatch) specs.typography.lineHeight = lineHeightMatch[1];
    if (fontFamilyMatch) specs.typography.fontFamily = fontFamilyMatch[1].trim();

    const hexColors = allText.match(/#[0-9A-Fa-f]{6}(?:[0-9A-Fa-f]{2})?/g) || [];
    const rgbColors = allText.match(/rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*[\d.]+)?\s*\)/g) || [];
    specs.colors = [...new Set([...hexColors, ...rgbColors])];

    const borderRadiusMatch = allText.match(/(?:border-radius|radius|corner)[:\s]+(\d+(?:px)?)/i);
    if (borderRadiusMatch) specs.effects.borderRadius = borderRadiusMatch[1];

    const shadowMatch = allText.match(/(?:box-shadow|shadow)[:\s]+([^;]+)/i);
    if (shadowMatch) specs.effects.boxShadow = shadowMatch[1].trim();

    const opacityMatch = allText.match(/opacity[:\s]+([\d.]+%?)/i);
    if (opacityMatch) specs.effects.opacity = opacityMatch[1];

    const hasAnySpecs = Object.values(specs.layout).length > 0 ||
                        Object.values(specs.typography).length > 0 ||
                        specs.colors.length > 0 ||
                        Object.values(specs.effects).length > 0;

    if (hasAnySpecs) {
      result.success = true;
      result.specs = specs;
    } else {
      result.success = false;
      result.error = 'Could not find design specs. Make sure Dev Mode is enabled and an element is selected in Figma.';
      result.debugInfo.hint = 'Try selecting an element in Figma and ensure the properties panel is visible';
    }

  } catch (error) {
    result.success = false;
    result.error = error.message;
  }

  return result;
}

function extractAppStyles(selector) {
  const result = {
    success: false,
    styles: null,
    error: null
  };

  try {
    let element = null;
    
    if (selector) {
      element = document.querySelector(selector);
    }
    
    if (!element && window.__figmaDesignChecker_selectedElement) {
      element = window.__figmaDesignChecker_selectedElement;
    }

    if (!element) {
      result.error = 'No element selected. Please select an element first.';
      return result;
    }

    const computed = window.getComputedStyle(element);
    
    const styles = {
      layout: {
        padding: computed.padding,
        paddingTop: computed.paddingTop,
        paddingRight: computed.paddingRight,
        paddingBottom: computed.paddingBottom,
        paddingLeft: computed.paddingLeft,
        margin: computed.margin,
        marginTop: computed.marginTop,
        marginRight: computed.marginRight,
        marginBottom: computed.marginBottom,
        marginLeft: computed.marginLeft,
        gap: computed.gap,
        width: computed.width,
        height: computed.height,
        display: computed.display,
        flexDirection: computed.flexDirection,
        alignItems: computed.alignItems,
        justifyContent: computed.justifyContent
      },
      typography: {
        fontSize: computed.fontSize,
        fontWeight: computed.fontWeight,
        fontFamily: computed.fontFamily,
        lineHeight: computed.lineHeight,
        letterSpacing: computed.letterSpacing,
        textAlign: computed.textAlign,
        color: computed.color
      },
      colors: {
        color: computed.color,
        backgroundColor: computed.backgroundColor,
        borderColor: computed.borderColor
      },
      effects: {
        borderRadius: computed.borderRadius,
        boxShadow: computed.boxShadow,
        opacity: computed.opacity,
        border: computed.border,
        borderWidth: computed.borderWidth
      },
      element: {
        tagName: element.tagName.toLowerCase(),
        className: element.className,
        id: element.id,
        textContent: element.textContent?.substring(0, 50)
      }
    };

    result.success = true;
    result.styles = styles;

  } catch (error) {
    result.success = false;
    result.error = error.message;
  }

  return result;
}

chrome.runtime.onInstalled.addListener(() => {
  console.log('Figma Design Checker installed');
});

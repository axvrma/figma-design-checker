(function() {
  if (window.__figmaDesignChecker_figma_loaded) {
    return;
  }
  window.__figmaDesignChecker_figma_loaded = true;

  const SELECTORS = {
    devModePanel: [
      '[data-testid="design-panel"]',
      '[data-testid="inspect-panel"]',
      '[class*="design_panel"]',
      '[class*="inspect_panel"]',
      '[class*="properties_panel"]',
      '[class*="right-panel"]',
      '[class*="rightPanel"]',
      '[class*="property-panel"]',
      '[class*="css-panel"]',
      '[class*="code-panel"]',
      '[class*="dev-resources"]'
    ],
    propertyRow: [
      '[class*="property-row"]',
      '[class*="propertyRow"]',
      '[class*="css-property"]',
      '[class*="style-row"]'
    ],
    valueCell: [
      '[class*="value"]',
      '[class*="property-value"]',
      'span',
      'div'
    ]
  };

  function findElement(selectors, parent = document) {
    for (const selector of selectors) {
      try {
        const element = parent.querySelector(selector);
        if (element) return element;
      } catch (e) {
        continue;
      }
    }
    return null;
  }

  function findAllElements(selectors, parent = document) {
    const results = [];
    for (const selector of selectors) {
      try {
        const elements = parent.querySelectorAll(selector);
        elements.forEach(el => {
          if (!results.includes(el)) {
            results.push(el);
          }
        });
      } catch (e) {
        continue;
      }
    }
    return results;
  }

  function extractFromDevModePanel() {
    const specs = {
      layout: {},
      typography: {},
      colors: [],
      effects: {},
      raw: {}
    };

    const panel = findElement(SELECTORS.devModePanel);
    
    if (!panel) {
      return { success: false, error: 'Dev Mode panel not found', specs };
    }

    const panelText = panel.innerText || '';
    
    extractLayoutFromText(panelText, specs);
    extractTypographyFromText(panelText, specs);
    extractColorsFromText(panelText, specs);
    extractEffectsFromText(panelText, specs);

    specs.raw.panelText = panelText.substring(0, 2000);

    return { success: true, specs };
  }

  function extractFromPageText() {
    const specs = {
      layout: {},
      typography: {},
      colors: [],
      effects: {},
      raw: {}
    };

    const pageText = document.body.innerText || '';
    
    extractLayoutFromText(pageText, specs);
    extractTypographyFromText(pageText, specs);
    extractColorsFromText(pageText, specs);
    extractEffectsFromText(pageText, specs);

    return { success: true, specs };
  }

  function extractLayoutFromText(text, specs) {
    const patterns = {
      padding: [
        /padding[:\s]+(\d+(?:px)?(?:\s+\d+(?:px)?)*)/i,
        /padding:\s*(\d+)(?:px)?/i,
        /P[:\s]+(\d+)/
      ],
      gap: [
        /(?:gap|spacing|item-spacing)[:\s]+(\d+(?:px)?)/i,
        /gap:\s*(\d+)(?:px)?/i
      ],
      width: [
        /(?:^|\s)W[:\s]+(\d+(?:px)?)/m,
        /width[:\s]+(\d+(?:px)?)/i
      ],
      height: [
        /(?:^|\s)H[:\s]+(\d+(?:px)?)/m,
        /height[:\s]+(\d+(?:px)?)/i
      ],
      margin: [
        /margin[:\s]+(\d+(?:px)?(?:\s+\d+(?:px)?)*)/i
      ]
    };

    for (const [prop, regexList] of Object.entries(patterns)) {
      for (const regex of regexList) {
        const match = text.match(regex);
        if (match) {
          specs.layout[prop] = normalizeValue(match[1]);
          break;
        }
      }
    }
  }

  function extractTypographyFromText(text, specs) {
    const patterns = {
      fontSize: [
        /(?:font-size|size)[:\s]+(\d+(?:px)?)/i,
        /(\d+)(?:px)?\s*\/\s*\d+/
      ],
      fontWeight: [
        /(?:font-weight|weight)[:\s]+(\d+|bold|normal|medium|semibold|light|regular)/i,
        /(?:Bold|Medium|Regular|Light|SemiBold)/i
      ],
      lineHeight: [
        /(?:line-height)[:\s]+(\d+(?:px|%)?)/i,
        /\d+(?:px)?\s*\/\s*(\d+(?:px|%)?)/
      ],
      fontFamily: [
        /(?:font-family|font)[:\s]+([A-Za-z\s-]+)(?:,|;|$)/i,
        /(Inter|Roboto|Arial|Helvetica|SF Pro|Open Sans|Lato|Poppins)/i
      ],
      letterSpacing: [
        /(?:letter-spacing)[:\s]+([-\d.]+(?:px|em)?)/i
      ]
    };

    for (const [prop, regexList] of Object.entries(patterns)) {
      for (const regex of regexList) {
        const match = text.match(regex);
        if (match) {
          specs.typography[prop] = normalizeValue(match[1]);
          break;
        }
      }
    }
  }

  function extractColorsFromText(text, specs) {
    const hexColors = text.match(/#[0-9A-Fa-f]{6}(?:[0-9A-Fa-f]{2})?/g) || [];
    const rgbColors = text.match(/rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*[\d.]+)?\s*\)/g) || [];
    const hslColors = text.match(/hsla?\(\s*\d+\s*,\s*\d+%?\s*,\s*\d+%?(?:\s*,\s*[\d.]+)?\s*\)/g) || [];
    
    specs.colors = [...new Set([...hexColors, ...rgbColors, ...hslColors])];
  }

  function extractEffectsFromText(text, specs) {
    const patterns = {
      borderRadius: [
        /(?:border-radius|radius|corner)[:\s]+(\d+(?:px)?)/i,
        /corner-radius[:\s]+(\d+(?:px)?)/i
      ],
      boxShadow: [
        /(?:box-shadow|shadow)[:\s]+([^;]+)/i,
        /drop-shadow[:\s]+([^;]+)/i
      ],
      opacity: [
        /opacity[:\s]+([\d.]+%?)/i
      ],
      blur: [
        /(?:blur)[:\s]+(\d+(?:px)?)/i
      ]
    };

    for (const [prop, regexList] of Object.entries(patterns)) {
      for (const regex of regexList) {
        const match = text.match(regex);
        if (match) {
          specs.effects[prop] = normalizeValue(match[1]);
          break;
        }
      }
    }
  }

  function normalizeValue(value) {
    if (!value) return value;
    
    value = value.trim();
    
    if (/^\d+$/.test(value)) {
      return value + 'px';
    }
    
    return value;
  }

  window.__figmaDesignChecker_extractSpecs = function() {
    let result = extractFromDevModePanel();
    
    if (!result.success || Object.keys(result.specs.layout).length === 0) {
      const fallbackResult = extractFromPageText();
      if (fallbackResult.success) {
        result = {
          success: true,
          specs: mergeSpecs(result.specs, fallbackResult.specs),
          warning: 'Used fallback text extraction. Results may be less accurate.'
        };
      }
    }

    const hasAnySpecs = 
      Object.keys(result.specs.layout).length > 0 ||
      Object.keys(result.specs.typography).length > 0 ||
      result.specs.colors.length > 0 ||
      Object.keys(result.specs.effects).length > 0;

    if (!hasAnySpecs) {
      result.success = false;
      result.error = 'No design specs found. Please ensure:\n1. Dev Mode is enabled (Shift+D)\n2. An element is selected in Figma\n3. The properties panel is visible';
    }

    return result;
  };

  function mergeSpecs(specs1, specs2) {
    return {
      layout: { ...specs2.layout, ...specs1.layout },
      typography: { ...specs2.typography, ...specs1.typography },
      colors: [...new Set([...specs1.colors, ...specs2.colors])],
      effects: { ...specs2.effects, ...specs1.effects },
      raw: { ...specs1.raw, ...specs2.raw }
    };
  }

  console.log('Figma Design Checker: Figma extractor loaded');
})();

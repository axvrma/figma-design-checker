(function() {
  if (window.__figmaDesignChecker_app_loaded) {
    return;
  }
  window.__figmaDesignChecker_app_loaded = true;

  window.__figmaDesignChecker_extractStyles = function(selector) {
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
        result.error = 'No element found. Please select an element first.';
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
          minWidth: computed.minWidth,
          maxWidth: computed.maxWidth,
          minHeight: computed.minHeight,
          maxHeight: computed.maxHeight,
          display: computed.display,
          flexDirection: computed.flexDirection,
          alignItems: computed.alignItems,
          justifyContent: computed.justifyContent,
          position: computed.position
        },
        typography: {
          fontSize: computed.fontSize,
          fontWeight: computed.fontWeight,
          fontFamily: computed.fontFamily,
          lineHeight: computed.lineHeight,
          letterSpacing: computed.letterSpacing,
          textAlign: computed.textAlign,
          textTransform: computed.textTransform,
          textDecoration: computed.textDecoration,
          color: computed.color
        },
        colors: {
          color: computed.color,
          backgroundColor: computed.backgroundColor,
          borderColor: computed.borderColor,
          outlineColor: computed.outlineColor
        },
        effects: {
          borderRadius: computed.borderRadius,
          borderTopLeftRadius: computed.borderTopLeftRadius,
          borderTopRightRadius: computed.borderTopRightRadius,
          borderBottomLeftRadius: computed.borderBottomLeftRadius,
          borderBottomRightRadius: computed.borderBottomRightRadius,
          boxShadow: computed.boxShadow,
          opacity: computed.opacity,
          border: computed.border,
          borderWidth: computed.borderWidth,
          borderStyle: computed.borderStyle,
          outline: computed.outline,
          transform: computed.transform,
          transition: computed.transition
        },
        element: {
          tagName: element.tagName.toLowerCase(),
          className: typeof element.className === 'string' ? element.className : '',
          id: element.id || '',
          textContent: (element.textContent || '').trim().substring(0, 100),
          selector: generateSelector(element)
        }
      };

      result.success = true;
      result.styles = styles;

    } catch (error) {
      result.success = false;
      result.error = error.message;
    }

    return result;
  };

  function generateSelector(element) {
    if (element.id) {
      return `#${element.id}`;
    }

    const path = [];
    let current = element;

    while (current && current !== document.body && path.length < 5) {
      let selector = current.tagName.toLowerCase();
      
      if (current.id) {
        selector = `#${current.id}`;
        path.unshift(selector);
        break;
      }
      
      if (current.className && typeof current.className === 'string') {
        const classes = current.className.trim().split(/\s+/).filter(c => {
          return c && !c.match(/^(css-|sc-|emotion-|styled-)/);
        });
        if (classes.length > 0) {
          selector += '.' + classes.slice(0, 2).join('.');
        }
      }

      const parent = current.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter(
          child => child.tagName === current.tagName
        );
        if (siblings.length > 1) {
          const index = siblings.indexOf(current) + 1;
          selector += `:nth-of-type(${index})`;
        }
      }

      path.unshift(selector);
      current = current.parentElement;
    }

    return path.join(' > ');
  }

  console.log('Figma Design Checker: App extractor loaded');
})();

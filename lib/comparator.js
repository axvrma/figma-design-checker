const StyleComparator = {
  TOLERANCE: {
    pixels: 2,
    percentage: 5,
    opacity: 0.05
  },

  compare(figmaSpecs, appStyles) {
    const discrepancies = [];
    
    if (figmaSpecs.layout) {
      this.compareLayout(figmaSpecs.layout, appStyles.layout, discrepancies);
    }
    
    if (figmaSpecs.typography) {
      this.compareTypography(figmaSpecs.typography, appStyles.typography, discrepancies);
    }
    
    if (figmaSpecs.colors && figmaSpecs.colors.length > 0) {
      this.compareColors(figmaSpecs.colors, appStyles.colors, discrepancies);
    }
    
    if (figmaSpecs.effects) {
      this.compareEffects(figmaSpecs.effects, appStyles.effects, discrepancies);
    }

    return {
      hasDiscrepancies: discrepancies.length > 0,
      discrepancies,
      summary: this.generateSummary(discrepancies),
      figmaSpecs,
      appStyles
    };
  },

  compareLayout(figma, app, discrepancies) {
    const layoutProps = [
      { figmaKey: 'padding', appKey: 'padding', label: 'Padding' },
      { figmaKey: 'gap', appKey: 'gap', label: 'Gap/Spacing' },
      { figmaKey: 'width', appKey: 'width', label: 'Width' },
      { figmaKey: 'height', appKey: 'height', label: 'Height' },
      { figmaKey: 'margin', appKey: 'margin', label: 'Margin' }
    ];

    for (const prop of layoutProps) {
      if (figma[prop.figmaKey]) {
        const figmaValue = this.normalizeValue(figma[prop.figmaKey]);
        const appValue = this.normalizeValue(app[prop.appKey]);
        
        if (!this.valuesMatch(figmaValue, appValue)) {
          discrepancies.push({
            category: 'Layout',
            property: prop.label,
            expected: figmaValue,
            actual: appValue,
            severity: this.calculateSeverity(figmaValue, appValue),
            suggestion: this.getSuggestion('layout', prop.figmaKey, figmaValue, appValue)
          });
        }
      }
    }
  },

  compareTypography(figma, app, discrepancies) {
    const typoProps = [
      { figmaKey: 'fontSize', appKey: 'fontSize', label: 'Font Size' },
      { figmaKey: 'fontWeight', appKey: 'fontWeight', label: 'Font Weight' },
      { figmaKey: 'lineHeight', appKey: 'lineHeight', label: 'Line Height' },
      { figmaKey: 'letterSpacing', appKey: 'letterSpacing', label: 'Letter Spacing' },
      { figmaKey: 'fontFamily', appKey: 'fontFamily', label: 'Font Family' }
    ];

    for (const prop of typoProps) {
      if (figma[prop.figmaKey]) {
        const figmaValue = this.normalizeValue(figma[prop.figmaKey]);
        const appValue = this.normalizeValue(app[prop.appKey]);
        
        if (!this.valuesMatch(figmaValue, appValue, prop.figmaKey)) {
          discrepancies.push({
            category: 'Typography',
            property: prop.label,
            expected: figmaValue,
            actual: appValue,
            severity: prop.figmaKey === 'fontFamily' ? 'medium' : 'high',
            suggestion: this.getSuggestion('typography', prop.figmaKey, figmaValue, appValue)
          });
        }
      }
    }
  },

  compareColors(figmaColors, appColors, discrepancies) {
    const appColorValues = [
      appColors.color,
      appColors.backgroundColor,
      appColors.borderColor
    ].filter(Boolean).map(c => this.normalizeColor(c));

    for (const figmaColor of figmaColors) {
      const normalizedFigma = this.normalizeColor(figmaColor);
      
      if (normalizedFigma === 'transparent' || normalizedFigma === 'rgba(0,0,0,0)') {
        continue;
      }

      const matchFound = appColorValues.some(appColor => 
        this.colorsMatch(normalizedFigma, appColor)
      );

      if (!matchFound && figmaColors.length <= 3) {
        discrepancies.push({
          category: 'Colors',
          property: 'Color',
          expected: figmaColor,
          actual: `Not found in element (has: ${appColorValues.slice(0, 3).join(', ')})`,
          severity: 'high',
          suggestion: `Update color to ${figmaColor}`
        });
      }
    }

    if (appColors.backgroundColor && appColors.backgroundColor !== 'rgba(0, 0, 0, 0)') {
      const appBg = this.normalizeColor(appColors.backgroundColor);
      const bgMatchFound = figmaColors.some(fc => 
        this.colorsMatch(this.normalizeColor(fc), appBg)
      );
      
      if (!bgMatchFound && figmaColors.length > 0) {
        discrepancies.push({
          category: 'Colors',
          property: 'Background Color',
          expected: figmaColors[0],
          actual: appColors.backgroundColor,
          severity: 'high',
          suggestion: `Update background-color to ${figmaColors[0]}`
        });
      }
    }
  },

  compareEffects(figma, app, discrepancies) {
    if (figma.borderRadius) {
      const figmaRadius = this.normalizeValue(figma.borderRadius);
      const appRadius = this.normalizeValue(app.borderRadius);
      
      if (!this.valuesMatch(figmaRadius, appRadius)) {
        discrepancies.push({
          category: 'Effects',
          property: 'Border Radius',
          expected: figmaRadius,
          actual: appRadius,
          severity: 'medium',
          suggestion: `Update border-radius to ${figmaRadius}`
        });
      }
    }

    if (figma.opacity && figma.opacity !== '1' && figma.opacity !== '100%') {
      const figmaOpacity = parseFloat(figma.opacity);
      const appOpacity = parseFloat(app.opacity);
      
      if (Math.abs(figmaOpacity - appOpacity) > this.TOLERANCE.opacity) {
        discrepancies.push({
          category: 'Effects',
          property: 'Opacity',
          expected: figma.opacity,
          actual: app.opacity,
          severity: 'medium',
          suggestion: `Update opacity to ${figma.opacity}`
        });
      }
    }

    if (figma.boxShadow && figma.boxShadow !== 'none') {
      if (!app.boxShadow || app.boxShadow === 'none') {
        discrepancies.push({
          category: 'Effects',
          property: 'Box Shadow',
          expected: figma.boxShadow,
          actual: app.boxShadow || 'none',
          severity: 'medium',
          suggestion: `Add box-shadow: ${figma.boxShadow}`
        });
      }
    }
  },

  normalizeValue(value) {
    if (!value) return '';
    
    value = String(value).trim().toLowerCase();
    
    value = value.replace(/(\d+)(?!px|em|rem|%|vh|vw)/g, '$1px');
    
    value = value.replace(/\.0+px/g, 'px');
    value = value.replace(/^0px$/, '0');
    
    return value;
  },

  normalizeColor(color) {
    if (!color) return '';
    
    color = String(color).trim().toLowerCase();
    
    const rgbMatch = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/);
    if (rgbMatch) {
      const [, r, g, b, a] = rgbMatch;
      if (a !== undefined && parseFloat(a) < 1) {
        return `rgba(${r},${g},${b},${a})`;
      }
      return this.rgbToHex(parseInt(r), parseInt(g), parseInt(b));
    }
    
    return color;
  },

  rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => {
      const hex = x.toString(16);
      return hex.length === 1 ? '0' + hex : hex;
    }).join('');
  },

  hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : null;
  },

  valuesMatch(expected, actual, property = '') {
    if (!expected || !actual) return !expected && !actual;
    
    expected = String(expected).toLowerCase().trim();
    actual = String(actual).toLowerCase().trim();
    
    if (expected === actual) return true;
    
    const expectedNum = parseFloat(expected);
    const actualNum = parseFloat(actual);
    
    if (!isNaN(expectedNum) && !isNaN(actualNum)) {
      return Math.abs(expectedNum - actualNum) <= this.TOLERANCE.pixels;
    }
    
    if (property === 'fontWeight') {
      const weightMap = {
        'normal': '400', 'regular': '400',
        'medium': '500',
        'semibold': '600', 'semi-bold': '600',
        'bold': '700',
        'light': '300',
        'thin': '100'
      };
      const normalizedExpected = weightMap[expected] || expected;
      const normalizedActual = weightMap[actual] || actual;
      return normalizedExpected === normalizedActual;
    }
    
    if (property === 'fontFamily') {
      const extractPrimary = (font) => font.split(',')[0].replace(/["']/g, '').trim();
      return extractPrimary(expected) === extractPrimary(actual);
    }
    
    return false;
  },

  colorsMatch(color1, color2) {
    if (!color1 || !color2) return false;
    if (color1 === color2) return true;
    
    const rgb1 = this.hexToRgb(color1) || this.parseRgb(color1);
    const rgb2 = this.hexToRgb(color2) || this.parseRgb(color2);
    
    if (rgb1 && rgb2) {
      const tolerance = 5;
      return Math.abs(rgb1.r - rgb2.r) <= tolerance &&
             Math.abs(rgb1.g - rgb2.g) <= tolerance &&
             Math.abs(rgb1.b - rgb2.b) <= tolerance;
    }
    
    return false;
  },

  parseRgb(color) {
    const match = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (match) {
      return { r: parseInt(match[1]), g: parseInt(match[2]), b: parseInt(match[3]) };
    }
    return null;
  },

  calculateSeverity(expected, actual) {
    const expectedNum = parseFloat(expected);
    const actualNum = parseFloat(actual);
    
    if (!isNaN(expectedNum) && !isNaN(actualNum)) {
      const diff = Math.abs(expectedNum - actualNum);
      if (diff > 10) return 'high';
      if (diff > 4) return 'medium';
      return 'low';
    }
    
    return 'medium';
  },

  getSuggestion(category, property, expected, actual) {
    const suggestions = {
      layout: {
        padding: `Update padding to ${expected}`,
        gap: `Update gap to ${expected}`,
        width: `Update width to ${expected}`,
        height: `Update height to ${expected}`,
        margin: `Update margin to ${expected}`
      },
      typography: {
        fontSize: `Update font-size to ${expected}`,
        fontWeight: `Update font-weight to ${expected}`,
        lineHeight: `Update line-height to ${expected}`,
        letterSpacing: `Update letter-spacing to ${expected}`,
        fontFamily: `Update font-family to ${expected}`
      }
    };

    return suggestions[category]?.[property] || `Update ${property} from ${actual} to ${expected}`;
  },

  generateSummary(discrepancies) {
    if (discrepancies.length === 0) {
      return 'No discrepancies found. Design matches implementation.';
    }

    const byCategory = {};
    const bySeverity = { high: 0, medium: 0, low: 0 };

    for (const d of discrepancies) {
      byCategory[d.category] = (byCategory[d.category] || 0) + 1;
      bySeverity[d.severity] = (bySeverity[d.severity] || 0) + 1;
    }

    const categoryList = Object.entries(byCategory)
      .map(([cat, count]) => `${cat}: ${count}`)
      .join(', ');

    return `Found ${discrepancies.length} discrepancy(ies). ${categoryList}. ` +
           `Severity: ${bySeverity.high} high, ${bySeverity.medium} medium, ${bySeverity.low} low.`;
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = StyleComparator;
}

const ReportGenerator = {
  generate(comparisonResult, elementInfo = {}) {
    const { discrepancies, figmaSpecs, appStyles } = comparisonResult;
    
    if (!discrepancies || discrepancies.length === 0) {
      return this.generateSuccessReport(elementInfo);
    }

    return this.generateDiscrepancyReport(discrepancies, elementInfo, figmaSpecs, appStyles);
  },

  generateSuccessReport(elementInfo) {
    const elementDesc = this.getElementDescription(elementInfo);
    
    return `## Design Check: PASSED

**Element**: ${elementDesc}

No discrepancies found between Figma design and implementation.
`;
  },

  generateDiscrepancyReport(discrepancies, elementInfo, figmaSpecs, appStyles) {
    const elementDesc = this.getElementDescription(elementInfo);
    const timestamp = new Date().toISOString().split('T')[0];
    
    let report = `## Design Discrepancies Found

**Element**: ${elementDesc}
**Date**: ${timestamp}
**Total Issues**: ${discrepancies.length}

---

`;

    const grouped = this.groupByCategory(discrepancies);
    
    for (const [category, items] of Object.entries(grouped)) {
      report += `### ${category} Issues\n\n`;
      
      for (let i = 0; i < items.length; i++) {
        const d = items[i];
        report += this.formatDiscrepancy(d, i + 1);
      }
    }

    report += this.generateFixSummary(discrepancies);
    
    report += this.generateCursorPrompt(discrepancies, elementInfo);

    return report;
  },

  formatDiscrepancy(discrepancy, index) {
    const severityIcon = {
      high: '[HIGH]',
      medium: '[MEDIUM]',
      low: '[LOW]'
    }[discrepancy.severity] || '';

    return `**${index}. ${discrepancy.property}** ${severityIcon}
- **Expected** (Figma): \`${discrepancy.expected}\`
- **Actual** (App): \`${discrepancy.actual}\`
- **Fix**: ${discrepancy.suggestion}

`;
  },

  groupByCategory(discrepancies) {
    const grouped = {};
    
    for (const d of discrepancies) {
      if (!grouped[d.category]) {
        grouped[d.category] = [];
      }
      grouped[d.category].push(d);
    }

    const order = ['Layout', 'Typography', 'Colors', 'Effects'];
    const sorted = {};
    
    for (const cat of order) {
      if (grouped[cat]) {
        sorted[cat] = grouped[cat];
      }
    }
    
    for (const cat of Object.keys(grouped)) {
      if (!sorted[cat]) {
        sorted[cat] = grouped[cat];
      }
    }

    return sorted;
  },

  generateFixSummary(discrepancies) {
    const cssProps = [];
    
    for (const d of discrepancies) {
      const cssProp = this.toCssProperty(d.property);
      if (cssProp && d.expected) {
        cssProps.push(`  ${cssProp}: ${d.expected};`);
      }
    }

    if (cssProps.length === 0) return '';

    return `---

### Quick CSS Fix

\`\`\`css
/* Apply these style changes */
.element {
${cssProps.join('\n')}
}
\`\`\`

`;
  },

  generateCursorPrompt(discrepancies, elementInfo) {
    const elementDesc = this.getElementDescription(elementInfo);
    
    const issues = discrepancies.map(d => 
      `- ${d.property}: change from \`${d.actual}\` to \`${d.expected}\``
    ).join('\n');

    return `---

### Cursor Fix Prompt

Copy and paste this into Cursor to fix the issues:

\`\`\`
Fix the following design discrepancies for the ${elementDesc}:

${issues}

Please update the styles to match the Figma design specifications.
\`\`\`
`;
  },

  getElementDescription(elementInfo) {
    if (!elementInfo || Object.keys(elementInfo).length === 0) {
      return 'Selected element';
    }

    const parts = [];
    
    if (elementInfo.tagName) {
      parts.push(`<${elementInfo.tagName}>`);
    }
    
    if (elementInfo.id) {
      parts.push(`#${elementInfo.id}`);
    } else if (elementInfo.className) {
      const classes = elementInfo.className.split(/\s+/).slice(0, 2).join('.');
      if (classes) parts.push(`.${classes}`);
    }
    
    if (elementInfo.textContent) {
      const text = elementInfo.textContent.substring(0, 30);
      parts.push(`"${text}${elementInfo.textContent.length > 30 ? '...' : ''}"`);
    }

    return parts.join(' ') || 'Selected element';
  },

  toCssProperty(property) {
    const map = {
      'Padding': 'padding',
      'Gap/Spacing': 'gap',
      'Width': 'width',
      'Height': 'height',
      'Margin': 'margin',
      'Font Size': 'font-size',
      'Font Weight': 'font-weight',
      'Line Height': 'line-height',
      'Letter Spacing': 'letter-spacing',
      'Font Family': 'font-family',
      'Color': 'color',
      'Background Color': 'background-color',
      'Border Radius': 'border-radius',
      'Opacity': 'opacity',
      'Box Shadow': 'box-shadow'
    };

    return map[property] || property.toLowerCase().replace(/\s+/g, '-');
  },

  generateComparisonTable(figmaSpecs, appStyles) {
    let table = `| Property | Figma | App | Match |
|----------|-------|-----|-------|
`;

    const allProps = new Set([
      ...Object.keys(figmaSpecs.layout || {}),
      ...Object.keys(figmaSpecs.typography || {}),
      ...Object.keys(figmaSpecs.effects || {})
    ]);

    for (const prop of allProps) {
      const figmaVal = figmaSpecs.layout?.[prop] || 
                       figmaSpecs.typography?.[prop] || 
                       figmaSpecs.effects?.[prop] || '-';
      const appVal = appStyles.layout?.[prop] || 
                     appStyles.typography?.[prop] || 
                     appStyles.effects?.[prop] || '-';
      const match = figmaVal === appVal ? '✓' : '✗';
      
      table += `| ${prop} | ${figmaVal} | ${appVal} | ${match} |\n`;
    }

    return table;
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ReportGenerator;
}

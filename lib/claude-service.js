class ClaudeService {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.baseUrl = 'https://api.anthropic.com/v1/messages';
    this.model = 'claude-sonnet-4-20250514';
  }

  async analyzeAndMatchComponents(figmaScreenshot, appScreenshot, domComponents = []) {
    if (!this.apiKey) {
      throw new Error('Claude API key not configured. Please add your API key in settings.');
    }

    const prompt = this.buildAnalysisPrompt(domComponents);

    try {
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: 8192,
          messages: [{
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: 'image/png',
                  data: figmaScreenshot.replace(/^data:image\/\w+;base64,/, '')
                }
              },
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: 'image/png',
                  data: appScreenshot.replace(/^data:image\/\w+;base64,/, '')
                }
              },
              {
                type: 'text',
                text: prompt
              }
            ]
          }]
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `API request failed: ${response.status}`);
      }

      const data = await response.json();
      return this.parseResponse(data);

    } catch (error) {
      console.error('Claude API error:', error);
      throw error;
    }
  }

  buildAnalysisPrompt(domComponents) {
    const domInfo = domComponents.length > 0 
      ? `\n\nDOM Components detected in the app (for reference):\n${JSON.stringify(domComponents.slice(0, 50), null, 2)}`
      : '';

    return `You are a UI/UX design comparison expert. Analyze these two images:

IMAGE 1 (First image): Figma design mockup - This is the INTENDED design
IMAGE 2 (Second image): Implemented web application - This is the ACTUAL implementation

Your task is to:
1. Identify each distinct UI component in the Figma design (buttons, inputs, cards, text blocks, images, icons, navigation elements, etc.)
2. Find the corresponding component in the implemented app
3. Compare them and identify any visual discrepancies

For each component, analyze:
- Position and alignment
- Size (width, height)
- Colors (background, text, border)
- Typography (font size, weight, family)
- Spacing (padding, margin, gaps)
- Border radius
- Shadows and effects
- Content accuracy

${domInfo}

Return your analysis as a valid JSON object with this exact structure:
{
  "summary": {
    "totalComponents": <number>,
    "matchedComponents": <number>,
    "discrepanciesFound": <number>,
    "overallMatchPercentage": <number 0-100>,
    "criticalIssues": <number>,
    "majorIssues": <number>,
    "minorIssues": <number>
  },
  "components": [
    {
      "id": "<unique_id>",
      "name": "<descriptive name like 'Primary Button' or 'Header Navigation'>",
      "type": "<button|input|card|text|image|icon|navigation|container|list|other>",
      "figmaLocation": {
        "description": "<where in the Figma design, e.g., 'top-left header area'>",
        "approximateBounds": { "x": <percent from left>, "y": <percent from top>, "width": <percent>, "height": <percent> }
      },
      "appLocation": {
        "description": "<where in the app>",
        "approximateBounds": { "x": <percent>, "y": <percent>, "width": <percent>, "height": <percent> }
      },
      "matched": <true|false>,
      "discrepancies": [
        {
          "property": "<e.g., 'padding', 'background-color', 'font-size'>",
          "expected": "<value from Figma>",
          "actual": "<value from app>",
          "severity": "<critical|major|minor>",
          "suggestion": "<how to fix>"
        }
      ],
      "overallStatus": "<match|partial|mismatch|missing>"
    }
  ],
  "globalIssues": [
    {
      "issue": "<description of page-level issue>",
      "severity": "<critical|major|minor>",
      "suggestion": "<how to fix>"
    }
  ]
}

Important:
- Be thorough but focus on visually significant differences
- Ignore minor pixel-perfect differences (1-2px)
- Mark color differences as critical if they affect brand consistency
- Mark spacing/alignment issues as major if they affect visual hierarchy
- Mark typography differences as major if they affect readability
- Return ONLY the JSON object, no additional text or markdown formatting`;
  }

  parseResponse(data) {
    try {
      const content = data.content?.[0]?.text || '';
      
      let jsonStr = content;
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        jsonStr = jsonMatch[0];
      }

      const result = JSON.parse(jsonStr);
      
      if (!result.summary || !result.components) {
        throw new Error('Invalid response structure');
      }

      return result;

    } catch (error) {
      console.error('Failed to parse Claude response:', error);
      console.log('Raw response:', data);
      
      return {
        summary: {
          totalComponents: 0,
          matchedComponents: 0,
          discrepanciesFound: 0,
          overallMatchPercentage: 0,
          criticalIssues: 0,
          majorIssues: 0,
          minorIssues: 0
        },
        components: [],
        globalIssues: [{
          issue: 'Failed to parse AI analysis response',
          severity: 'critical',
          suggestion: 'Please try again or check the console for details'
        }],
        parseError: true,
        rawResponse: data.content?.[0]?.text?.substring(0, 500)
      };
    }
  }

  async testConnection() {
    try {
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: 10,
          messages: [{
            role: 'user',
            content: 'Say "OK" if you can read this.'
          }]
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return { 
          success: false, 
          error: errorData.error?.message || `HTTP ${response.status}` 
        };
      }

      return { success: true };

    } catch (error) {
      return { 
        success: false, 
        error: error.message 
      };
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ClaudeService;
}

class FigmaDesignChecker {
  constructor() {
    this.figmaTabId = null;
    this.appTabId = null;
    this.figmaSpecs = null;
    this.appStyles = null;
    this.elementInfo = null;
    this.lastReport = null;
    this.isSelectingElement = false;

    this.init();
  }

  async init() {
    this.bindElements();
    this.bindEvents();
    await this.restoreState();
    await this.loadTabs();
    this.setupMessageListener();
    this.checkPendingElementSelection();
  }

  bindElements() {
    this.elements = {
      figmaTab: document.getElementById('figma-tab'),
      appTab: document.getElementById('app-tab'),
      figmaStatus: document.getElementById('figma-status'),
      appStatus: document.getElementById('app-status'),
      refreshTabs: document.getElementById('refresh-tabs'),
      captureFigma: document.getElementById('capture-figma'),
      selectElement: document.getElementById('select-element'),
      cancelSelection: document.getElementById('cancel-selection'),
      figmaCaptureStatus: document.getElementById('figma-capture-status'),
      appCaptureStatus: document.getElementById('app-capture-status'),
      selectionHelp: document.getElementById('selection-help'),
      compare: document.getElementById('compare'),
      resultsSection: document.getElementById('results-section'),
      summary: document.getElementById('summary'),
      discrepancies: document.getElementById('discrepancies'),
      copyReport: document.getElementById('copy-report'),
      clearResults: document.getElementById('clear-results'),
      manualFigma: document.getElementById('manual-figma'),
      manualApp: document.getElementById('manual-app'),
      manualCompare: document.getElementById('manual-compare'),
      toast: document.getElementById('toast')
    };
  }

  bindEvents() {
    this.elements.figmaTab.addEventListener('change', () => this.onFigmaTabChange());
    this.elements.appTab.addEventListener('change', () => this.onAppTabChange());
    this.elements.refreshTabs.addEventListener('click', () => this.loadTabs());
    this.elements.captureFigma.addEventListener('click', () => this.captureFigmaSpecs());
    this.elements.selectElement.addEventListener('click', () => this.startElementSelection());
    this.elements.cancelSelection.addEventListener('click', () => this.cancelElementSelection());
    this.elements.compare.addEventListener('click', () => this.runComparison());
    this.elements.copyReport.addEventListener('click', () => this.copyReport());
    this.elements.clearResults.addEventListener('click', () => this.clearResults());
    this.elements.manualCompare.addEventListener('click', () => this.runManualComparison());
  }

  setupMessageListener() {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === 'ELEMENT_SELECTED') {
        this.onElementSelected(message.data);
      } else if (message.type === 'ELEMENT_SELECTION_CANCELLED') {
        this.onElementSelectionCancelled();
      } else if (message.type === 'STATE_UPDATED') {
        this.restoreState();
      }
    });
  }

  async saveState() {
    const state = {
      figmaTabId: this.figmaTabId,
      appTabId: this.appTabId,
      figmaSpecs: this.figmaSpecs,
      appStyles: this.appStyles,
      elementInfo: this.elementInfo,
      lastReport: this.lastReport,
      isSelectingElement: this.isSelectingElement,
      timestamp: Date.now()
    };
    
    try {
      await chrome.storage.local.set({ figmaDesignCheckerState: state });
    } catch (error) {
      console.error('Error saving state:', error);
    }
  }

  async restoreState() {
    try {
      const result = await chrome.storage.local.get('figmaDesignCheckerState');
      const state = result.figmaDesignCheckerState;
      
      if (!state) return;
      
      const fiveMinutes = 5 * 60 * 1000;
      if (Date.now() - state.timestamp > fiveMinutes) {
        await chrome.storage.local.remove('figmaDesignCheckerState');
        return;
      }
      
      this.figmaTabId = state.figmaTabId;
      this.appTabId = state.appTabId;
      this.figmaSpecs = state.figmaSpecs;
      this.appStyles = state.appStyles;
      this.elementInfo = state.elementInfo;
      this.lastReport = state.lastReport;
      this.isSelectingElement = state.isSelectingElement;
      
      this.updateUIFromState();
      
    } catch (error) {
      console.error('Error restoring state:', error);
    }
  }

  updateUIFromState() {
    if (this.figmaSpecs) {
      this.updateCaptureStatus('figma', 'Captured!', true);
    }
    
    if (this.appStyles) {
      this.updateCaptureStatus('app', 'Captured!', true);
    }
    
    if (this.lastReport) {
      try {
        const comparisonResult = StyleComparator.compare(this.figmaSpecs, this.appStyles);
        this.displayResults(comparisonResult);
      } catch (e) {
        console.warn('Could not restore results display');
      }
    }
    
    if (this.isSelectingElement) {
      this.elements.selectElement.textContent = 'Selecting... (click element in app)';
      this.elements.selectionHelp.style.display = 'block';
    }
    
    this.updateButtonStates();
  }

  async checkPendingElementSelection() {
    try {
      const result = await chrome.storage.local.get(['pendingElementData', 'elementSelectionCancelled']);
      
      if (result.elementSelectionCancelled) {
        await chrome.storage.local.remove('elementSelectionCancelled');
        this.isSelectingElement = false;
        this.elements.selectElement.textContent = 'Select App Element';
        this.elements.selectElement.disabled = false;
        this.elements.selectionHelp.style.display = 'none';
        this.updateCaptureStatus('app', 'Cancelled');
        this.updateButtonStates();
        await this.saveState();
        return;
      }
      
      if (result.pendingElementData) {
        const data = result.pendingElementData;
        await chrome.storage.local.remove('pendingElementData');
        
        this.isSelectingElement = false;
        await this.processSelectedElement(data);
      }
    } catch (error) {
      console.error('Error checking pending element:', error);
    }
  }

  async loadTabs() {
    try {
      const tabs = await chrome.tabs.query({});
      
      this.elements.figmaTab.innerHTML = '<option value="">Select Figma tab...</option>';
      this.elements.appTab.innerHTML = '<option value="">Select your app tab...</option>';

      const figmaTabs = [];
      const appTabs = [];

      for (const tab of tabs) {
        if (!tab.url) continue;

        const option = document.createElement('option');
        option.value = tab.id;
        option.textContent = this.truncateText(tab.title || tab.url, 50);

        if (tab.url.includes('figma.com')) {
          figmaTabs.push({ tab, option: option.cloneNode(true) });
        } else if (!tab.url.startsWith('chrome://') && !tab.url.startsWith('chrome-extension://')) {
          appTabs.push({ tab, option: option.cloneNode(true) });
        }
      }

      for (const { option } of figmaTabs) {
        this.elements.figmaTab.appendChild(option);
      }

      for (const { option } of appTabs) {
        this.elements.appTab.appendChild(option);
      }

      if (this.figmaTabId) {
        this.elements.figmaTab.value = this.figmaTabId;
        if (!this.elements.figmaTab.value) {
          this.figmaTabId = null;
          this.figmaSpecs = null;
        }
      }
      
      if (this.appTabId) {
        this.elements.appTab.value = this.appTabId;
        if (!this.elements.appTab.value) {
          this.appTabId = null;
          this.appStyles = null;
        }
      }

      if (figmaTabs.length === 0) {
        this.setStatus('figma', 'No Figma tabs found', 'warning');
      } else if (this.figmaTabId) {
        this.setStatus('figma', 'Tab selected', 'success');
      }

      if (appTabs.length === 0) {
        this.setStatus('app', 'No app tabs found', 'warning');
      } else if (this.appTabId) {
        this.setStatus('app', 'Tab selected', 'success');
      }

      this.updateButtonStates();

    } catch (error) {
      console.error('Error loading tabs:', error);
      this.showToast('Error loading tabs: ' + error.message, 'error');
    }
  }

  async onFigmaTabChange() {
    this.figmaTabId = parseInt(this.elements.figmaTab.value) || null;
    this.figmaSpecs = null;
    this.updateCaptureStatus('figma', 'Not captured');
    this.updateButtonStates();
    
    if (this.figmaTabId) {
      this.setStatus('figma', 'Tab selected', 'success');
    } else {
      this.setStatus('figma', '', '');
    }
    
    await this.saveState();
  }

  async onAppTabChange() {
    this.appTabId = parseInt(this.elements.appTab.value) || null;
    this.appStyles = null;
    this.elementInfo = null;
    this.updateCaptureStatus('app', 'Not captured');
    this.updateButtonStates();
    
    if (this.appTabId) {
      this.setStatus('app', 'Tab selected', 'success');
    } else {
      this.setStatus('app', '', '');
    }
    
    await this.saveState();
  }

  updateButtonStates() {
    this.elements.captureFigma.disabled = !this.figmaTabId;
    this.elements.selectElement.disabled = !this.appTabId || this.isSelectingElement;
    this.elements.compare.disabled = !this.figmaSpecs || !this.appStyles;
  }

  async captureFigmaSpecs() {
    if (!this.figmaTabId) {
      this.showToast('Please select a Figma tab first', 'error');
      return;
    }

    this.elements.captureFigma.disabled = true;
    this.updateCaptureStatus('figma', 'Capturing...');
    
    await this.saveState();

    try {
      await chrome.scripting.executeScript({
        target: { tabId: this.figmaTabId },
        files: ['content-scripts/figma-extractor.js']
      });

      const extractResults = await chrome.scripting.executeScript({
        target: { tabId: this.figmaTabId },
        func: () => {
          if (window.__figmaDesignChecker_extractSpecs) {
            return window.__figmaDesignChecker_extractSpecs();
          }
          return { success: false, error: 'Extractor not loaded' };
        }
      });

      if (extractResults && extractResults[0] && extractResults[0].result) {
        const result = extractResults[0].result;
        
        if (result.success) {
          this.figmaSpecs = result.specs;
          this.updateCaptureStatus('figma', 'Captured!', true);
          this.showToast('Figma specs captured successfully', 'success');
          
          if (result.warning) {
            console.warn('Figma extraction warning:', result.warning);
          }
        } else {
          this.updateCaptureStatus('figma', 'Failed', false);
          this.showToast(result.error || 'Failed to capture Figma specs', 'error');
        }
      } else {
        throw new Error('No response from Figma extractor');
      }

    } catch (error) {
      console.error('Error capturing Figma specs:', error);
      this.updateCaptureStatus('figma', 'Error', false);
      this.showToast('Error: ' + error.message, 'error');
    } finally {
      this.elements.captureFigma.disabled = false;
      this.updateButtonStates();
      await this.saveState();
    }
  }

  async startElementSelection() {
    if (!this.appTabId) {
      this.showToast('Please select an app tab first', 'error');
      return;
    }

    this.isSelectingElement = true;
    this.elements.selectElement.disabled = true;
    this.elements.selectElement.textContent = 'Selecting... (click element in app)';
    this.elements.selectionHelp.style.display = 'block';
    this.updateCaptureStatus('app', 'Click an element in your app...');

    await this.saveState();

    try {
      await chrome.scripting.executeScript({
        target: { tabId: this.appTabId },
        files: ['content-scripts/app-selector.js']
      });

      await chrome.tabs.update(this.appTabId, { active: true });
      
      this.showToast('Click on an element in your app tab', 'success');

    } catch (error) {
      console.error('Error starting element selection:', error);
      this.showToast('Error: ' + error.message, 'error');
      this.onElementSelectionCancelled();
    }
  }

  async onElementSelected(elementData) {
    await chrome.storage.local.set({ pendingElementData: elementData });
    
    this.isSelectingElement = false;
    await this.processSelectedElement(elementData);
  }

  async processSelectedElement(elementData) {
    this.elements.selectElement.textContent = 'Select App Element';
    this.elements.selectionHelp.style.display = 'none';
    this.elementInfo = elementData;

    try {
      await chrome.scripting.executeScript({
        target: { tabId: this.appTabId },
        files: ['content-scripts/app-extractor.js']
      });

      const results = await chrome.scripting.executeScript({
        target: { tabId: this.appTabId },
        func: () => {
          if (window.__figmaDesignChecker_extractStyles) {
            return window.__figmaDesignChecker_extractStyles();
          }
          return { success: false, error: 'Extractor not loaded' };
        }
      });

      if (results && results[0] && results[0].result) {
        const result = results[0].result;
        
        if (result.success) {
          this.appStyles = result.styles;
          this.elementInfo = result.styles.element;
          this.updateCaptureStatus('app', 'Captured!', true);
          this.showToast('App styles captured successfully', 'success');
        } else {
          this.updateCaptureStatus('app', 'Failed', false);
          this.showToast(result.error || 'Failed to capture app styles', 'error');
        }
      }

    } catch (error) {
      console.error('Error extracting app styles:', error);
      this.updateCaptureStatus('app', 'Error', false);
      this.showToast('Error: ' + error.message, 'error');
    } finally {
      this.updateButtonStates();
      await this.saveState();
    }
  }

  async onElementSelectionCancelled() {
    this.isSelectingElement = false;
    this.elements.selectElement.textContent = 'Select App Element';
    this.elements.selectElement.disabled = false;
    this.elements.selectionHelp.style.display = 'none';
    this.updateCaptureStatus('app', 'Cancelled');
    this.updateButtonStates();
    await this.saveState();
  }

  async cancelElementSelection() {
    try {
      if (this.appTabId) {
        await chrome.scripting.executeScript({
          target: { tabId: this.appTabId },
          func: () => {
            if (window.__figmaDesignChecker_cleanup) {
              window.__figmaDesignChecker_cleanup();
            }
          }
        });
      }
    } catch (error) {
      console.warn('Could not cleanup selector:', error);
    }
    
    await chrome.storage.local.remove(['pendingElementData', 'elementSelectionCancelled']);
    await this.onElementSelectionCancelled();
    this.showToast('Selection cancelled', 'success');
  }

  async runComparison() {
    if (!this.figmaSpecs || !this.appStyles) {
      this.showToast('Please capture both Figma specs and app styles first', 'error');
      return;
    }

    try {
      const comparisonResult = StyleComparator.compare(this.figmaSpecs, this.appStyles);
      this.lastReport = ReportGenerator.generate(comparisonResult, this.elementInfo);
      this.displayResults(comparisonResult);
      this.showToast('Comparison complete', 'success');
      await this.saveState();

    } catch (error) {
      console.error('Error running comparison:', error);
      this.showToast('Error: ' + error.message, 'error');
    }
  }

  runManualComparison() {
    try {
      const figmaInput = this.elements.manualFigma.value.trim();
      const appInput = this.elements.manualApp.value.trim();

      if (!figmaInput || !appInput) {
        this.showToast('Please enter both Figma specs and app styles', 'error');
        return;
      }

      const figmaSpecs = this.parseManualInput(figmaInput);
      const appStyles = this.parseManualInput(appInput);

      const comparisonResult = StyleComparator.compare(figmaSpecs, appStyles);
      this.lastReport = ReportGenerator.generate(comparisonResult, { tagName: 'manual-input' });
      this.displayResults(comparisonResult);
      this.showToast('Manual comparison complete', 'success');

    } catch (error) {
      console.error('Error in manual comparison:', error);
      this.showToast('Error parsing input: ' + error.message, 'error');
    }
  }

  parseManualInput(input) {
    const parsed = JSON.parse(input);
    
    return {
      layout: {
        padding: parsed.padding,
        gap: parsed.gap,
        width: parsed.width,
        height: parsed.height,
        margin: parsed.margin
      },
      typography: {
        fontSize: parsed.fontSize || parsed['font-size'],
        fontWeight: parsed.fontWeight || parsed['font-weight'],
        lineHeight: parsed.lineHeight || parsed['line-height'],
        fontFamily: parsed.fontFamily || parsed['font-family']
      },
      colors: parsed.colors || (parsed.color ? [parsed.color] : []),
      effects: {
        borderRadius: parsed.borderRadius || parsed['border-radius'],
        boxShadow: parsed.boxShadow || parsed['box-shadow'],
        opacity: parsed.opacity
      }
    };
  }

  displayResults(comparisonResult) {
    this.elements.resultsSection.style.display = 'block';

    const { discrepancies, summary } = comparisonResult;
    
    if (discrepancies.length === 0) {
      this.elements.summary.className = 'summary success';
      this.elements.summary.textContent = '✓ ' + summary;
      this.elements.discrepancies.innerHTML = '';
    } else {
      this.elements.summary.className = 'summary warning';
      this.elements.summary.textContent = '⚠ ' + summary;
      
      this.elements.discrepancies.innerHTML = discrepancies.map(d => `
        <div class="discrepancy-item">
          <div class="discrepancy-header">
            <span class="discrepancy-property">${d.property}</span>
            <span class="severity-badge ${d.severity}">${d.severity}</span>
          </div>
          <div class="discrepancy-values">
            <div class="value-item">
              <div class="value-label">Expected (Figma)</div>
              <div class="value-content">${this.escapeHtml(d.expected)}</div>
            </div>
            <div class="value-item">
              <div class="value-label">Actual (App)</div>
              <div class="value-content">${this.escapeHtml(d.actual)}</div>
            </div>
          </div>
        </div>
      `).join('');
    }

    this.elements.resultsSection.scrollIntoView({ behavior: 'smooth' });
  }

  async copyReport() {
    if (!this.lastReport) {
      this.showToast('No report to copy. Run a comparison first.', 'error');
      return;
    }

    try {
      await navigator.clipboard.writeText(this.lastReport);
      this.showToast('Report copied to clipboard!', 'success');
    } catch (error) {
      console.error('Error copying to clipboard:', error);
      
      const textarea = document.createElement('textarea');
      textarea.value = this.lastReport;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      this.showToast('Report copied to clipboard!', 'success');
    }
  }

  async clearResults() {
    this.elements.resultsSection.style.display = 'none';
    this.elements.summary.textContent = '';
    this.elements.discrepancies.innerHTML = '';
    this.lastReport = null;
    this.figmaSpecs = null;
    this.appStyles = null;
    this.elementInfo = null;
    this.updateCaptureStatus('figma', 'Not captured');
    this.updateCaptureStatus('app', 'Not captured');
    this.updateButtonStates();
    await this.saveState();
  }

  updateCaptureStatus(type, text, success = null) {
    const element = type === 'figma' 
      ? this.elements.figmaCaptureStatus 
      : this.elements.appCaptureStatus;
    
    element.textContent = text;
    element.className = 'capture-status';
    
    if (success === true) {
      element.classList.add('captured');
    } else if (success === false) {
      element.classList.add('error');
    }
  }

  setStatus(type, text, statusClass) {
    const element = type === 'figma' 
      ? this.elements.figmaStatus 
      : this.elements.appStatus;
    
    element.textContent = text;
    element.className = 'status ' + (statusClass || '');
  }

  showToast(message, type = '') {
    this.elements.toast.textContent = message;
    this.elements.toast.className = 'toast show ' + type;
    
    setTimeout(() => {
      this.elements.toast.className = 'toast';
    }, 3000);
  }

  truncateText(text, maxLength) {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength - 3) + '...';
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new FigmaDesignChecker();
});

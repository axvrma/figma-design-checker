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
      figmaBadge: document.getElementById('figma-badge'),
      appBadge: document.getElementById('app-badge'),
      figmaCard: document.getElementById('figma-card'),
      appCard: document.getElementById('app-card'),
      refreshTabs: document.getElementById('refresh-tabs'),
      captureFigma: document.getElementById('capture-figma'),
      selectElement: document.getElementById('select-element'),
      cancelSelection: document.getElementById('cancel-selection'),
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
      this.updateCardStatus('figma', 'Captured', true);
    }
    
    if (this.appStyles) {
      this.updateCardStatus('app', 'Captured', true);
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
      this.elements.selectionHelp.style.display = 'flex';
    }
    
    this.updateButtonStates();
    this.updateHeaderSubtitle();
  }

  async checkPendingElementSelection() {
    try {
      const result = await chrome.storage.local.get(['pendingElementData', 'elementSelectionCancelled']);
      
      if (result.elementSelectionCancelled) {
        await chrome.storage.local.remove('elementSelectionCancelled');
        this.isSelectingElement = false;
        this.elements.selectElement.disabled = false;
        this.elements.selectionHelp.style.display = 'none';
        this.updateCardStatus('app', 'Cancelled', false);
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
      this.elements.appTab.innerHTML = '<option value="">Select app tab...</option>';

      const figmaTabs = [];
      const appTabs = [];

      for (const tab of tabs) {
        if (!tab.url) continue;

        const option = document.createElement('option');
        option.value = tab.id;
        option.textContent = this.truncateText(tab.title || tab.url, 40);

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

      this.updateButtonStates();
      this.updateHeaderSubtitle();

    } catch (error) {
      console.error('Error loading tabs:', error);
      this.showToast('Error loading tabs', 'error');
    }
  }

  updateHeaderSubtitle() {
    const subtitle = document.querySelector('.header__subtitle');
    const readyCount = (this.figmaSpecs ? 1 : 0) + (this.appStyles ? 1 : 0);
    const status = readyCount === 2 ? 'Ready to compare' : `${readyCount}/2 captured`;
    subtitle.textContent = `2 sources • ${status}`;
  }

  async onFigmaTabChange() {
    this.figmaTabId = parseInt(this.elements.figmaTab.value) || null;
    this.figmaSpecs = null;
    this.updateCardStatus('figma', 'Not Ready', false);
    this.updateButtonStates();
    this.updateHeaderSubtitle();
    
    if (this.figmaTabId) {
      this.setPathStatus('figma', 'Tab selected');
    } else {
      this.setPathStatus('figma', 'No tab selected');
    }
    
    await this.saveState();
  }

  async onAppTabChange() {
    this.appTabId = parseInt(this.elements.appTab.value) || null;
    this.appStyles = null;
    this.elementInfo = null;
    this.updateCardStatus('app', 'Not Ready', false);
    this.updateButtonStates();
    this.updateHeaderSubtitle();
    
    if (this.appTabId) {
      this.setPathStatus('app', 'Tab selected');
    } else {
      this.setPathStatus('app', 'No tab selected');
    }
    
    await this.saveState();
  }

  updateButtonStates() {
    this.elements.captureFigma.disabled = !this.figmaTabId;
    this.elements.selectElement.disabled = !this.appTabId || this.isSelectingElement;
    this.elements.compare.disabled = !this.figmaSpecs || !this.appStyles;
  }

  updateCardStatus(type, text, isRunning) {
    const badge = type === 'figma' ? this.elements.figmaBadge : this.elements.appBadge;
    const card = type === 'figma' ? this.elements.figmaCard : this.elements.appCard;
    
    badge.className = 'source-card__status' + (isRunning ? ' running' : '');
    badge.querySelector('.status-text').textContent = text;
    
    if (isRunning) {
      card.classList.add('captured');
    } else {
      card.classList.remove('captured');
    }
  }

  setPathStatus(type, text) {
    const element = type === 'figma' ? this.elements.figmaStatus : this.elements.appStatus;
    element.innerHTML = `<span class="material-symbols-rounded">link</span><span>${text}</span>`;
  }

  async captureFigmaSpecs() {
    if (!this.figmaTabId) {
      this.showToast('Select a Figma tab first', 'error');
      return;
    }

    this.elements.captureFigma.disabled = true;
    this.updateCardStatus('figma', 'Capturing...', false);
    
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
          this.updateCardStatus('figma', 'Captured', true);
          this.setPathStatus('figma', 'Specs captured successfully');
          this.showToast('Figma specs captured', 'success');
        } else {
          this.updateCardStatus('figma', 'Failed', false);
          this.showToast(result.error || 'Capture failed', 'error');
        }
      } else {
        throw new Error('No response from extractor');
      }

    } catch (error) {
      console.error('Error capturing Figma specs:', error);
      this.updateCardStatus('figma', 'Error', false);
      this.showToast('Capture failed', 'error');
    } finally {
      this.elements.captureFigma.disabled = false;
      this.updateButtonStates();
      this.updateHeaderSubtitle();
      await this.saveState();
    }
  }

  async startElementSelection() {
    if (!this.appTabId) {
      this.showToast('Select an app tab first', 'error');
      return;
    }

    this.isSelectingElement = true;
    this.elements.selectElement.disabled = true;
    this.elements.selectionHelp.style.display = 'flex';
    this.updateCardStatus('app', 'Selecting...', false);

    await this.saveState();

    try {
      await chrome.scripting.executeScript({
        target: { tabId: this.appTabId },
        files: ['content-scripts/app-selector.js']
      });

      await chrome.tabs.update(this.appTabId, { active: true });
      
      this.showToast('Click an element in your app', 'success');

    } catch (error) {
      console.error('Error starting element selection:', error);
      this.showToast('Selection failed', 'error');
      this.onElementSelectionCancelled();
    }
  }

  async onElementSelected(elementData) {
    await chrome.storage.local.set({ pendingElementData: elementData });
    
    this.isSelectingElement = false;
    await this.processSelectedElement(elementData);
  }

  async processSelectedElement(elementData) {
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
          this.updateCardStatus('app', 'Captured', true);
          this.setPathStatus('app', `<${this.elementInfo.tagName}> element captured`);
          this.showToast('Element captured', 'success');
        } else {
          this.updateCardStatus('app', 'Failed', false);
          this.showToast(result.error || 'Capture failed', 'error');
        }
      }

    } catch (error) {
      console.error('Error extracting app styles:', error);
      this.updateCardStatus('app', 'Error', false);
      this.showToast('Capture failed', 'error');
    } finally {
      this.updateButtonStates();
      this.updateHeaderSubtitle();
      await this.saveState();
    }
  }

  async onElementSelectionCancelled() {
    this.isSelectingElement = false;
    this.elements.selectElement.disabled = false;
    this.elements.selectionHelp.style.display = 'none';
    this.updateCardStatus('app', 'Cancelled', false);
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
      this.showToast('Capture both sources first', 'error');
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
      this.showToast('Comparison failed', 'error');
    }
  }

  runManualComparison() {
    try {
      const figmaInput = this.elements.manualFigma.value.trim();
      const appInput = this.elements.manualApp.value.trim();

      if (!figmaInput || !appInput) {
        this.showToast('Enter both values', 'error');
        return;
      }

      const figmaSpecs = this.parseManualInput(figmaInput);
      const appStyles = this.parseManualInput(appInput);

      const comparisonResult = StyleComparator.compare(figmaSpecs, appStyles);
      this.lastReport = ReportGenerator.generate(comparisonResult, { tagName: 'manual-input' });
      this.displayResults(comparisonResult);
      this.showToast('Comparison complete', 'success');

    } catch (error) {
      console.error('Error in manual comparison:', error);
      this.showToast('Invalid JSON input', 'error');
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
      this.elements.summary.className = 'results-summary success';
      this.elements.summary.innerHTML = `<span class="material-symbols-rounded">check_circle</span>${summary}`;
      this.elements.discrepancies.innerHTML = '';
    } else {
      this.elements.summary.className = 'results-summary warning';
      this.elements.summary.innerHTML = `<span class="material-symbols-rounded">warning</span>${summary}`;
      
      this.elements.discrepancies.innerHTML = discrepancies.map(d => `
        <div class="discrepancy-item ${d.severity}">
          <div class="discrepancy-item__header">
            <span class="discrepancy-item__property">${d.property}</span>
            <span class="severity-chip ${d.severity}">${d.severity}</span>
          </div>
          <div class="discrepancy-item__values">
            <div class="value-block">
              <div class="value-block__label">Expected</div>
              <div class="value-block__value">${this.escapeHtml(d.expected)}</div>
            </div>
            <div class="value-block">
              <div class="value-block__label">Actual</div>
              <div class="value-block__value">${this.escapeHtml(d.actual)}</div>
            </div>
          </div>
        </div>
      `).join('');
    }

    this.elements.resultsSection.scrollIntoView({ behavior: 'smooth' });
  }

  async copyReport() {
    if (!this.lastReport) {
      this.showToast('No report to copy', 'error');
      return;
    }

    try {
      await navigator.clipboard.writeText(this.lastReport);
      this.showToast('Copied to clipboard', 'success');
    } catch (error) {
      console.error('Error copying to clipboard:', error);
      
      const textarea = document.createElement('textarea');
      textarea.value = this.lastReport;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      this.showToast('Copied to clipboard', 'success');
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
    this.updateCardStatus('figma', 'Not Ready', false);
    this.updateCardStatus('app', 'Not Ready', false);
    this.setPathStatus('figma', 'No tab selected');
    this.setPathStatus('app', 'No tab selected');
    this.updateButtonStates();
    this.updateHeaderSubtitle();
    await this.saveState();
    this.showToast('Results cleared', 'success');
  }

  showToast(message, type = '') {
    const toast = this.elements.toast;
    const iconMap = {
      success: 'check_circle',
      error: 'error',
      '': 'info'
    };
    
    toast.innerHTML = `
      <span class="material-symbols-rounded toast__icon">${iconMap[type] || 'info'}</span>
      <span class="toast__text">${message}</span>
    `;
    toast.className = 'toast show ' + type;
    
    setTimeout(() => {
      toast.className = 'toast';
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

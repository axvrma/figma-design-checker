class FigmaDesignChecker {
  constructor() {
    this.figmaTabId = null;
    this.appTabId = null;
    this.figmaSpecs = null;
    this.appStyles = null;
    this.elementInfo = null;
    this.lastReport = null;
    this.isSelectingElement = false;
    
    this.currentMode = 'single';
    this.figmaScreenshot = null;
    this.appScreenshot = null;
    this.domComponents = null;
    this.aiAnalysisResult = null;
    this.claudeService = null;
    this.apiKey = null;

    this.init();
  }

  async init() {
    this.bindElements();
    this.bindEvents();
    await this.loadApiKey();
    await this.restoreState();
    await this.loadTabs();
    this.setupMessageListener();
    this.checkPendingElementSelection();
    this.checkApiKeyWarning();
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
      toast: document.getElementById('toast'),
      headerSubtitle: document.getElementById('header-subtitle'),
      
      modeSingle: document.getElementById('mode-single'),
      modeFullpage: document.getElementById('mode-fullpage'),
      singleModeContent: document.getElementById('single-mode-content'),
      fullpageModeContent: document.getElementById('fullpage-mode-content'),
      
      settingsBtn: document.getElementById('settings-btn'),
      settingsModal: document.getElementById('settings-modal'),
      closeSettings: document.getElementById('close-settings'),
      apiKeyInput: document.getElementById('api-key-input'),
      toggleApiKeyVisibility: document.getElementById('toggle-api-key-visibility'),
      testApiKey: document.getElementById('test-api-key'),
      apiTestResult: document.getElementById('api-test-result'),
      saveSettings: document.getElementById('save-settings'),
      cancelSettings: document.getElementById('cancel-settings'),
      
      apiKeyWarning: document.getElementById('api-key-warning'),
      openSettingsFromWarning: document.getElementById('open-settings-from-warning'),
      figmaTabFullpage: document.getElementById('figma-tab-fullpage'),
      appTabFullpage: document.getElementById('app-tab-fullpage'),
      figmaFrameBadge: document.getElementById('figma-frame-badge'),
      appPageBadge: document.getElementById('app-page-badge'),
      figmaPreview: document.getElementById('figma-preview'),
      appPreview: document.getElementById('app-preview'),
      captureFigmaFrame: document.getElementById('capture-figma-frame'),
      captureAppPage: document.getElementById('capture-app-page'),
      aiCompare: document.getElementById('ai-compare'),
      
      progressSection: document.getElementById('progress-section'),
      progressTitle: document.getElementById('progress-title'),
      progressFill: document.getElementById('progress-fill'),
      progressStatus: document.getElementById('progress-status'),
      
      aiResultsSection: document.getElementById('ai-results-section'),
      aiSummary: document.getElementById('ai-summary'),
      aiComponents: document.getElementById('ai-components'),
      downloadPdf: document.getElementById('download-pdf'),
      clearAiResults: document.getElementById('clear-ai-results')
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
    
    this.elements.modeSingle.addEventListener('click', () => this.switchMode('single'));
    this.elements.modeFullpage.addEventListener('click', () => this.switchMode('fullpage'));
    
    this.elements.settingsBtn.addEventListener('click', () => this.openSettings());
    this.elements.closeSettings.addEventListener('click', () => this.closeSettings());
    this.elements.cancelSettings.addEventListener('click', () => this.closeSettings());
    this.elements.saveSettings.addEventListener('click', () => this.saveSettings());
    this.elements.toggleApiKeyVisibility.addEventListener('click', () => this.toggleApiKeyVisibility());
    this.elements.testApiKey.addEventListener('click', () => this.testApiKey());
    this.elements.openSettingsFromWarning?.addEventListener('click', () => this.openSettings());
    
    this.elements.figmaTabFullpage.addEventListener('change', () => this.onFigmaTabFullpageChange());
    this.elements.appTabFullpage.addEventListener('change', () => this.onAppTabFullpageChange());
    this.elements.captureFigmaFrame.addEventListener('click', () => this.captureFigmaFrame());
    this.elements.captureAppPage.addEventListener('click', () => this.captureAppPage());
    this.elements.aiCompare.addEventListener('click', () => this.runAIComparison());
    this.elements.downloadPdf.addEventListener('click', () => this.downloadPdfReport());
    this.elements.clearAiResults.addEventListener('click', () => this.clearAIResults());
  }

  switchMode(mode) {
    this.currentMode = mode;
    
    this.elements.modeSingle.classList.toggle('active', mode === 'single');
    this.elements.modeFullpage.classList.toggle('active', mode === 'fullpage');
    
    this.elements.singleModeContent.style.display = mode === 'single' ? 'block' : 'none';
    this.elements.fullpageModeContent.style.display = mode === 'fullpage' ? 'block' : 'none';
    
    this.checkApiKeyWarning();
  }

  async loadApiKey() {
    try {
      const result = await chrome.storage.local.get('claudeApiKey');
      this.apiKey = result.claudeApiKey || null;
      if (this.apiKey) {
        this.claudeService = new ClaudeService(this.apiKey);
      }
    } catch (error) {
      console.error('Error loading API key:', error);
    }
  }

  checkApiKeyWarning() {
    if (this.currentMode === 'fullpage' && !this.apiKey) {
      this.elements.apiKeyWarning.style.display = 'flex';
    } else {
      this.elements.apiKeyWarning.style.display = 'none';
    }
  }

  openSettings() {
    this.elements.settingsModal.style.display = 'flex';
    if (this.apiKey) {
      this.elements.apiKeyInput.value = this.apiKey;
    }
  }

  closeSettings() {
    this.elements.settingsModal.style.display = 'none';
    this.elements.apiKeyInput.value = '';
    this.elements.apiTestResult.textContent = '';
    this.elements.apiTestResult.className = 'api-test-result';
  }

  toggleApiKeyVisibility() {
    const input = this.elements.apiKeyInput;
    const icon = this.elements.toggleApiKeyVisibility.querySelector('.material-symbols-rounded');
    
    if (input.type === 'password') {
      input.type = 'text';
      icon.textContent = 'visibility_off';
    } else {
      input.type = 'password';
      icon.textContent = 'visibility';
    }
  }

  async testApiKey() {
    const apiKey = this.elements.apiKeyInput.value.trim();
    
    if (!apiKey) {
      this.elements.apiTestResult.textContent = 'Please enter an API key';
      this.elements.apiTestResult.className = 'api-test-result error';
      return;
    }
    
    this.elements.testApiKey.disabled = true;
    this.elements.apiTestResult.textContent = 'Testing connection...';
    this.elements.apiTestResult.className = 'api-test-result';
    
    try {
      const testService = new ClaudeService(apiKey);
      const result = await testService.testConnection();
      
      if (result.success) {
        this.elements.apiTestResult.textContent = 'Connection successful!';
        this.elements.apiTestResult.className = 'api-test-result success';
      } else {
        this.elements.apiTestResult.textContent = `Error: ${result.error}`;
        this.elements.apiTestResult.className = 'api-test-result error';
      }
    } catch (error) {
      this.elements.apiTestResult.textContent = `Error: ${error.message}`;
      this.elements.apiTestResult.className = 'api-test-result error';
    } finally {
      this.elements.testApiKey.disabled = false;
    }
  }

  async saveSettings() {
    const apiKey = this.elements.apiKeyInput.value.trim();
    
    try {
      await chrome.storage.local.set({ claudeApiKey: apiKey });
      this.apiKey = apiKey;
      
      if (apiKey) {
        this.claudeService = new ClaudeService(apiKey);
      } else {
        this.claudeService = null;
      }
      
      this.closeSettings();
      this.checkApiKeyWarning();
      this.showToast('Settings saved', 'success');
    } catch (error) {
      console.error('Error saving settings:', error);
      this.showToast('Failed to save settings', 'error');
    }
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
      currentMode: this.currentMode,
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
      
      if (state.currentMode) {
        this.switchMode(state.currentMode);
      }
      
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
      this.elements.figmaTabFullpage.innerHTML = '<option value="">Select Figma tab...</option>';
      this.elements.appTabFullpage.innerHTML = '<option value="">Select app tab...</option>';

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
        this.elements.figmaTab.appendChild(option.cloneNode(true));
        this.elements.figmaTabFullpage.appendChild(option.cloneNode(true));
      }

      for (const { option } of appTabs) {
        this.elements.appTab.appendChild(option.cloneNode(true));
        this.elements.appTabFullpage.appendChild(option.cloneNode(true));
      }

      if (this.figmaTabId) {
        this.elements.figmaTab.value = this.figmaTabId;
        this.elements.figmaTabFullpage.value = this.figmaTabId;
        if (!this.elements.figmaTab.value) {
          this.figmaTabId = null;
          this.figmaSpecs = null;
        }
      }
      
      if (this.appTabId) {
        this.elements.appTab.value = this.appTabId;
        this.elements.appTabFullpage.value = this.appTabId;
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
    const readyCount = (this.figmaSpecs ? 1 : 0) + (this.appStyles ? 1 : 0);
    const status = readyCount === 2 ? 'Ready to compare' : `${readyCount}/2 captured`;
    this.elements.headerSubtitle.textContent = `2 sources • ${status}`;
  }

  async onFigmaTabChange() {
    this.figmaTabId = parseInt(this.elements.figmaTab.value) || null;
    this.figmaSpecs = null;
    this.updateCardStatus('figma', 'Not Ready', false);
    this.updateButtonStates();
    this.updateHeaderSubtitle();
    
    if (this.figmaTabId) {
      this.setPathStatus('figma', 'Tab selected');
      this.elements.figmaTabFullpage.value = this.figmaTabId;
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
      this.elements.appTabFullpage.value = this.appTabId;
    } else {
      this.setPathStatus('app', 'No tab selected');
    }
    
    await this.saveState();
  }

  onFigmaTabFullpageChange() {
    this.figmaTabId = parseInt(this.elements.figmaTabFullpage.value) || null;
    this.figmaScreenshot = null;
    this.updateFullpageBadge('figma', 'Not Captured', false);
    this.updateFullpagePreview('figma', null);
    this.elements.figmaTab.value = this.figmaTabId || '';
    this.updateFullpageButtonStates();
  }

  onAppTabFullpageChange() {
    this.appTabId = parseInt(this.elements.appTabFullpage.value) || null;
    this.appScreenshot = null;
    this.domComponents = null;
    this.updateFullpageBadge('app', 'Not Captured', false);
    this.updateFullpagePreview('app', null);
    this.elements.appTab.value = this.appTabId || '';
    this.updateFullpageButtonStates();
  }

  updateButtonStates() {
    this.elements.captureFigma.disabled = !this.figmaTabId;
    this.elements.selectElement.disabled = !this.appTabId || this.isSelectingElement;
    this.elements.compare.disabled = !this.figmaSpecs || !this.appStyles;
    this.updateFullpageButtonStates();
  }

  updateFullpageButtonStates() {
    const figmaTabId = parseInt(this.elements.figmaTabFullpage.value) || null;
    const appTabId = parseInt(this.elements.appTabFullpage.value) || null;
    
    this.elements.captureFigmaFrame.disabled = !figmaTabId;
    this.elements.captureAppPage.disabled = !appTabId;
    this.elements.aiCompare.disabled = !this.figmaScreenshot || !this.appScreenshot || !this.apiKey;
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

  updateFullpageBadge(type, text, isRunning) {
    const badge = type === 'figma' ? this.elements.figmaFrameBadge : this.elements.appPageBadge;
    badge.className = 'source-card__status' + (isRunning ? ' running' : '');
    badge.querySelector('.status-text').textContent = text;
  }

  updateFullpagePreview(type, imageData) {
    const preview = type === 'figma' ? this.elements.figmaPreview : this.elements.appPreview;
    
    if (imageData) {
      preview.innerHTML = `<img src="${imageData}" alt="${type} screenshot">`;
      preview.classList.add('has-image');
    } else {
      preview.innerHTML = `
        <span class="material-symbols-rounded">image</span>
        <span>No screenshot</span>
      `;
      preview.classList.remove('has-image');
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

  async captureFigmaFrame() {
    const tabId = parseInt(this.elements.figmaTabFullpage.value);
    if (!tabId) {
      this.showToast('Select a Figma tab first', 'error');
      return;
    }

    this.elements.captureFigmaFrame.disabled = true;
    this.updateFullpageBadge('figma', 'Capturing...', false);

    try {
      const screenshot = await chrome.tabs.captureVisibleTab(null, { format: 'png' });
      
      this.figmaScreenshot = screenshot;
      this.updateFullpageBadge('figma', 'Captured', true);
      this.updateFullpagePreview('figma', screenshot);
      this.showToast('Figma frame captured', 'success');

    } catch (error) {
      console.error('Error capturing Figma frame:', error);
      this.updateFullpageBadge('figma', 'Failed', false);
      this.showToast('Capture failed - make sure Figma tab is active', 'error');
    } finally {
      this.elements.captureFigmaFrame.disabled = false;
      this.updateFullpageButtonStates();
    }
  }

  async captureAppPage() {
    const tabId = parseInt(this.elements.appTabFullpage.value);
    if (!tabId) {
      this.showToast('Select an app tab first', 'error');
      return;
    }

    this.elements.captureAppPage.disabled = true;
    this.updateFullpageBadge('app', 'Capturing...', false);

    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content-scripts/page-capture.js', 'content-scripts/dom-extractor.js']
      });

      await chrome.scripting.executeScript({
        target: { tabId },
        func: () => {
          if (window.__figmaDesignChecker_scrollToTop) {
            window.__figmaDesignChecker_scrollToTop();
          }
        }
      });

      await new Promise(resolve => setTimeout(resolve, 200));

      const screenshot = await chrome.tabs.captureVisibleTab(null, { format: 'png' });

      const domResults = await chrome.scripting.executeScript({
        target: { tabId },
        func: () => {
          if (window.__figmaDesignChecker_extractDOM) {
            return window.__figmaDesignChecker_extractDOM();
          }
          return { success: false, components: [] };
        }
      });

      this.appScreenshot = screenshot;
      this.domComponents = domResults?.[0]?.result?.components || [];
      
      this.updateFullpageBadge('app', 'Captured', true);
      this.updateFullpagePreview('app', screenshot);
      this.showToast(`App page captured (${this.domComponents.length} components)`, 'success');

    } catch (error) {
      console.error('Error capturing app page:', error);
      this.updateFullpageBadge('app', 'Failed', false);
      this.showToast('Capture failed - make sure app tab is active', 'error');
    } finally {
      this.elements.captureAppPage.disabled = false;
      this.updateFullpageButtonStates();
    }
  }

  async runAIComparison() {
    if (!this.figmaScreenshot || !this.appScreenshot) {
      this.showToast('Capture both screenshots first', 'error');
      return;
    }

    if (!this.apiKey || !this.claudeService) {
      this.showToast('Add your Claude API key in settings', 'error');
      this.openSettings();
      return;
    }

    this.elements.aiCompare.disabled = true;
    this.elements.progressSection.style.display = 'block';
    this.elements.aiResultsSection.style.display = 'none';
    
    this.updateProgress(10, 'Preparing images...');

    try {
      this.updateProgress(30, 'Sending to Claude AI...');
      
      const result = await this.claudeService.analyzeAndMatchComponents(
        this.figmaScreenshot,
        this.appScreenshot,
        this.domComponents
      );

      this.updateProgress(90, 'Processing results...');
      
      this.aiAnalysisResult = result;
      this.displayAIResults(result);
      
      this.updateProgress(100, 'Complete!');
      
      setTimeout(() => {
        this.elements.progressSection.style.display = 'none';
      }, 500);
      
      this.showToast('AI analysis complete', 'success');

    } catch (error) {
      console.error('Error in AI comparison:', error);
      this.elements.progressSection.style.display = 'none';
      this.showToast(`AI analysis failed: ${error.message}`, 'error');
    } finally {
      this.elements.aiCompare.disabled = false;
      this.updateFullpageButtonStates();
    }
  }

  updateProgress(percent, status) {
    this.elements.progressFill.style.width = `${percent}%`;
    this.elements.progressStatus.textContent = status;
    
    if (percent < 100) {
      this.elements.progressTitle.textContent = 'Analyzing...';
    } else {
      this.elements.progressTitle.textContent = 'Complete';
    }
  }

  displayAIResults(result) {
    this.elements.aiResultsSection.style.display = 'block';
    
    const summary = result.summary || {};
    const matchPercent = summary.overallMatchPercentage || 0;
    
    this.elements.aiSummary.innerHTML = `
      <div class="ai-summary__stats">
        <div class="ai-summary__stat">
          <div class="ai-summary__stat-value ${matchPercent >= 80 ? 'success' : matchPercent >= 60 ? 'warning' : 'error'}">${matchPercent}%</div>
          <div class="ai-summary__stat-label">Match Rate</div>
        </div>
        <div class="ai-summary__stat">
          <div class="ai-summary__stat-value">${summary.totalComponents || 0}</div>
          <div class="ai-summary__stat-label">Components</div>
        </div>
        <div class="ai-summary__stat">
          <div class="ai-summary__stat-value error">${summary.discrepanciesFound || 0}</div>
          <div class="ai-summary__stat-label">Issues</div>
        </div>
      </div>
      <div class="ai-summary__match-bar">
        <div class="ai-summary__match-fill" style="width: ${matchPercent}%"></div>
      </div>
    `;
    
    const components = result.components || [];
    const componentsWithIssues = components.filter(c => c.discrepancies && c.discrepancies.length > 0);
    
    if (componentsWithIssues.length === 0) {
      this.elements.aiComponents.innerHTML = `
        <div class="ai-component-item match">
          <div class="ai-component-item__header">
            <span class="ai-component-item__name">All components match!</span>
          </div>
          <div class="ai-component-item__issues">No discrepancies found between the design and implementation.</div>
        </div>
      `;
    } else {
      this.elements.aiComponents.innerHTML = componentsWithIssues.map(comp => `
        <div class="ai-component-item ${comp.overallStatus || 'partial'}">
          <div class="ai-component-item__header">
            <span class="ai-component-item__name">${this.escapeHtml(comp.name || 'Unknown')}</span>
            <span class="ai-component-item__type">${comp.type || 'component'}</span>
          </div>
          <div class="ai-component-item__issues">
            ${comp.discrepancies.length} issue${comp.discrepancies.length !== 1 ? 's' : ''}: 
            ${comp.discrepancies.slice(0, 2).map(d => d.property).join(', ')}
            ${comp.discrepancies.length > 2 ? '...' : ''}
          </div>
        </div>
      `).join('');
    }
    
    this.elements.aiResultsSection.scrollIntoView({ behavior: 'smooth' });
  }

  async downloadPdfReport() {
    if (!this.aiAnalysisResult) {
      this.showToast('No analysis results to export', 'error');
      return;
    }

    this.elements.downloadPdf.disabled = true;
    this.showToast('Generating PDF...', 'success');

    try {
      const pdfGenerator = new PDFReportGenerator();
      
      const metadata = {
        figmaUrl: this.elements.figmaTabFullpage.selectedOptions[0]?.text || 'Figma Design',
        appUrl: this.elements.appTabFullpage.selectedOptions[0]?.text || 'Web Application'
      };
      
      const pdfBlob = await pdfGenerator.generate(
        this.aiAnalysisResult,
        this.figmaScreenshot,
        this.appScreenshot,
        metadata
      );
      
      const url = URL.createObjectURL(pdfBlob);
      const timestamp = new Date().toISOString().slice(0, 10);
      
      await chrome.downloads.download({
        url: url,
        filename: `design-comparison-report-${timestamp}.pdf`,
        saveAs: true
      });
      
      this.showToast('PDF downloaded', 'success');

    } catch (error) {
      console.error('Error generating PDF:', error);
      this.showToast('Failed to generate PDF', 'error');
    } finally {
      this.elements.downloadPdf.disabled = false;
    }
  }

  clearAIResults() {
    this.elements.aiResultsSection.style.display = 'none';
    this.elements.aiSummary.innerHTML = '';
    this.elements.aiComponents.innerHTML = '';
    this.aiAnalysisResult = null;
    this.figmaScreenshot = null;
    this.appScreenshot = null;
    this.domComponents = null;
    this.updateFullpageBadge('figma', 'Not Captured', false);
    this.updateFullpageBadge('app', 'Not Captured', false);
    this.updateFullpagePreview('figma', null);
    this.updateFullpagePreview('app', null);
    this.updateFullpageButtonStates();
    this.showToast('Results cleared', 'success');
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

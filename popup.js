const btnRunAuto = document.getElementById('btnRunAuto');
const statusDiv = document.getElementById('status');
const caseNumbersInput = document.getElementById('caseNumbers');

document.addEventListener('DOMContentLoaded', () => {
  chrome.storage.local.get(['caseNumbers'], (data) => {
    if (data.caseNumbers) caseNumbersInput.value = data.caseNumbers;
  });
  caseNumbersInput.addEventListener('change', () => {
    chrome.storage.local.set({ caseNumbers: caseNumbersInput.value });
  });
  btnRunAuto.addEventListener('click', runAutoOnCases);
});

// ============================================
// THE KEY FIX: Inject content script if missing
// ============================================
async function ensureContentScriptInjected(tabId) {
  try {
    // Try to ping the content script
    await sendTabMessage(tabId, { action: 'ping' });
    console.log('Content script already loaded');
    return true;
  } catch (e) {
    // Content script not loaded — inject it now
    console.log('Injecting content script into tab', tabId);
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tabId },
        files: ['content.js']
      });
      // Give it a moment to initialize
      await sleep(500);
      
      // Verify it's now responding
      await sendTabMessage(tabId, { action: 'ping' });
      console.log('Content script injected successfully');
      return true;
    } catch (injectError) {
      console.error('Failed to inject content script:', injectError);
      throw new Error('Could not inject content script. Make sure you are on the Smartee ERP page.');
    }
  }
}

function sendTabMessage(tabId, message) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, message, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(response);
      }
    });
  });
}



// ============================================
// HARDCODED WORKFLOW PLAYBACK
// ============================================
async function runAutoOnCases() {
  const caseNumbersText = caseNumbersInput.value.trim();
  if (!caseNumbersText) {
    alert('Please enter case numbers!');
    return;
  }

  const caseNumbers = caseNumbersText.split(',').map(n => n.trim()).filter(n => n);
  if (caseNumbers.length === 0) {
    alert('No valid case numbers entered');
    return;
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.url.includes('erp.smarteealigners.eu')) {
    alert('Please navigate to the ERP page first!');
    return;
  }

  btnRunAuto.disabled = true;
  updateStatus(`Auto-Processing ${caseNumbers.length} cases... (You can close this popup)`, 'playing');

  try {
    await ensureContentScriptInjected(tab.id);
    await sleep(500);
    
    // Send all cases to the content script at once
    sendTabMessage(tab.id, {
      action: 'runAutoWorkflow',
      caseNumbers: caseNumbers
    }).then(result => {
      if (result && result.success) {
        updateStatus(`Auto Done! ✅ ${result.successCount} success, ❌ ${result.failCount} failed`, 'idle');
      } else {
        updateStatus(`Error: ${result?.error || 'Unknown error'}`, 'idle');
      }
      btnRunAuto.disabled = false;
    }).catch(err => {
      // If the popup is closed, this catch will trigger, which is fine
      console.error("Popup closed or error:", err);
    });

  } catch (err) {
    console.error(`Failed to start:`, err);
    updateStatus(`Failed to start: ${err.message}`, 'idle');
    btnRunAuto.disabled = false;
  }
}

function waitForTabComplete(tabId) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error('Page load timeout'));
    }, 30000);

    function listener(id, changeInfo) {
      if (id === tabId && changeInfo.status === 'complete') {
        clearTimeout(timeout);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    }

    chrome.tabs.onUpdated.addListener(listener);
  });
}



function updateStatus(msg, cls) {
  statusDiv.textContent = msg;
  statusDiv.className = 'status ' + cls;
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}
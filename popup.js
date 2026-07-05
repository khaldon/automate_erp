let recordedActions = [];

const btnRecord = document.getElementById('btnRecord');
const btnStop = document.getElementById('btnStop');
const btnPlay = document.getElementById('btnPlay');
const btnRunAuto = document.getElementById('btnRunAuto');
const btnClear = document.getElementById('btnClear');
const actionsLog = document.getElementById('actionsLog');
const statusDiv = document.getElementById('status');
const caseNumbersInput = document.getElementById('caseNumbers');

document.addEventListener('DOMContentLoaded', () => {
  loadSavedActions();
  btnRecord.addEventListener('click', startRecording);
  btnStop.addEventListener('click', stopRecording);
  btnPlay.addEventListener('click', playOnCases);
  btnRunAuto.addEventListener('click', runAutoOnCases);
  btnClear.addEventListener('click', clearRecording);
  actionsLog.addEventListener('click', onActionsLogClick);
});

function onActionsLogClick(e) {
  const btn = e.target.closest('.btn-dynamic-toggle');
  if (!btn) return;
  const idx = parseInt(btn.dataset.index, 10);
  toggleDynamic(idx);
}

function toggleDynamic(idx) {
  if (!recordedActions[idx]) return;
  const action = recordedActions[idx];
  action.dynamic = action.dynamic === 'caseNumber' ? null : 'caseNumber';
  chrome.storage.local.set({ recordedActions: recordedActions });
  displayActions(recordedActions);
}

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
// RECORDING
// ============================================
async function startRecording() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab || !tab.url.includes('erp.smarteealigners.eu')) {
    alert('Please navigate to https://erp.smarteealigners.eu first!\n\nCurrent URL: ' + (tab?.url || 'no tab'));
    return;
  }

  try {
    // THIS IS THE CRITICAL STEP
    await ensureContentScriptInjected(tab.id);

    recordedActions = [];
    await chrome.storage.local.set({ recordedActions: [], isRecording: true });

    const response = await sendTabMessage(tab.id, { action: 'startRecording' });
    console.log('Start recording response:', response);

    btnRecord.disabled = true;
    btnStop.disabled = false;
    btnPlay.disabled = true;
    actionsLog.innerHTML = '<div class="empty">⏺ Recording... click around on the page!</div>';
    updateStatus('Recording... Perform actions on the page', 'recording');

  } catch (error) {
    console.error('startRecording error:', error);
    alert('Error: ' + error.message);
  }
}

async function stopRecording() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  btnRecord.disabled = false;
  btnStop.disabled = true;
  btnPlay.disabled = false;

  if (!tab) {
    updateStatus('No active tab', 'idle');
    return;
  }

  try {
    await ensureContentScriptInjected(tab.id);

    const response = await sendTabMessage(tab.id, { action: 'stopRecording' });
    console.log('Stop recording response:', response);

    const data = await chrome.storage.local.get(['recordedActions']);
    recordedActions = data.recordedActions || [];
    await chrome.storage.local.set({ isRecording: false });

    if (recordedActions.length > 0) {
      displayActions(recordedActions);
      updateStatus(`✅ Done! ${recordedActions.length} action(s) captured`, 'idle');
    } else {
      actionsLog.innerHTML = '<div class="empty">No actions captured. Make sure you clicked on page elements.</div>';
      updateStatus('No actions captured', 'idle');
    }

  } catch (error) {
    console.error('stopRecording error:', error);
    updateStatus('Error: ' + error.message, 'idle');
  }
}

// ============================================
// PLAYBACK
// ============================================
async function playOnCases() {
  if (recordedActions.length === 0) {
    alert('No actions recorded! Record some actions first.');
    return;
  }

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

  btnPlay.disabled = true;
  btnRecord.disabled = true;

  let success = 0, failed = 0;

  for (let i = 0; i < caseNumbers.length; i++) {
    const caseNum = caseNumbers[i];
    updateStatus(`Processing ${i + 1}/${caseNumbers.length}: Case ${caseNum}`, 'playing');

    try {
      await processCase(caseNum, tab.id);
      success++;
    } catch (err) {
      failed++;
      console.error(`Case ${caseNum} failed:`, err);
    }

    if (i < caseNumbers.length - 1) await sleep(2000);
  }

  btnPlay.disabled = false;
  btnRecord.disabled = false;
  updateStatus(`Done! ✅ ${success} success, ❌ ${failed} failed`, 'idle');
}

async function processCase(caseNumber, tabId) {
  // Inject content script
  await ensureContentScriptInjected(tabId);
  await sleep(500);

  // Play actions
  const result = await sendTabMessage(tabId, {
    action: 'playActions',
    actions: recordedActions,
    caseNumber
  });

  console.log(`Case ${caseNumber} result:`, result);

  if (!result?.success) {
    throw new Error(result?.error || 'Playback failed');
  }

  await sleep(2000);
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

  btnPlay.disabled = true;
  btnRecord.disabled = true;
  btnRunAuto.disabled = true;

  let success = 0, failed = 0;

  for (let i = 0; i < caseNumbers.length; i++) {
    const caseNum = caseNumbers[i];
    updateStatus(`Auto-Processing ${i + 1}/${caseNumbers.length}: Case ${caseNum}`, 'playing');

    try {
      await ensureContentScriptInjected(tab.id);
      await sleep(500);
      const result = await sendTabMessage(tab.id, {
        action: 'runAutoWorkflow',
        caseNumber: caseNum
      });
      console.log(`Case ${caseNum} auto result:`, result);
      if (!result?.success) {
        throw new Error(result?.error || 'Workflow failed');
      }
      success++;
    } catch (err) {
      failed++;
      console.error(`Case ${caseNum} auto failed:`, err);
    }

    if (i < caseNumbers.length - 1) await sleep(2000);
  }

  btnPlay.disabled = false;
  btnRecord.disabled = false;
  btnRunAuto.disabled = false;
  updateStatus(`Auto Done! ✅ ${success} success, ❌ ${failed} failed`, 'idle');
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

// ============================================
// UI HELPERS
// ============================================
function displayActions(actions) {
  if (!actions || actions.length === 0) {
    actionsLog.innerHTML = '<div class="empty">No actions recorded yet.</div>';
    return;
  }
  actionsLog.innerHTML = actions.map((a, i) => {
    let detail = '';
    if (a.type === 'click') detail = a.text ? `"${a.text.substring(0, 40)}"` : '';
    if (a.type === 'change') detail = `${a.inputType} = ${a.value}`;
    if (a.type === 'input') detail = `"${a.value}"`;

    const label = `${i + 1}. [${a.type.toUpperCase()}] ${escapeHtml(a.selector)} ${escapeHtml(detail)}`;

    // Only text-style change actions (not checkboxes) can be marked as "use case number"
    const canBeDynamic = a.type === 'change' && a.inputType !== 'checkbox' && a.inputType !== 'radio';
    const isDynamic = a.dynamic === 'caseNumber';
    const toggleBtn = canBeDynamic
      ? `<button class="btn-dynamic-toggle" data-index="${i}" title="Use case number here instead of the recorded text">🔑${isDynamic ? ' ON' : ''}</button>`
      : '';

    return `<div class="action-item${isDynamic ? ' dynamic' : ''}">
      <span class="action-text">${label}</span>
      ${toggleBtn}
    </div>`;
  }).join('');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function saveActions(actions) {
  chrome.storage.local.set({ recordedActions: actions });
}

function loadSavedActions() {
  chrome.storage.local.get(['recordedActions', 'caseNumbers', 'isRecording'], (data) => {
    if (data.recordedActions?.length > 0) {
      recordedActions = data.recordedActions;
      displayActions(recordedActions);
      if (!data.isRecording) {
        updateStatus(`Loaded ${recordedActions.length} saved action(s)`, 'idle');
      }
    }
    if (data.caseNumbers) caseNumbersInput.value = data.caseNumbers;
    
    if (data.isRecording) {
      btnRecord.disabled = true;
      btnStop.disabled = false;
      btnPlay.disabled = true;
      actionsLog.innerHTML = '<div class="empty">⏺ Recording in progress... click around on the page!</div>';
      updateStatus('Recording... Perform actions on the page', 'recording');
    }
  });
}

function clearRecording() {
  recordedActions = [];
  actionsLog.innerHTML = '<div class="empty">Actions will appear here...</div>';
  chrome.storage.local.remove(['recordedActions', 'isRecording']);
  updateStatus('Cleared', 'idle');
}

function updateStatus(msg, cls) {
  statusDiv.textContent = msg;
  statusDiv.className = 'status ' + cls;
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}
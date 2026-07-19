// Background service worker

chrome.runtime.onInstalled.addListener(() => {
  console.log('Smartee ERP Automator installed');
});

// Handle extension updates
chrome.runtime.onUpdateAvailable.addListener(() => {
  console.log('Extension update available');
});
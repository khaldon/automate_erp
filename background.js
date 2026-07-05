// Background service worker

chrome.runtime.onInstalled.addListener(() => {
  console.log('Smartee ERP Task Recorder installed');
});

// Handle extension updates
chrome.runtime.onUpdateAvailable.addListener(() => {
  console.log('Extension update available');
});
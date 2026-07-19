// Guard against multiple injections
if (window.__smarteeRecorderLoaded) {
    console.log('Recorder already loaded, skipping duplicate injection');
} else {
    window.__smarteeRecorderLoaded = true;
    initRecorder();
}

function initRecorder() {
    console.log('✅ Smartee content script initialized');

    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        switch (request.action) {
            case 'ping':
                sendResponse({ status: 'ready' });
                return false;
            case 'runAutoWorkflow':
                // Pass the array of case numbers received from the popup
                runAutoWorkflowBatch(request.caseNumbers)
                    .then(result => sendResponse(result))
                    .catch(err => sendResponse({ success: false, error: err.message }));
                return true; // Indicates an async response
        }
    });

    async function runAutoWorkflowBatch(caseNumbers) {
        console.log(`🚀 Starting batch processing of ${caseNumbers.length} cases...`);
        let successCount = 0;
        let failCount = 0;
        
        for (let i = 0; i < caseNumbers.length; i++) {
            const caseNum = caseNumbers[i];
            console.log(`⏳ Processing case ${i + 1} of ${caseNumbers.length}: ${caseNum}`);
            
            try {
                const result = await runAutoWorkflow(caseNum);
                if (result.success) {
                    successCount++;
                } else {
                    failCount++;
                }
            } catch (err) {
                console.error(`❌ Case ${caseNum} failed with error:`, err);
                failCount++;
            }
            
            // Wait 2 seconds before the next case (if there is one)
            if (i < caseNumbers.length - 1) {
                console.log(`⏱️ Waiting 2 seconds before next case...`);
                await sleep(2000);
            }
        }
        
        console.log(`✅ Batch processing complete. Success: ${successCount}, Failed: ${failCount}`);
        return { success: true, successCount, failCount };
    }

    // Helper function for delays
    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // ============================================
    // REFACTORED HARDCODED AUTO WORKFLOW (SIMPLIFIED TASK PROCESSING with Robust Checkbox Click)
    // ============================================

    // Define the CSP-safe clearAll function
    function clearAll() {
        console.log("🧹 Debug: Running CSP-safe clearAll function...");
        // 1. Clear inputs based on labels (similar to old method)
        const selectorsToClear = ['Cre.date:', 'Sub.status:', 'Task source:', 'Proc.status:', 'Sub. date:', 'Process :', 'Insp.result:', 'Ord.comp:', 'Task type:'];
        selectorsToClear.forEach(label => {
            const container = Array.from(document.querySelectorAll('.el-form-item'))
                .find(el => el.innerText.includes(label));
            if (container) {
                // Focus the input first, might help trigger Vue watchers
                const input = container.querySelector('input');
                if (input) {
                    input.focus();
                    input.select(); // Select all text
                }
                // Clear the value and dispatch events
                container.querySelectorAll('input').forEach(inp => {
                    inp.value = '';
                    inp.dispatchEvent(new Event('input', { bubbles: true }));
                    inp.dispatchEvent(new Event('change', { bubbles: true }));
                    // Also try blur event, sometimes needed for Vue to finalize
                    inp.dispatchEvent(new Event('blur', { bubbles: true }));
                });
            }
        });

        // 2. Click the 'Reset' button if it exists
        const resetBtn = Array.from(document.querySelectorAll('button.el-button'))
          .find(btn => btn.innerText.includes('Reset') || btn.innerText.includes('Clear'));
        if (resetBtn) {
            console.log("🖱️ Debug: Clicking 'Reset/Clear' button");
            resetBtn.click();
        }
    }

    // Define the robust checkbox click function
    function clickFirstCheckboxRobustly() {
        console.log("🖱️ Debug: Attempting robust click on the first row checkbox.");
        // 1. Target the checkbox in the 'fixed-left' wrapper
        // (In vxe-table, this is usually the active layer for checkboxes)
        const checkbox = document.querySelector('.vxe-table--fixed-left-wrapper .vxe-body--row:first-child .vxe-cell--checkbox');

        if (checkbox) {
            // 2. Simulate a full Mouse Click sequence (Down -> Up -> Click)
            // This triggers all listeners that standard .click() might miss
            ['mousedown', 'mouseup', 'click'].forEach(type => {
                checkbox.dispatchEvent(new MouseEvent(type, {
                    view: window,
                    bubbles: true,
                    cancelable: true,
                    buttons: 1
                }));
            });

            console.log("✅ Simulated click on the checkbox.");

            // 3. Optional: Give the UI a moment to react, then check the 'Claim' button
            setTimeout(() => {
                const claimBtn = Array.from(document.querySelectorAll('button'))
                    .find(btn => btn.innerText.trim() === 'Claim');

                if (claimBtn && claimBtn.disabled) {
                    console.warn("Claim button is still disabled. Trying manual state update...");
                    // Fallback: Trigger a change event on the table itself
                    const table = document.querySelector('.vxe-table');
                    if (table) table.dispatchEvent(new Event('change', { bubbles: true }));
                } else {
                    console.log("Claim button seems enabled or appeared.");
                }
            }, 100);

        } else {
            console.error("❌ Checkbox not found in fixed-left wrapper. Make sure the first row is visible.");
            // Fallback: Try finding it in the main body if fixed wrapper isn't used or visible
            const fallbackCheckbox = document.querySelector('.vxe-body--row:first-child .vxe-cell--checkbox input[type="checkbox"]');
            if (fallbackCheckbox) {
                console.log("🖱️ Debug: Found checkbox in main body, attempting standard click as fallback.");
                // Simulate click on the input inside the cell
                ['mousedown', 'mouseup', 'click'].forEach(type => {
                    fallbackCheckbox.dispatchEvent(new MouseEvent(type, {
                        view: window,
                        bubbles: true,
                        cancelable: true,
                        buttons: 1
                    }));
                });
            } else {
                console.error("❌ Checkbox not found in main body either.");
            }
        }
    }


    async function runAutoWorkflow(caseNumber) {
        console.log(`\n========================================`);
        console.log(`🤖 STARTING AUTO WORKFLOW FOR CASE: ${caseNumber}`);
        console.log(`========================================\n`);

        // Helper 1: Extract row details dynamically based on header names
        function getFirstRowDetails() {
            const headerRow = document.querySelector('.vxe-header--row');
            const firstRow = document.querySelector('.vxe-body--row');
            if (!headerRow || !firstRow) {
                console.error("❌ Debug: Table structure not found.");
                return null;
            }
            const headers = Array.from(headerRow.querySelectorAll('.vxe-header--column'))
                .map(th => th.innerText.trim());
            const cells = Array.from(firstRow.querySelectorAll('.vxe-body--column'))
                .map(td => td.innerText.trim());
            const dataMap = {};
            headers.forEach((header, index) => {
                if (header) {
                    dataMap[header] = cells[index];
                }
            });
            const details = {
                rowElement: firstRow, // REQUIRED for automation to click the checkbox
                orderNumber: dataMap["Order number."],
                caseNumber: dataMap["Case number"],
                process: dataMap["Process"],
                autoCutStatus: dataMap["Auto cut status"],
                channelSource: dataMap["Channel source"],
                taskType: dataMap["Task type"],
                taskNumber: dataMap["Task number"],
                processor: dataMap["Processor"],
                procStatus: dataMap["Proc.status"]
            };
            console.table(details);
            return details;
        }

        // Helper 2: Combines your 'Clear Filtration' and 'Search' scripts
        async function clearAndSearchCase() {
            console.log("🧹 Debug: Clearing existing filters...");
            // Use the CSP-safe clearAll function defined above
            clearAll(); // First call
            await sleep(100); // Small delay
            clearAll(); // Second call
            await sleep(300); // Delay after clearing

            console.log(`⌨️ Debug: Typing case number '${caseNumber}' into search input...`);
            const searchInput = document.querySelector('input[placeholder="Please enter keywords to search"]');
            if (searchInput) {
                searchInput.value = caseNumber;
                searchInput.dispatchEvent(new Event('input', { bubbles: true }));
                searchInput.dispatchEvent(new Event('change', { bubbles: true }));
            }
            await sleep(200);

            const searchButton = document.querySelector('.el-button--primary .el-icon-search')?.parentElement || document.querySelector('.el-icon-search');
            if (searchButton) {
                console.log("🖱️ Debug: Clicking 'Search' button");
                searchButton.click();
            } else {
                console.error("❌ Debug: Search button not found!");
            }
            await sleep(1000); // Wait for search results
        }



        // --- 1. Make sure we are in task allocation tab ---
        const taskAllocationLink = Array.from(document.querySelectorAll('.el-menu-item')).find(el => el.textContent.trim().toLowerCase() === 'task allocation');
        if (taskAllocationLink) {
            console.log("🖱️ Debug: Clicking 'Task Allocation' tab from sidebar");
            taskAllocationLink.click();
        }
        await sleep(800);

        // --- 2 & 3. Clear filtration, add case number, and click search ---
        await clearAndSearchCase();

        // --- 4. Check box of first row if match and channel source is CC:System/Manual ---
        let rowData = getFirstRowDetails();
        if (!rowData || rowData.caseNumber !== caseNumber) {
            console.error(`❌ Debug: Aborting. Expected case ${caseNumber}, but found ${rowData ? rowData.caseNumber : 'nothing'}`);
            return { success: false, error: "Case mismatch or not found" };
        }

        const channelSrc = (rowData.channelSource || "").toLowerCase();
        if (channelSrc.includes('cc: system') || channelSrc.includes('cc:system') || channelSrc.includes('cc: manual') || channelSrc.includes('cc:manual')) {
            // Use the new robust function to click the checkbox
            clickFirstCheckboxRobustly();
            await sleep(300); // Increased delay to account for robust click sequence

            // --- 5. Click Claim and Confirm ---
            // Locate and click the 'Claim' button
            const claimBtn = Array.from(document.querySelectorAll('button')).find(btn => btn.innerText.trim() === 'Claim');
            if (claimBtn) {
                console.log("🖱️ Debug: Clicking 'Claim' button");
                claimBtn.click();
            } else {
                console.error("❌ Debug: 'Claim' button not found after clicking checkbox.");
                return { success: false, error: "Claim button not found after selecting task." };
            }
            await sleep(400);

            const messageBox = Array.from(document.querySelectorAll('.el-message-box')).find(box => box.innerText.includes('Are you sure you want to claim?'));
            if (messageBox) {
                const confirmBtn = Array.from(messageBox.querySelectorAll('button')).find(btn => btn.innerText.trim() === 'Confirm');
                if (confirmBtn) {
                    console.log(" mouseClicked: Clicking 'Confirm' button on popup modal");
                    confirmBtn.click();
                }
            }
            await sleep(800);
        } else {
            return { success: false, error: "Channel source is not CC:System or CC:Manual" };
        }

        // --- 6. Go to task processing tab ---
        const taskProcessingLink = Array.from(document.querySelectorAll('.el-menu-item')).find(el => el.textContent.trim().toLowerCase() === 'task processing');
        if (taskProcessingLink) {
            console.log(" mouseClicked: Clicking 'Task Processing' tab from sidebar");
            taskProcessingLink.click();
        }
        await sleep(800);

        // --- 7. Check the box of the first top row as previous ---
        await clearAndSearchCase();
        rowData = getFirstRowDetails();
        if (!rowData || rowData.caseNumber !== caseNumber) return { success: false, error: "Case not found in Task Processing" };

        // Use the robust function again in Task Processing
        clickFirstCheckboxRobustly();
        await sleep(300); // Increased delay

        // --- 8. Click tooltip icon (New Simplified Logic) ---
        console.log("🔍 Debug: Attempting to click Tooltip/Edit icon in Task Processing");
        const tooltipIcon = document.querySelector('.vxe-cell i.el-tooltip.el-icon-edit');
        if (tooltipIcon) {
            console.log(" mouseClicked: Clicking Tooltip/Edit icon in Task Processing");
            tooltipIcon.click();
        } else {
            console.warn("⚠️ Tooltip/Edit icon not found in Task Processing.");
            // The script continues, assuming the process might proceed differently or the icon appears later.
            // You might want to add error handling here if this step is critical.
        }
        await sleep(200);

        // Find the Submit button specifically in the footer
        const submitBtn = Array.from(document.querySelectorAll('button'))
            .find(btn => btn.innerText.trim() === 'Submit');
        if (submitBtn) {
            console.log(" mouseClicked: Clicking 'Submit' button for Data Check");
            submitBtn.click();
            console.log('Data Check submitted.');
        } else {
            console.warn("⚠️ Submit button not found for Data Check.");
        }

        console.log(`\n========================================`);
        console.log(`✅ AUTO WORKFLOW FINISHED FOR CASE: ${caseNumber}`);
        console.log(`========================================\n`);
        return { success: true };
    }
}
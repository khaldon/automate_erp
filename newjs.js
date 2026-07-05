// Find the menu item that contains the text "task allocation"
const taskAllocationLink = Array.from(document.querySelectorAll('.el-menu-item'))
  .find(el => el.textContent.trim().toLowerCase() === 'task allocation');

if (taskAllocationLink) {
  taskAllocationLink.click();
}


// Find the menu item that contains the text "task processing"
const taskProcessingLink = Array.from(document.querySelectorAll('.el-menu-item'))
  .find(el => el.textContent.trim().toLowerCase() === 'task processing');

if (taskProcessingLink) {
  taskProcessingLink.click();
}


// Find the button that contains the search icon
const searchButton = document.querySelector('.el-button--primary .el-icon-search')?.parentElement 
                  || document.querySelector('.el-icon-search');

if (searchButton) {
  searchButton.click();
}

// click claim button
const claimBtn = Array.from(document.querySelectorAll('button'))
  .find(btn => btn.innerText.trim() === 'Claim');

if (claimBtn) {
  claimBtn.click();
}


// Click the first available tooltip icon 
const tooltipElement = document.querySelector('.task-processing-container .el-tooltip, .el-tooltip');
if (tooltipElement) {
  tooltipElement.click();
}


// create filter by data (but the start data doesn't delete it )

const creDateContainer = Array.from(document.querySelectorAll('.el-form-item'))
  .find(el => el.innerText.includes('Cre.date:'));

if (creDateContainer) {
  const inputs = creDateContainer.querySelectorAll('input');
  inputs.forEach(input => {
    input.value = '';
    input.dispatchEvent(new Event('input')); // Notify Vue/Element UI of change
    input.dispatchEvent(new Event('change'));
  });
}


// add input in search input 
const searchInput = document.querySelector('input[placeholder="Please enter keywords to search"]');

if (searchInput) {
  const textToType = "Your Search Term";
  
  // Set the value
  searchInput.value = textToType;
  
  // Trigger events so Vue.js picks up the change
  searchInput.dispatchEvent(new Event('input', { bubbles: true }));
  searchInput.dispatchEvent(new Event('change', { bubbles: true }));
  
  console.log(`Input added: ${textToType}`);
}


// Targets the View icon (eye)
// const viewIcon = document.querySelector('.vxe-body--row .el-icon-view');

// if (viewIcon) {
//   viewIcon.click();
//   console.log('View icon clicked');
// }

// Targets the Edit icon (pen) in the first available row
const editIcon = document.querySelector('.vxe-body--row .el-icon-edit');

if (editIcon) {
  editIcon.click();
  console.log('Edit icon clicked');
}



// Specifically targeting Cre.date and Sub.status
const selectorsToClear = ['Cre.date:', 'Sub.status:', 'Task source:', 
    'Proc.status:', 'Sub. date:', 'Process :', 'Insp.result:', 
'Ord.comp:', 'Task type:'];

selectorsToClear.forEach(label => {
  const container = Array.from(document.querySelectorAll('.el-form-item'))
    .find(el => el.innerText.includes(label));
    
  if (container) {
    container.querySelectorAll('input').forEach(input => {
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
});


// To click the "Confirm" button within that specific "Are you sure you want to claim?" message box

const messageBox = Array.from(document.querySelectorAll('.el-message-box'))
  .find(box => box.innerText.includes('Are you sure you want to claim?'));

if (messageBox) {
  const confirmBtn = Array.from(messageBox.querySelectorAll('button'))
    .find(btn => btn.innerText.trim() === 'Confirm');
    
  if (confirmBtn) {
    confirmBtn.click();
  }
}


// get all the table data and display it in the console
function getFirstRowDetails() {
  const firstRow = document.querySelector('.vxe-body--row');
  
  if (!firstRow) {
    console.error("No rows found.");
    return null;
  }

  // Map all cells in the row
  const cells = Array.from(firstRow.querySelectorAll('.vxe-body--column'));

  const details = {
    caseNumber:    cells[1]?.innerText.trim(),  // UDR...
    orderNumber:   cells[2]?.innerText.trim(),  // 2508...
    process:       cells[5]?.innerText.trim(),  // Digital model processing
    autoCutStatus: cells[6]?.innerText.trim(),  // Qualified/Repair status
    channelSource: cells[8]?.innerText.trim(),  // CC: Manual / CC: System
    taskType:      cells[9]?.innerText.trim(),  // Aligner / Retainer
    processor:     cells[16]?.innerText.trim(), // Name of the person
    
    // Derived values
    isAutoCut: cells[6]?.innerText.toLowerCase().includes('qualified') ? 'Yes' : 'No'
  };

  console.table(details); // Displays the data in a clean table in the console
  return details;
}

// Run the function
const rowData = getFirstRowDetails();


// Find the Submit button specifically in the footer
const submitBtn = Array.from(document.querySelectorAll('button'))
  .find(btn => btn.innerText.trim() === 'Submit');

if (submitBtn) {
  submitBtn.click();
  console.log('Data Check submitted.');
}

// each script or each function in this code do different things I would like to create google chrom extension to automate clicking by using this code. there are orders for each script I will give you the following ordered steps to need for automation. 

// 1- make sure we are in task allocation tab

// 2- clear filteration 

// 3-user will add case number in search bar and click on search button. 

// 4-check box the the first row that case number in the table match case number in search input and must channel source to be cc:system if either dont' processed

// 5-if cc:manual check the box of the first then click on claim and then the wait until the pop up show and click on Confirm 

// 6- go to task processing tab. 

// 7- check the box of the first top row as previous. 

// 8-if in taskprocessing  process is data check click on tooltip icon and click the pop out new window click on sumbit 
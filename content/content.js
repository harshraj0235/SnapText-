// SnapText Pro — Content Script
// Handles area selection for screenshot capture

(() => {
  let isSelecting = false;
  let startX = 0, startY = 0;
  let overlay = null;
  let selectionBox = null;
  let dimensionLabel = null;
  let instructionLabel = null;

  // ═══════════════════════════════════════════
  // MESSAGE LISTENER
  // ═══════════════════════════════════════════
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'START_AREA_SELECT') {
      startSelection();
      sendResponse({ status: 'ok' });
    }
    return false;
  });

  // ═══════════════════════════════════════════
  // START SELECTION MODE
  // ═══════════════════════════════════════════
  function startSelection() {
    // Prevent double activation
    if (overlay) return;

    // Create overlay
    overlay = document.createElement('div');
    overlay.id = 'snaptext-overlay';
    document.body.appendChild(overlay);

    // Create instruction tooltip
    instructionLabel = document.createElement('div');
    instructionLabel.id = 'snaptext-instruction';
    instructionLabel.innerHTML = `
      📸 Click and drag to select area &nbsp;|&nbsp; 
      <span class="snaptext-kbd">ESC</span> to cancel
    `;
    document.body.appendChild(instructionLabel);

    // Create dimension label
    dimensionLabel = document.createElement('div');
    dimensionLabel.id = 'snaptext-dimensions';
    dimensionLabel.style.display = 'none';
    document.body.appendChild(dimensionLabel);

    // Event listeners
    overlay.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
  }

  // ═══════════════════════════════════════════
  // MOUSE HANDLERS
  // ═══════════════════════════════════════════
  function onMouseDown(e) {
    e.preventDefault();
    e.stopPropagation();

    isSelecting = true;
    startX = e.clientX;
    startY = e.clientY;

    // Remove instruction
    if (instructionLabel) {
      instructionLabel.remove();
      instructionLabel = null;
    }

    // Create selection box
    selectionBox = document.createElement('div');
    selectionBox.id = 'snaptext-selection';
    
    // Add corner handles
    ['tl', 'tr', 'bl', 'br'].forEach(pos => {
      const handle = document.createElement('div');
      handle.className = `snaptext-handle snaptext-handle-${pos}`;
      selectionBox.appendChild(handle);
    });

    document.body.appendChild(selectionBox);

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }

  function onMouseMove(e) {
    if (!isSelecting) return;
    e.preventDefault();

    const currentX = e.clientX;
    const currentY = e.clientY;

    const left = Math.min(startX, currentX);
    const top = Math.min(startY, currentY);
    const width = Math.abs(currentX - startX);
    const height = Math.abs(currentY - startY);

    // Update selection box
    selectionBox.style.left = left + 'px';
    selectionBox.style.top = top + 'px';
    selectionBox.style.width = width + 'px';
    selectionBox.style.height = height + 'px';

    // Update dimension label
    dimensionLabel.style.display = 'block';
    dimensionLabel.textContent = `${width} × ${height} px`;
    dimensionLabel.style.left = (left + width / 2 - 40) + 'px';
    dimensionLabel.style.top = (top + height + 12) + 'px';

    // If label would go off screen, put it above
    if (top + height + 40 > window.innerHeight) {
      dimensionLabel.style.top = (top - 30) + 'px';
    }
  }

  function onMouseUp(e) {
    if (!isSelecting) return;
    e.preventDefault();

    isSelecting = false;
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup', onMouseUp);

    const currentX = e.clientX;
    const currentY = e.clientY;

    const rect = {
      x: Math.min(startX, currentX),
      y: Math.min(startY, currentY),
      width: Math.abs(currentX - startX),
      height: Math.abs(currentY - startY),
      devicePixelRatio: window.devicePixelRatio || 1
    };

    // Minimum selection size
    if (rect.width < 10 || rect.height < 10) {
      cleanup();
      return;
    }

    // Flash effect on selection
    if (selectionBox) {
      selectionBox.style.background = 'rgba(168, 85, 247, 0.2)';
      selectionBox.style.border = '2px solid #a855f7';
    }

    // Small delay for visual feedback
    setTimeout(() => {
      cleanup();
      // Send selection to background
      chrome.runtime.sendMessage({
        type: 'AREA_SELECTED',
        rect: rect
      });
    }, 200);
  }

  // ═══════════════════════════════════════════
  // KEYBOARD HANDLER
  // ═══════════════════════════════════════════
  function onKeyDown(e) {
    if (e.key === 'Escape') {
      cleanup();
    }
  }

  // ═══════════════════════════════════════════
  // CLEANUP
  // ═══════════════════════════════════════════
  function cleanup() {
    isSelecting = false;

    if (overlay) {
      overlay.removeEventListener('mousedown', onMouseDown);
      overlay.remove();
      overlay = null;
    }
    if (selectionBox) {
      selectionBox.remove();
      selectionBox = null;
    }
    if (dimensionLabel) {
      dimensionLabel.remove();
      dimensionLabel = null;
    }
    if (instructionLabel) {
      instructionLabel.remove();
      instructionLabel = null;
    }

    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup', onMouseUp);
    document.removeEventListener('keydown', onKeyDown);
  }
})();

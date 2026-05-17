// SnapText Pro — Offscreen Document Script
// Handles heavy OCR processing tasks that require DOM access

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'OFFSCREEN_OCR') {
    performOCR(message.imageData, message.language)
      .then(result => sendResponse(result))
      .catch(err => sendResponse({ error: err.message }));
    return true;
  }
});

async function performOCR(imageData, language = 'eng') {
  try {
    const worker = await Tesseract.createWorker(language, 1, {
      workerPath: chrome.runtime.getURL('lib/tesseract-worker.min.js'),
      corePath: chrome.runtime.getURL('lib/'),
      langPath: 'https://tessdata.projectnaptha.com/4.0.0_fast',
      workerBlobURL: false,
    });
    const { data } = await worker.recognize(imageData);
    await worker.terminate();
    return { text: data.text, confidence: data.confidence };
  } catch (error) {
    return { error: error.message };
  }
}

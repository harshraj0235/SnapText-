// SnapText Pro — AI Text Cleanup (Pollinations AI — Free API)
const AICleanup = {
  API_URL: 'https://text.pollinations.ai',

  async cleanupText(rawText, options = {}) {
    const { language = 'English', mode = 'cleanup' } = options;
    const prompts = {
      cleanup: `Fix OCR errors in this text. Fix misread characters (0/O, 1/l/I, rn/m), broken words, spacing, punctuation. Keep original meaning. Return ONLY corrected text:\n\n${rawText}`,
      format: `Format this OCR text into clean structured content with paragraphs, lists, headings. Fix errors. Return ONLY formatted text:\n\n${rawText}`,
      summarize: `Summarize this OCR text concisely. Keep key data. Return ONLY summary:\n\n${rawText}`,
      translate: `Translate to ${language}. Fix OCR errors. Return ONLY translated text:\n\n${rawText}`,
      extractData: `Extract structured data (names, dates, numbers, emails, phones, addresses) from this OCR text as JSON:\n\n${rawText}`,
      tableToCSV: `Convert this OCR table to CSV format. Return ONLY CSV data:\n\n${rawText}`
    };
    const prompt = prompts[mode] || prompts.cleanup;
    try {
      const response = await fetch(`${this.API_URL}/${encodeURIComponent(prompt)}`);
      if (!response.ok) throw new Error(`API returned ${response.status}`);
      const result = await response.text();
      return { success: true, text: result.trim(), mode };
    } catch (error) {
      try {
        const r = await fetch('https://gen.pollinations.ai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'openai',
            messages: [
              { role: 'system', content: 'You are an OCR correction assistant. Return only corrected text.' },
              { role: 'user', content: prompt }
            ],
            temperature: 0.3
          })
        });
        if (r.ok) {
          const d = await r.json();
          return { success: true, text: (d.choices?.[0]?.message?.content || rawText).trim(), mode, fallback: true };
        }
      } catch (e) { console.error('Fallback failed:', e); }
      return { success: false, text: rawText, error: error.message, mode };
    }
  },

  getModes() {
    return [
      { id: 'cleanup', name: '🔧 Fix OCR Errors', desc: 'Correct misread characters and spacing' },
      { id: 'format', name: '📐 Smart Format', desc: 'Add structure, headings, and lists' },
      { id: 'summarize', name: '📝 Summarize', desc: 'Get a concise summary' },
      { id: 'translate', name: '🌐 Translate', desc: 'Translate to another language' },
      { id: 'extractData', name: '📊 Extract Data', desc: 'Pull out names, dates, numbers as JSON' },
      { id: 'tableToCSV', name: '📋 Table → CSV', desc: 'Convert table text to CSV' }
    ];
  }
};
if (typeof window !== 'undefined') window.AICleanup = AICleanup;

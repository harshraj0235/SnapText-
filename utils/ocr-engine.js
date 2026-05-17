// SnapText Pro — OCR Engine Wrapper
// Manages Tesseract.js initialization, preprocessing, and OCR execution

const OCREngine = {
  worker: null,
  isReady: false,
  currentLanguage: 'eng',

  // Language display names
  LANGUAGES: {
    'eng': 'English',
    'hin': 'Hindi (हिंदी)',
    'spa': 'Spanish (Español)',
    'fra': 'French (Français)',
    'deu': 'German (Deutsch)',
    'por': 'Portuguese (Português)',
    'ita': 'Italian (Italiano)',
    'rus': 'Russian (Русский)',
    'jpn': 'Japanese (日本語)',
    'kor': 'Korean (한국어)',
    'chi_sim': 'Chinese Simplified (简体中文)',
    'chi_tra': 'Chinese Traditional (繁體中文)',
    'ara': 'Arabic (العربية)',
    'tha': 'Thai (ไทย)',
    'vie': 'Vietnamese (Tiếng Việt)',
    'tur': 'Turkish (Türkçe)',
    'pol': 'Polish (Polski)',
    'nld': 'Dutch (Nederlands)',
    'swe': 'Swedish (Svenska)',
    'dan': 'Danish (Dansk)',
    'nor': 'Norwegian (Norsk)',
    'fin': 'Finnish (Suomi)',
    'ukr': 'Ukrainian (Українська)',
    'ben': 'Bengali (বাংলা)',
    'tam': 'Tamil (தமிழ்)',
    'tel': 'Telugu (తెలుగు)',
    'mar': 'Marathi (मराठी)',
    'guj': 'Gujarati (ગુજરાતી)',
    'kan': 'Kannada (ಕನ್ನಡ)',
    'mal': 'Malayalam (മലയാളം)',
    'pan': 'Punjabi (ਪੰਜਾਬੀ)',
    'heb': 'Hebrew (עברית)',
    'ces': 'Czech (Čeština)',
    'ron': 'Romanian (Română)',
    'hun': 'Hungarian (Magyar)',
    'ell': 'Greek (Ελληνικά)',
    'bul': 'Bulgarian (Български)',
    'cat': 'Catalan (Català)',
    'hrv': 'Croatian (Hrvatski)',
    'slk': 'Slovak (Slovenčina)',
    'slv': 'Slovenian (Slovenščina)',
    'lit': 'Lithuanian (Lietuvių)',
    'lav': 'Latvian (Latviešu)',
    'est': 'Estonian (Eesti)',
    'ind': 'Indonesian (Bahasa Indonesia)',
    'msa': 'Malay (Bahasa Melayu)',
    'fil': 'Filipino (Tagalog)',
    'isl': 'Icelandic (Íslenska)',
    'afr': 'Afrikaans',
    'swa': 'Swahili (Kiswahili)',
    'urd': 'Urdu (اردو)',
    'nep': 'Nepali (नेपाली)'
  },

  // ═══════════════════════════════════════════
  // IMAGE PREPROCESSING
  // ═══════════════════════════════════════════
  preprocessImage(imageDataUrl) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        // Scale up small images for better OCR accuracy
        let scale = 1;
        if (img.width < 300 || img.height < 300) {
          scale = 2;
        }

        canvas.width = img.width * scale;
        canvas.height = img.height * scale;

        // Draw scaled image
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        // Get image data for processing
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;

        // Convert to grayscale and apply threshold for better OCR
        for (let i = 0; i < data.length; i += 4) {
          const gray = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
          
          // Apply adaptive thresholding
          const threshold = gray > 127 ? 255 : 0;
          
          // Use grayscale (not hard threshold) for better results with gradients
          const enhanced = gray < 127 ? Math.max(0, gray - 30) : Math.min(255, gray + 30);
          
          data[i] = enhanced;
          data[i + 1] = enhanced;
          data[i + 2] = enhanced;
        }

        ctx.putImageData(imageData, 0, 0);

        // Increase contrast
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = 'rgb(240, 240, 240)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = 'source-over';

        resolve(canvas.toDataURL('image/png'));
      };
      img.src = imageDataUrl;
    });
  },

  // ═══════════════════════════════════════════
  // CROP IMAGE
  // ═══════════════════════════════════════════
  cropImage(imageDataUrl, rect) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        const dpr = rect.devicePixelRatio || 1;
        
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        
        ctx.drawImage(
          img,
          rect.x * dpr, rect.y * dpr,
          rect.width * dpr, rect.height * dpr,
          0, 0,
          canvas.width, canvas.height
        );
        
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = imageDataUrl;
    });
  },

  // ═══════════════════════════════════════════
  // POST-PROCESS OCR TEXT
  // ═══════════════════════════════════════════
  cleanupText(text) {
    if (!text) return '';
    
    return text
      // Fix common OCR errors
      .replace(/\|/g, 'l')  // pipe → l (common mistake)
      .replace(/0(?=[a-zA-Z])/g, 'O')  // 0 before letter → O
      .replace(/(?<=[a-zA-Z])0/g, 'o')  // 0 after letter → o
      // Clean up whitespace
      .replace(/[ \t]+/g, ' ')  // Multiple spaces → single
      .replace(/\n{3,}/g, '\n\n')  // Multiple newlines → double
      .replace(/^\s+|\s+$/gm, '')  // Trim each line
      .trim();
  },

  // ═══════════════════════════════════════════
  // DETECT TABLES IN TEXT
  // ═══════════════════════════════════════════
  detectTable(text) {
    const lines = text.split('\n').filter(l => l.trim());
    
    // Check if lines have consistent separators (tabs, multiple spaces, pipes)
    let tabCount = 0;
    let pipeCount = 0;
    let multiSpaceCount = 0;
    
    lines.forEach(line => {
      if (line.includes('\t')) tabCount++;
      if (line.includes('|')) pipeCount++;
      if (/\s{2,}/.test(line)) multiSpaceCount++;
    });
    
    const threshold = lines.length * 0.5;
    
    if (tabCount > threshold || pipeCount > threshold || multiSpaceCount > threshold) {
      return {
        isTable: true,
        separator: tabCount > pipeCount ? '\t' : (pipeCount > multiSpaceCount ? '|' : '  '),
        rows: lines.length,
        data: this.parseTable(lines, tabCount > pipeCount ? '\t' : (pipeCount > multiSpaceCount ? '|' : /\s{2,}/))
      };
    }
    
    return { isTable: false };
  },

  parseTable(lines, separator) {
    return lines.map(line => {
      return line.split(separator).map(cell => cell.trim()).filter(c => c);
    });
  },

  // ═══════════════════════════════════════════
  // CALCULATE CONFIDENCE SCORE
  // ═══════════════════════════════════════════
  getConfidenceLevel(confidence) {
    if (confidence >= 90) return { level: 'high', label: 'Excellent', color: '#10B981' };
    if (confidence >= 70) return { level: 'medium', label: 'Good', color: '#F59E0B' };
    if (confidence >= 50) return { level: 'low', label: 'Fair', color: '#EF4444' };
    return { level: 'poor', label: 'Poor', color: '#DC2626' };
  }
};

// Make available globally
if (typeof window !== 'undefined') {
  window.OCREngine = OCREngine;
}

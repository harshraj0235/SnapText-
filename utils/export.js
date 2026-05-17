// SnapText Pro — Export Utilities
// Export OCR results in multiple formats

const ExportManager = {

  // ═══════════════════════════════════════════
  // PLAIN TEXT
  // ═══════════════════════════════════════════
  toText(text, metadata = {}) {
    let output = '';
    if (metadata.title) output += `Source: ${metadata.title}\n`;
    if (metadata.url) output += `URL: ${metadata.url}\n`;
    if (metadata.date) output += `Date: ${metadata.date}\n`;
    if (metadata.language) output += `Language: ${metadata.language}\n`;
    if (metadata.confidence) output += `Confidence: ${metadata.confidence}%\n`;
    if (output) output += '\n---\n\n';
    output += text;
    return output;
  },

  // ═══════════════════════════════════════════
  // JSON
  // ═══════════════════════════════════════════
  toJSON(text, metadata = {}) {
    const result = {
      extractedText: text,
      metadata: {
        source: metadata.title || 'Unknown',
        url: metadata.url || '',
        language: metadata.language || 'eng',
        confidence: metadata.confidence || 0,
        characterCount: text.length,
        wordCount: text.split(/\s+/).filter(w => w).length,
        extractedAt: new Date().toISOString(),
        tool: 'SnapText Pro'
      }
    };
    return JSON.stringify(result, null, 2);
  },

  // ═══════════════════════════════════════════
  // CSV (for tables)
  // ═══════════════════════════════════════════
  toCSV(tableData) {
    if (!tableData || !Array.isArray(tableData)) return '';
    
    return tableData.map(row => {
      return row.map(cell => {
        // Escape quotes and wrap in quotes if needed
        if (cell.includes(',') || cell.includes('"') || cell.includes('\n')) {
          return '"' + cell.replace(/"/g, '""') + '"';
        }
        return cell;
      }).join(',');
    }).join('\n');
  },

  // ═══════════════════════════════════════════
  // MARKDOWN
  // ═══════════════════════════════════════════
  toMarkdown(text, metadata = {}) {
    let output = '# OCR Extraction Result\n\n';
    
    if (metadata.title || metadata.url) {
      output += '## Source\n';
      if (metadata.title) output += `- **Title:** ${metadata.title}\n`;
      if (metadata.url) output += `- **URL:** ${metadata.url}\n`;
      if (metadata.language) output += `- **Language:** ${metadata.language}\n`;
      if (metadata.confidence) output += `- **Confidence:** ${metadata.confidence}%\n`;
      output += `- **Date:** ${new Date().toLocaleDateString()}\n\n`;
    }
    
    output += '## Extracted Text\n\n';
    output += text + '\n\n';
    output += '---\n*Extracted by SnapText Pro*\n';
    
    return output;
  },

  // ═══════════════════════════════════════════
  // MARKDOWN TABLE (for detected tables)
  // ═══════════════════════════════════════════
  toMarkdownTable(tableData) {
    if (!tableData || tableData.length === 0) return '';
    
    const maxCols = Math.max(...tableData.map(row => row.length));
    
    let output = '';
    
    tableData.forEach((row, index) => {
      // Pad row to max columns
      while (row.length < maxCols) row.push('');
      
      output += '| ' + row.join(' | ') + ' |\n';
      
      // Add separator after header
      if (index === 0) {
        output += '| ' + row.map(() => '---').join(' | ') + ' |\n';
      }
    });
    
    return output;
  },

  // ═══════════════════════════════════════════
  // HTML
  // ═══════════════════════════════════════════
  toHTML(text, metadata = {}) {
    const escapedText = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br>');
    
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>OCR Result - SnapText Pro</title>
  <style>
    body { font-family: 'Segoe UI', sans-serif; max-width: 800px; margin: 40px auto; padding: 20px; }
    .metadata { color: #666; margin-bottom: 20px; border-left: 3px solid #6C5CE7; padding-left: 16px; }
    .text { line-height: 1.8; font-size: 16px; }
    .footer { margin-top: 40px; color: #999; font-size: 12px; }
  </style>
</head>
<body>
  ${metadata.title ? `<div class="metadata">
    <p><strong>Source:</strong> ${metadata.title}</p>
    ${metadata.url ? `<p><strong>URL:</strong> ${metadata.url}</p>` : ''}
    <p><strong>Confidence:</strong> ${metadata.confidence || 'N/A'}%</p>
  </div>` : ''}
  <div class="text">${escapedText}</div>
  <div class="footer">Extracted by SnapText Pro on ${new Date().toLocaleDateString()}</div>
</body>
</html>`;
  },

  // ═══════════════════════════════════════════
  // DOWNLOAD FILE
  // ═══════════════════════════════════════════
  download(content, filename, mimeType = 'text/plain') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 100);
  },

  // ═══════════════════════════════════════════
  // COPY TO CLIPBOARD
  // ═══════════════════════════════════════════
  async copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      // Fallback
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
      return true;
    }
  }
};

// Make available globally
if (typeof window !== 'undefined') {
  window.ExportManager = ExportManager;
}

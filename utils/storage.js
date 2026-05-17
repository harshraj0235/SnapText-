// SnapText Pro — Storage Utilities
// Chrome storage CRUD operations for history, settings, and stats

const StorageManager = {

  // ═══════════════════════════════════════════
  // SETTINGS
  // ═══════════════════════════════════════════
  async getSettings() {
    const data = await chrome.storage.local.get('settings');
    return data.settings || {
      defaultLanguage: 'eng',
      theme: 'dark',
      autoClipboard: true,
      showConfidence: true,
      historyLimit: 50,
      aiCleanup: true
    };
  },

  async updateSettings(updates) {
    const settings = await this.getSettings();
    const merged = { ...settings, ...updates };
    await chrome.storage.local.set({ settings: merged });
    return merged;
  },

  // ═══════════════════════════════════════════
  // HISTORY
  // ═══════════════════════════════════════════
  async getHistory() {
    const data = await chrome.storage.local.get('history');
    return data.history || [];
  },

  async addToHistory(entry) {
    const settings = await this.getSettings();
    const history = await this.getHistory();
    
    const newEntry = {
      id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
      text: entry.text,
      language: entry.language,
      confidence: entry.confidence,
      source: entry.source || 'full-tab',
      tabTitle: entry.tabTitle || 'Unknown',
      tabUrl: entry.tabUrl || '',
      timestamp: Date.now(),
      characterCount: entry.text?.length || 0,
      wordCount: entry.text?.split(/\s+/).filter(w => w).length || 0,
      thumbnail: entry.thumbnail || null,
      isTable: entry.isTable || false
    };

    history.unshift(newEntry);

    // Trim to limit
    const limit = settings.historyLimit || 50;
    if (history.length > limit) {
      history.length = limit;
    }

    await chrome.storage.local.set({ history });
    return newEntry;
  },

  async deleteFromHistory(id) {
    const history = await this.getHistory();
    const filtered = history.filter(h => h.id !== id);
    await chrome.storage.local.set({ history: filtered });
    return filtered;
  },

  async clearHistory() {
    await chrome.storage.local.set({ history: [] });
  },

  async searchHistory(query) {
    const history = await this.getHistory();
    const lower = query.toLowerCase();
    return history.filter(h =>
      h.text?.toLowerCase().includes(lower) ||
      h.tabTitle?.toLowerCase().includes(lower)
    );
  },

  // ═══════════════════════════════════════════
  // STATS
  // ═══════════════════════════════════════════
  async getStats() {
    const data = await chrome.storage.local.get('stats');
    return data.stats || {
      totalScans: 0,
      totalCharacters: 0,
      totalWords: 0,
      installDate: Date.now()
    };
  },

  async updateStats(characters, words) {
    const stats = await this.getStats();
    stats.totalScans++;
    stats.totalCharacters += characters || 0;
    stats.totalWords += words || 0;
    await chrome.storage.local.set({ stats });
    return stats;
  },

  // ═══════════════════════════════════════════
  // USAGE TRACKING (for freemium limits)
  // ═══════════════════════════════════════════
  async getDailyUsage() {
    const data = await chrome.storage.local.get('dailyUsage');
    const usage = data.dailyUsage || { date: '', count: 0 };
    const today = new Date().toISOString().split('T')[0];

    // Reset if new day
    if (usage.date !== today) {
      return { date: today, count: 0 };
    }
    return usage;
  },

  async incrementDailyUsage() {
    const usage = await this.getDailyUsage();
    usage.count++;
    await chrome.storage.local.set({ dailyUsage: usage });
    return usage;
  },

  // ═══════════════════════════════════════════
  // DATA EXPORT/IMPORT
  // ═══════════════════════════════════════════
  async exportAllData() {
    const data = await chrome.storage.local.get(null);
    return {
      settings: data.settings,
      history: data.history,
      stats: data.stats,
      exportDate: new Date().toISOString(),
      version: chrome.runtime.getManifest().version
    };
  },

  async importData(data) {
    if (data.settings) await chrome.storage.local.set({ settings: data.settings });
    if (data.history) await chrome.storage.local.set({ history: data.history });
    if (data.stats) await chrome.storage.local.set({ stats: data.stats });
  }
};

// Make available globally
if (typeof window !== 'undefined') {
  window.StorageManager = StorageManager;
}

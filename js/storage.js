/* LCL QUICK SEARCH - CHROME LOCAL STORAGE */
const DB_KEY = "lcl_database";

window.LCLStorage = {
  async initialize() {
    const existing = await chrome.storage.local.get(DB_KEY);
    if (existing[DB_KEY]) return existing[DB_KEY];

    const response = await fetch(
      chrome.runtime.getURL("data/default-data.json"),
    );
    if (!response.ok) throw new Error("Unable to load default database.");

    const defaultData = await response.json();
    await chrome.storage.local.set({ [DB_KEY]: defaultData });
    return defaultData;
  },

  async getAll() {
    const result = await chrome.storage.local.get(DB_KEY);
    return result[DB_KEY] || (await this.initialize());
  },

  async saveAll(data) {
    await chrome.storage.local.set({ [DB_KEY]: data });
    return true;
  },

  async reset() {
    await chrome.storage.local.remove(DB_KEY);
    return await this.initialize();
  },
};

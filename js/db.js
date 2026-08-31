// db.js — IndexedDB wrapper for 値段表 app

const DB_NAME = 'NedanHyoDB';
const DB_VERSION = 1;

const DB = {
  _db: null,

  /** Open (or create) the database. Returns a Promise<IDBDatabase>. */
  open() {
    if (this._db) return Promise.resolve(this._db);
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains('stores')) {
          db.createObjectStore('stores', { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains('products')) {
          db.createObjectStore('products', { keyPath: 'id', autoIncrement: true });
        }
        if (!db.objectStoreNames.contains('prices')) {
          const ps = db.createObjectStore('prices', { keyPath: ['productId', 'storeId'] });
          ps.createIndex('byProduct', 'productId', { unique: false });
          ps.createIndex('byStore', 'storeId', { unique: false });
        }
      };

      req.onsuccess = (e) => {
        this._db = e.target.result;
        resolve(this._db);
      };

      req.onerror = (e) => reject(e.target.error);
    });
  },

  // ---- Generic helpers ----
  _tx(storeName, mode) {
    return this._db.transaction(storeName, mode).objectStore(storeName);
  },

  _req(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  },

  // ---- Stores ----
  async getAllStores() {
    await this.open();
    return this._req(this._tx('stores', 'readonly').getAll());
  },

  async addStore(name) {
    await this.open();
    const id = await this._req(this._tx('stores', 'readwrite').add({ name }));
    return { id, name };
  },

  async deleteStore(id) {
    await this.open();
    // Delete store
    await this._req(this._tx('stores', 'readwrite').delete(id));
    // Delete associated prices
    const prices = await this._req(this._tx('prices', 'readonly').index('byStore').getAll(id));
    if (prices.length > 0) {
      const tx = this._db.transaction('prices', 'readwrite');
      const store = tx.objectStore('prices');
      for (const p of prices) {
        store.delete([p.productId, p.storeId]);
      }
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    }
  },

  // ---- Products ----
  async getAllProducts() {
    await this.open();
    return this._req(this._tx('products', 'readonly').getAll());
  },

  async addProduct(name) {
    await this.open();
    const id = await this._req(this._tx('products', 'readwrite').add({ name }));
    return { id, name };
  },

  async deleteProduct(id) {
    await this.open();
    // Delete product
    await this._req(this._tx('products', 'readwrite').delete(id));
    // Delete associated prices
    const prices = await this._req(this._tx('prices', 'readonly').index('byProduct').getAll(id));
    if (prices.length > 0) {
      const tx = this._db.transaction('prices', 'readwrite');
      const store = tx.objectStore('prices');
      for (const p of prices) {
        store.delete([p.productId, p.storeId]);
      }
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    }
  },

  // ---- Prices ----
  async getAllPrices() {
    await this.open();
    return this._req(this._tx('prices', 'readonly').getAll());
  },

  async setPrice(productId, storeId, price) {
    await this.open();
    return this._req(this._tx('prices', 'readwrite').put({ productId, storeId, price }));
  },

  async deletePrice(productId, storeId) {
    await this.open();
    return this._req(this._tx('prices', 'readwrite').delete([productId, storeId]));
  },
};

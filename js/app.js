// app.js — Main application logic for 値段表

(async function () {
  'use strict';

  // ---- State ----
  let stores = [];
  let products = [];
  let prices = []; // { productId, storeId, price }
  let searchQuery = '';

  // ---- DOM refs ----
  const tableHeaderRow = document.getElementById('table-header-row');
  const tableBody = document.getElementById('table-body');
  const emptyMessage = document.getElementById('empty-message');
  const searchInput = document.getElementById('search-input');

  const modalProduct = document.getElementById('modal-product');
  const formProduct = document.getElementById('form-product');
  const inputProductName = document.getElementById('input-product-name');

  const modalStore = document.getElementById('modal-store');
  const formStore = document.getElementById('form-store');
  const inputStoreName = document.getElementById('input-store-name');

  const modalPrice = document.getElementById('modal-price');
  const formPrice = document.getElementById('form-price');
  const inputPrice = document.getElementById('input-price');
  const priceModalTitle = document.getElementById('price-modal-title');
  const btnPriceClear = document.getElementById('btn-price-clear');

  let editingProductId = null;
  let editingStoreId = null;

  // ---- Helpers ----
  function getPriceMap() {
    // key: `${productId}-${storeId}` => price
    const map = {};
    for (const p of prices) {
      map[`${p.productId}-${p.storeId}`] = p.price;
    }
    return map;
  }

  function getMinPrices(priceMap) {
    // For each product, find the minimum price across stores
    const mins = {};
    for (const product of products) {
      let min = Infinity;
      for (const store of stores) {
        const key = `${product.id}-${store.id}`;
        const val = priceMap[key];
        if (val !== undefined && val < min) {
          min = val;
        }
      }
      mins[product.id] = min === Infinity ? null : min;
    }
    return mins;
  }

  function filteredProducts() {
    if (!searchQuery) return products;
    const q = searchQuery.toLowerCase();
    return products.filter(p => p.name.toLowerCase().includes(q));
  }

  // ---- Render ----
  function render() {
    const priceMap = getPriceMap();
    const mins = getMinPrices(priceMap);
    const visibleProducts = filteredProducts();

    // Show/hide empty message
    const hasData = products.length > 0 || stores.length > 0;
    emptyMessage.hidden = hasData;
    document.querySelector('.table-container').style.display = hasData ? '' : 'none';

    // Render header
    tableHeaderRow.innerHTML = '';
    const thProduct = document.createElement('th');
    thProduct.className = 'sticky-col';
    thProduct.textContent = '商品';
    tableHeaderRow.appendChild(thProduct);

    for (const store of stores) {
      const th = document.createElement('th');
      th.className = 'store-header';
      const content = document.createElement('div');
      content.className = 'store-header-content';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = store.name;
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'btn-delete-small';
      deleteBtn.textContent = '✕';
      deleteBtn.title = `${store.name}を削除`;
      deleteBtn.addEventListener('click', () => handleDeleteStore(store));
      content.appendChild(nameSpan);
      content.appendChild(deleteBtn);
      th.appendChild(content);
      tableHeaderRow.appendChild(th);
    }

    // Render body
    tableBody.innerHTML = '';

    for (const product of visibleProducts) {
      const tr = document.createElement('tr');

      // Product name cell
      const tdName = document.createElement('td');
      tdName.className = 'sticky-col';
      const cellContent = document.createElement('div');
      cellContent.className = 'product-cell';
      const nameSpan = document.createElement('span');
      nameSpan.textContent = product.name;
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'btn-delete-small';
      deleteBtn.textContent = '✕';
      deleteBtn.title = `${product.name}を削除`;
      deleteBtn.addEventListener('click', () => handleDeleteProduct(product));
      cellContent.appendChild(nameSpan);
      cellContent.appendChild(deleteBtn);
      tdName.appendChild(cellContent);
      tr.appendChild(tdName);

      // Price cells
      for (const store of stores) {
        const td = document.createElement('td');
        td.className = 'price-cell';
        const key = `${product.id}-${store.id}`;
        const val = priceMap[key];

        if (val !== undefined) {
          td.textContent = `${val.toLocaleString()}円`;
          // Check if cheapest
          if (mins[product.id] !== null && val === mins[product.id]) {
            td.classList.add('cheapest');
          }
        } else {
          const dash = document.createElement('span');
          dash.className = 'no-price';
          dash.textContent = '—';
          td.appendChild(dash);
        }

        td.addEventListener('click', () => openPriceModal(product, store, val));
        tr.appendChild(td);
      }

      tableBody.appendChild(tr);
    }
  }

  // ---- Modal helpers ----
  function openModal(el) {
    el.hidden = false;
  }

  function closeModal(el) {
    el.hidden = true;
  }

  // Close modals via cancel buttons
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => {
      const modal = document.getElementById(btn.dataset.close);
      closeModal(modal);
    });
  });

  // Close modals on backdrop click
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal(overlay);
    });
  });

  // ---- Add Product ----
  document.getElementById('add-product-btn').addEventListener('click', () => {
    inputProductName.value = '';
    openModal(modalProduct);
    inputProductName.focus();
  });

  formProduct.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = inputProductName.value.trim();
    if (!name) return;
    const product = await DB.addProduct(name);
    products.push(product);
    closeModal(modalProduct);
    render();
  });

  // ---- Add Store ----
  document.getElementById('add-store-btn').addEventListener('click', () => {
    inputStoreName.value = '';
    openModal(modalStore);
    inputStoreName.focus();
  });

  formStore.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = inputStoreName.value.trim();
    if (!name) return;
    const store = await DB.addStore(name);
    stores.push(store);
    closeModal(modalStore);
    render();
  });

  // ---- Price Modal ----
  function openPriceModal(product, store, currentPrice) {
    editingProductId = product.id;
    editingStoreId = store.id;
    priceModalTitle.textContent = `${product.name} × ${store.name}`;
    inputPrice.value = currentPrice !== undefined ? currentPrice : '';
    openModal(modalPrice);
    inputPrice.focus();
    inputPrice.select();
  }

  formPrice.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = inputPrice.value.trim();
    if (val === '') return;
    const price = Number(val);
    if (isNaN(price) || price < 0) return;
    await DB.setPrice(editingProductId, editingStoreId, price);
    // Update local state
    const existing = prices.find(p => p.productId === editingProductId && p.storeId === editingStoreId);
    if (existing) {
      existing.price = price;
    } else {
      prices.push({ productId: editingProductId, storeId: editingStoreId, price });
    }
    closeModal(modalPrice);
    render();
  });

  btnPriceClear.addEventListener('click', async () => {
    await DB.deletePrice(editingProductId, editingStoreId);
    prices = prices.filter(p => !(p.productId === editingProductId && p.storeId === editingStoreId));
    closeModal(modalPrice);
    render();
  });

  // ---- Delete Product ----
  async function handleDeleteProduct(product) {
    if (!confirm(`「${product.name}」を削除しますか？\nこの商品の価格データも削除されます。`)) return;
    await DB.deleteProduct(product.id);
    products = products.filter(p => p.id !== product.id);
    prices = prices.filter(p => p.productId !== product.id);
    render();
  }

  // ---- Delete Store ----
  async function handleDeleteStore(store) {
    if (!confirm(`「${store.name}」を削除しますか？\nこのお店の価格データも削除されます。`)) return;
    await DB.deleteStore(store.id);
    stores = stores.filter(s => s.id !== store.id);
    prices = prices.filter(p => p.storeId !== store.id);
    render();
  }

  // ---- Search ----
  searchInput.addEventListener('input', () => {
    searchQuery = searchInput.value.trim();
    render();
  });

  // ---- Init ----
  try {
    stores = await DB.getAllStores();
    products = await DB.getAllProducts();
    prices = await DB.getAllPrices();
  } catch (err) {
    console.error('Failed to load data from IndexedDB:', err);
  }
  render();
})();

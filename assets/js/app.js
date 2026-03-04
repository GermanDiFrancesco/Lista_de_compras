const STORAGE_KEY = 'compras_to_do.data.v1';
const TXT_SNAPSHOT_KEY = 'compras_to_do.last_txt_snapshot.v1';

const drawerOpenBtn = document.getElementById('drawer-open-btn');
const drawerCloseBtn = document.getElementById('drawer-close-btn');
const sideDrawer = document.getElementById('side-drawer');
const drawerOverlay = document.getElementById('drawer-overlay');

function openDrawer() {
  sideDrawer.hidden = false;
  drawerOverlay.hidden = false;
  document.body.classList.add('drawer-open');
}

function closeDrawer() {
  sideDrawer.hidden = true;
  drawerOverlay.hidden = true;
  document.body.classList.remove('drawer-open');
}

drawerOpenBtn.addEventListener('click', openDrawer);
drawerCloseBtn.addEventListener('click', closeDrawer);
drawerOverlay.addEventListener('click', closeDrawer);


const form = document.getElementById('item-form');
const itemNameInput = document.getElementById('item-name');
const itemCategorySelect = document.getElementById('item-category-select');
const itemUnitsInput = document.getElementById('item-units');
const categoryForm = document.getElementById('category-form');
const newCategoryInput = document.getElementById('new-category-name');
const inventoryList = document.getElementById('inventory-list');
const exportBtn = document.getElementById('export-btn');
const importFileInput = document.getElementById('import-file');
const startInventoryBtn = document.getElementById('start-inventory-btn');
const modal = document.getElementById('inventory-modal');
const inventoryStep = document.getElementById('inventory-step');
const inventoryProgress = document.getElementById('inventory-progress');
const inventoryStepActions = document.getElementById('inventory-step-actions');
const inventoryYesBtn = document.getElementById('inventory-yes-btn');
const inventoryNoBtn = document.getElementById('inventory-no-btn');
const stepUnitsInput = document.getElementById('step-units-input');
const closeModalBtn = document.getElementById('close-modal-btn');

const state = {
  categories: [],
  items: []
};

function safeText(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function normalizeCategoryName(name) {
  return String(name || '').trim();
}

function categoryExists(categoryName) {
  return state.categories.some(
    (category) => category.toLowerCase() === categoryName.toLowerCase()
  );
}

function normalizeImportedData(rawData) {
  const nextCategories = Array.isArray(rawData?.categories)
    ? rawData.categories.map(normalizeCategoryName).filter(Boolean)
    : [];

  const dedupedCategories = [];
  nextCategories.forEach((categoryName) => {
    const alreadyExists = dedupedCategories.some(
      (category) => category.toLowerCase() === categoryName.toLowerCase()
    );

    if (!alreadyExists) {
      dedupedCategories.push(categoryName);
    }
  });

  const nextItems = Array.isArray(rawData?.items)
    ? rawData.items
        .map((item) => {
          const name = String(item?.name || '').trim();
          const category = normalizeCategoryName(item?.category);
          const units = Number.parseInt(item?.units, 10);

          if (!name) {
            return null;
          }

          return {
            id: String(item?.id || crypto.randomUUID()),
            name,
            category,
            units: Number.isFinite(units) && units >= 0 ? units : 1
          };
        })
        .filter(Boolean)
    : [];

  nextItems.forEach((item) => {
    if (item.category) {
      const existsInList = dedupedCategories.some(
        (category) => category.toLowerCase() === item.category.toLowerCase()
      );

      if (!existsInList) {
        dedupedCategories.push(item.category);
      }
    }
  });

  return {
    categories: dedupedCategories,
    items: nextItems
  };
}

function buildExportPayload() {
  return {
    app: 'compras_to_do',
    version: 1,
    exportedAt: new Date().toISOString(),
    categories: state.categories,
    items: state.items.map((item) => ({
      name: item.name,
      category: item.category,
      units: item.units
    }))
  };
}

function updateTxtSnapshot() {
  const content = JSON.stringify(buildExportPayload(), null, 2);
  localStorage.setItem(TXT_SNAPSHOT_KEY, content);
}

function mergeNormalizedData(normalized) {
  const mergedCategories = [...state.categories];
  normalized.categories.forEach((categoryName) => {
    const exists = mergedCategories.some(
      (category) => category.toLowerCase() === categoryName.toLowerCase()
    );

    if (!exists) {
      mergedCategories.push(categoryName);
    }
  });

  const mergedItems = [...state.items];
  normalized.items.forEach((incomingItem) => {
    const existingIndex = mergedItems.findIndex((item) => {
      const sameName = item.name.toLowerCase() === incomingItem.name.toLowerCase();
      const sameCategory = item.category.toLowerCase() === incomingItem.category.toLowerCase();
      return sameName && sameCategory;
    });

    if (existingIndex === -1) {
      mergedItems.push({
        id: incomingItem.id || crypto.randomUUID(),
        name: incomingItem.name,
        category: incomingItem.category,
        units: incomingItem.units
      });
      return;
    }

    mergedItems[existingIndex] = {
      ...mergedItems[existingIndex],
      units: incomingItem.units
    };
  });

  state.categories = mergedCategories;
  state.items = mergedItems;
}

function saveToLocalStorage() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      categories: state.categories,
      items: state.items
    })
  );
  updateTxtSnapshot();
}

function loadFromLocalStorage() {
  const stored = localStorage.getItem(STORAGE_KEY);

  if (!stored) {
    return;
  }

  try {
    const parsed = JSON.parse(stored);
    const normalized = normalizeImportedData(parsed);
    state.categories = normalized.categories;
    state.items = normalized.items;
  } catch (error) {
    console.error('No se pudieron cargar datos guardados.', error);
  }
}

function renderCategoryOptions() {
  const baseOption = '<option value="">Sin categoría</option>';
  const categoryOptions = state.categories
    .map((category) => `<option value="${safeText(category)}">${safeText(category)}</option>`)
    .join('');

  itemCategorySelect.innerHTML = baseOption + categoryOptions;
}

const COLLAPSED_KEY = 'compras_to_do.collapsed.v1';

function getCollapsedSet() {
  try {
    return new Set(JSON.parse(localStorage.getItem(COLLAPSED_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function saveCollapsedSet(set) {
  localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...set]));
}

function renderItems() {
  if (state.items.length === 0) {
    inventoryList.innerHTML = '<p class="empty-state">Aún no hay items cargados.</p>';
    return;
  }

  const collapsed = getCollapsedSet();

  // Build ordered groups: follow category order from state, uncategorized last
  const groupMap = new Map();
  state.categories.forEach((cat) => groupMap.set(cat, []));
  if (!groupMap.has('')) groupMap.set('', []);

  state.items.forEach((item) => {
    const key = item.category || '';
    if (!groupMap.has(key)) groupMap.set(key, []);
    groupMap.get(key).push(item);
  });

  for (const [key, items] of groupMap) {
    if (items.length === 0) groupMap.delete(key);
  }

  let colorIndex = 0;
  const parts = [];

  for (const [category, items] of groupMap) {
    const key = category || '';
    const titleHtml = safeText(category || 'Sin categoría');
    const isOpen = !collapsed.has(key);
    const itemsHtml = items
      .map((item) => {
        const unitLabel = item.units === 1 ? 'unidad' : 'unidades';
        const stockText = item.units > 0 ? `${item.units} ${unitLabel}` : 'Sin stock';
        return `<li class="category-item${item.units === 0 ? ' no-stock' : ''}">
          <span class="item-name">${safeText(item.name)}</span>
          <span class="item-stock">${stockText}</span>
        </li>`;
      })
      .join('');

    parts.push(`
      <details class="category-group" data-color-index="${colorIndex}" data-category-key="${safeText(key)}"${isOpen ? ' open' : ''}>
        <summary class="category-group-title">
          <span>${titleHtml}</span>
          <span class="category-count">${items.length}</span>
        </summary>
        <ul class="category-item-list">${itemsHtml}</ul>
      </details>`);

    colorIndex = (colorIndex + 1) % 7;
  }

  inventoryList.innerHTML = parts.join('');

  inventoryList.querySelectorAll('details.category-group').forEach((el) => {
    el.addEventListener('toggle', () => {
      const key = el.dataset.categoryKey;
      const set = getCollapsedSet();
      if (el.open) {
        set.delete(key);
      } else {
        set.add(key);
      }
      saveCollapsedSet(set);
    });
  });
}

let checkCursor = 0;

function renderStep() {
  if (state.items.length === 0) {
    inventoryStep.innerHTML = '<p class="empty-state">Cuando agregues items, aparecerán aquí.</p>';
    inventoryStepActions.hidden = true;
    inventoryProgress.textContent = '';
    return;
  }

  if (checkCursor >= state.items.length) {
    inventoryStep.innerHTML = `
      <div class="step-done">
        <p class="step-done-icon" aria-hidden="true">✓</p>
        <p><strong>¡Toma completada!</strong></p>
        <p>Se registraron ${state.items.length} item${state.items.length !== 1 ? 's' : ''}.</p>
      </div>`;
    inventoryStepActions.hidden = true;
    inventoryProgress.textContent = '';
    saveToLocalStorage();
    renderItems();
    return;
  }

  const item = state.items[checkCursor];
  const total = state.items.length;
  const current = checkCursor + 1;

  inventoryProgress.textContent = `${current} de ${total}`;
  inventoryStepActions.hidden = false;
  stepUnitsInput.value = item.units > 0 ? item.units : 1;

  inventoryStep.innerHTML = `
    <div class="step-item">
      ${item.category ? `<small class="step-category">${safeText(item.category)}</small>` : ''}
      <p class="step-name">${safeText(item.name)}</p>
    </div>`;

  stepUnitsInput.focus();
}

function commitStep(units) {
  const item = state.items[checkCursor];

  if (!item) {
    return;
  }

  state.items[checkCursor] = { ...item, units };
  checkCursor++;
  renderStep();
}

function addCategory(categoryName) {
  const normalizedName = normalizeCategoryName(categoryName);

  if (!normalizedName || categoryExists(normalizedName)) {
    return false;
  }

  state.categories.push(normalizedName);
  renderCategoryOptions();
  saveToLocalStorage();
  return true;
}

function exportDataAsTxt() {
  const content = JSON.stringify(buildExportPayload(), null, 2);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = `inventario_${new Date().toISOString().slice(0, 10)}.txt`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function replaceWithNormalizedData(normalized) {
  state.categories = normalized.categories;
  state.items = normalized.items;
}

function getSelectedImportMode() {
  const selected = document.querySelector('input[name="import-mode"]:checked');
  return selected ? selected.value : 'merge';
}

function importDataFromTxt(file) {
  const mode = getSelectedImportMode();

  if (
    mode === 'replace' &&
    (state.items.length > 0 || state.categories.length > 0) &&
    !confirm(
      '¿Reemplazar todos los datos actuales con los del archivo?\nEsta acción no se puede deshacer.'
    )
  ) {
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || '{}'));
      const normalized = normalizeImportedData(parsed);

      if (mode === 'replace') {
        replaceWithNormalizedData(normalized);
      } else {
        mergeNormalizedData(normalized);
      }

      renderCategoryOptions();
      renderItems();
      saveToLocalStorage();
      form.reset();
      itemUnitsInput.value = '1';
      closeDrawer();
    } catch (error) {
      alert('El archivo .txt no tiene un formato válido.');
      console.error('Importación fallida.', error);
    }
  };

  reader.readAsText(file, 'utf-8');
}

form.addEventListener('submit', (event) => {
  event.preventDefault();

  const name = itemNameInput.value.trim();
  const category = itemCategorySelect.value;
  const units = Number.parseInt(itemUnitsInput.value, 10);

  if (!name || !Number.isFinite(units) || units <= 0) {
    return;
  }

  state.items.push({
    id: crypto.randomUUID(),
    name,
    category,
    units
  });

  renderItems();
  saveToLocalStorage();
  form.reset();
  itemUnitsInput.value = '1';
  closeDrawer();
});

categoryForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const categoryName = newCategoryInput.value;
  const added = addCategory(categoryName);

  if (!added) {
    return;
  }

  itemCategorySelect.value = normalizeCategoryName(categoryName);
  categoryForm.reset();
  newCategoryInput.focus();
});

exportBtn.addEventListener('click', exportDataAsTxt);

importFileInput.addEventListener('change', (event) => {
  const [file] = event.target.files || [];

  if (!file) {
    return;
  }

  importDataFromTxt(file);
  importFileInput.value = '';
});

function openModal() {
  checkCursor = 0;
  renderStep();

  if (typeof modal.showModal === 'function') {
    modal.showModal();
  }
}

function closeModal() {
  if (modal.open) {
    modal.close();
  }
}

inventoryYesBtn.addEventListener('click', () => {
  const units = Number.parseInt(stepUnitsInput.value, 10);
  commitStep(Number.isFinite(units) && units > 0 ? units : 1);
});

inventoryNoBtn.addEventListener('click', () => {
  commitStep(0);
});

stepUnitsInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    inventoryYesBtn.click();
  }
});

startInventoryBtn.addEventListener('click', openModal);
closeModalBtn.addEventListener('click', closeModal);

loadFromLocalStorage();
renderCategoryOptions();
renderItems();
updateTxtSnapshot();

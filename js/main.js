import { Store } from "./state/store.js";
import { GridView } from "./ui/grid.view.js";
import { HistoryView } from "./ui/history.view.js";
import { ModalView } from "./ui/modal.view.js";
import { LocalStorageService } from "./services/storage.service.js";

const storageService = new LocalStorageService();
const store = new Store(storageService);

const summaryEl = document.getElementById("summary-bar");
const gridEl = document.getElementById("horta-grid");
const dimensionLabelEl = document.getElementById("bed-dimension-label");

const tabGrid = document.getElementById("tab-grid");
const tabHistory = document.getElementById("tab-history");
const viewGrid = document.getElementById("view-grid");
const viewHistory = document.getElementById("view-history");

const selectBed = document.getElementById("select-bed");
const btnToggleBedConfig = document.getElementById("btn-toggle-bed-config");
const bedConfigPanel = document.getElementById("bed-config-panel");
const inputBedName = document.getElementById("input-bed-name");
const selectRows = document.getElementById("select-rows");
const selectCols = document.getElementById("select-cols");
const btnSaveBedConfig = document.getElementById("btn-save-bed-config");
const btnNewBed = document.getElementById("btn-new-bed");
const btnDeleteBed = document.getElementById("btn-delete-bed");

const btnNewSeedling = document.getElementById("btn-new-seedling");
const filterSearch =
  document.getElementById("filter-search") ||
  document.getElementById("history-search") ||
  document.getElementById("search-history");
const filterStatus =
  document.getElementById("filter-status") ||
  document.getElementById("history-status") ||
  document.getElementById("status-filter");

const historySearchInput =
  document.getElementById("history-search") ||
  document.getElementById("filter-search");
const historyStatusSelect =
  document.getElementById("history-status") ||
  document.getElementById("filter-status");
const historyListEl = document.getElementById("history-list");

function renderIcons() {
  try {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
      window.lucide.createIcons();
    }
  } catch (err) {
    console.warn("Falha ao renderizar ícones Lucide:", err);
  }
}

window.addEventListener("load", () => {
  renderIcons();
});

function setActiveTab(tabName) {
  const isGrid = tabName !== "history";

  if (tabGrid) {
    tabGrid.classList.toggle("is-active", isGrid);
    tabGrid.setAttribute("aria-selected", String(isGrid));
  }

  if (tabHistory) {
    tabHistory.classList.toggle("is-active", !isGrid);
    tabHistory.setAttribute("aria-selected", String(!isGrid));
  }

  if (viewGrid) {
    viewGrid.hidden = !isGrid;
  }

  if (viewHistory) {
    viewHistory.hidden = isGrid;
  }

  renderIcons();
}

let modalView = null;
try {
  modalView = new ModalView({
    dialogEl: document.getElementById("cultivo-modal"),
    formEl: document.getElementById("cultivo-form"),
    getBedContext: () => {
      const activeBed = typeof store.getActiveBed === "function" ? store.getActiveBed() : null;
      return {
        activeBed,
        activeRecords:
          activeBed && typeof store.getActiveRecordsForBed === "function"
            ? store.getActiveRecordsForBed(activeBed.id)
            : []
      };
    },
    onSave: async (data) => {
      if (typeof store.saveRecord === "function") {
        await store.saveRecord(data);
      }
    },
    onArchive: async (id) => {
      if (typeof store.archiveRecord === "function") {
        await store.archiveRecord(id);
      }
    }
  });
} catch (err) {
  console.error("Erro ao iniciar ModalView:", err);
}

let gridView = null;
try {
  gridView = new GridView({
    gridEl,
    summaryEl,
    dimensionLabelEl,
    onSelectQuadrant: (coord, record) => {
      modalView?.open(coord, record || null, {
        status: "canteiro",
        method: "direto"
      });
    }
  });
} catch (err) {
  console.error("Erro ao iniciar GridView:", err);
}

let historyView = null;
try {
  historyView = new HistoryView({
    listEl: historyListEl,
    searchInput: historySearchInput,
    statusSelect: historyStatusSelect,
    onEditRecord: (record) => {
      setActiveTab("grid");
      modalView?.open(record.quadrant || "SEM", record);
    }
  });
} catch (err) {
  console.error("Erro ao iniciar HistoryView:", err);
}

function renderAll(state) {
  try {
    const currentState = state || store.state || {};
    const beds = Array.isArray(currentState.beds) ? currentState.beds : [];
    const activeBed =
      (typeof store.getActiveBed === "function" ? store.getActiveBed() : null) ||
      beds[0] ||
      null;

    if (!activeBed) return;

    if (selectBed) {
      selectBed.innerHTML = beds
        .map(
          (b) =>
            `<option value="${b.id}" ${b.id === activeBed.id ? "selected" : ""}>${b.name}</option>`
        )
        .join("");
    }

    if (inputBedName) inputBedName.value = activeBed.name || "";
    if (selectRows) selectRows.value = String(activeBed.rows || 3);
    if (selectCols) selectCols.value = String(activeBed.cols || 3);

    const activeRecords =
      typeof store.getActiveRecordsForBed === "function"
        ? store.getActiveRecordsForBed(activeBed.id)
        : (currentState.records || []).filter((r) => r.bedId === activeBed.id && !r.archived);

    const allBedRecords = (currentState.records || []).filter((r) => r.bedId === activeBed.id);

    gridView?.render?.(activeBed, activeRecords, allBedRecords);
    historyView?.render?.(allBedRecords);
    renderIcons();
  } catch (err) {
    console.error("Erro em renderAll:", err);
  }
}

tabGrid?.addEventListener("click", () => setActiveTab("grid"));
tabHistory?.addEventListener("click", () => setActiveTab("history"));

btnNewSeedling?.addEventListener("click", () => {
  modalView?.open("SEM", null, {
    status: "sementeira",
    method: "sementeira"
  });
});

selectBed?.addEventListener("change", async (e) => {
  if (typeof store.setActiveBed === "function") {
    await store.setActiveBed(e.target.value);
  } else {
    store.state.activeBedId = e.target.value;
    await store.persist?.();
  }
});

btnToggleBedConfig?.addEventListener("click", () => {
  if (!bedConfigPanel) return;
  const nextHidden = !bedConfigPanel.hidden;
  bedConfigPanel.hidden = nextHidden;
  btnToggleBedConfig.setAttribute("aria-expanded", String(!nextHidden));
  renderIcons();
});

btnSaveBedConfig?.addEventListener("click", async () => {
  const newName = inputBedName ? inputBedName.value : "";
  const newRows = selectRows ? selectRows.value : 3;
  const newCols = selectCols ? selectCols.value : 3;

  await store.renameActiveBed?.(newName);
  await store.resizeActiveBed?.(newRows, newCols);

  if (bedConfigPanel) {
    bedConfigPanel.hidden = true;
  }
  btnToggleBedConfig?.setAttribute("aria-expanded", "false");
});

btnNewBed?.addEventListener("click", async () => {
  const name = prompt("Nome do novo canteiro (ex: Canteiro 2 - Temperos):");
  if (name && name.trim()) {
    await store.addBed?.(name.trim());
    if (bedConfigPanel) {
      bedConfigPanel.hidden = true;
    }
    btnToggleBedConfig?.setAttribute("aria-expanded", "false");
  }
});

btnDeleteBed?.addEventListener("click", async () => {
  const activeBed = typeof store.getActiveBed === "function" ? store.getActiveBed() : null;
  if (!activeBed) return;

  const confirmed = confirm(
    `Excluir o canteiro "${activeBed.name}" e todos os registros vinculados a ele? Essa ação não pode ser desfeita.`
  );
  if (!confirmed) return;

  await store.deleteActiveBed?.(activeBed.id);

  if (bedConfigPanel) {
    bedConfigPanel.hidden = true;
  }
  btnToggleBedConfig?.setAttribute("aria-expanded", "false");
});

async function init() {
  if (typeof store.subscribe === "function") {
    store.subscribe((nextState) => renderAll(nextState));
  }

  if (typeof store.init === "function") {
    await store.init();
  }

  setActiveTab("grid");
  renderAll(store.state);
}

init();
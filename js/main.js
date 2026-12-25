import { Store } from "./state/store.js";
import { LocalStorageService } from "./services/storage.service.js";
import { AuthService } from "./services/auth.service.js";
import { FirestoreStorageService } from "./services/firestore.service.js";
import { firebaseApp, isFirebaseConfigured } from "./config/firebase.config.js";
import { getBatchRecords } from "./services/horta.service.js";
import { GridView } from "./ui/grid.view.js";
import { HistoryView } from "./ui/history.view.js";
import { ModalView } from "./ui/modal.view.js";
import { BackupService } from "./services/backup.service.js";

const backupService = new BackupService();
const localStorageService = new LocalStorageService();
const authService = isFirebaseConfigured && firebaseApp ? new AuthService(firebaseApp) : null;
const activeStorage =
  isFirebaseConfigured && firebaseApp && authService
    ? new FirestoreStorageService(firebaseApp, authService, localStorageService)
    : localStorageService;

const store = new Store(activeStorage);

const summaryEl = document.getElementById("summary-bar") || document.getElementById("summary-cards");
const gridEl = document.getElementById("horta-grid");
const dimensionLabelEl = document.getElementById("bed-dimension-label");

const tabGrid = document.getElementById("tab-grid");
const tabHistory = document.getElementById("tab-history");
const viewGridWrapper = document.getElementById("view-grid-wrapper");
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
const historySearchInput =
  document.getElementById("history-search") ||
  document.getElementById("filter-search") ||
  document.getElementById("search-history");
const historyStatusSelect =
  document.getElementById("history-status") ||
  document.getElementById("filter-status") ||
  document.getElementById("status-filter");
const historyListEl = document.getElementById("history-list");

const syncDotEl = document.getElementById("sync-dot");
const syncStatusTextEl = document.getElementById("sync-status-text");

const btnAuth = document.getElementById("btn-auth");
const btnAuthLabel = document.getElementById("btn-auth-label");
const authModal = document.getElementById("auth-modal");
const authForm = document.getElementById("auth-form");
const authEmailInput = document.getElementById("auth-email");
const authPasswordInput = document.getElementById("auth-password");
const authErrorEl = document.getElementById("auth-error");
const btnCloseAuth = document.getElementById("btn-close-auth");
const btnCancelAuth = document.getElementById("btn-cancel-auth");
const btnSubmitAuth = document.getElementById("btn-submit-auth");

const seedlingListEl = document.querySelector("#seedling-list");

const chooserDialog = document.getElementById("quadrant-chooser-modal");
const chooserTitleEl = document.getElementById("chooser-modal-title");
const chooserItemsListEl = document.getElementById("chooser-items-list");
const btnCloseChooser = document.getElementById("btn-close-chooser");
const btnChooserAddNew = document.getElementById("btn-chooser-add-new");
const chooserAddLabelEl = document.getElementById("chooser-add-label");

let activeModalRecord = null;

function isSeedlingEntry(record) {
  return Boolean(
    record &&
    (record.status === "sementeira" ||
      ((!record.quadrant || record.quadrant === "SEM") && record.status !== "canteiro"))
  );
}

function openRecordModal(coord, record = null, preset = {}) {
  activeModalRecord = record || null;
  modalView?.open(coord, record, preset);
}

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

function updateAuthButton(user) {
  try {
    if (!btnAuth) return;
    if (!isFirebaseConfigured || !authService) {
      btnAuth.hidden = true;
      return;
    }
    btnAuth.hidden = false;
    if (btnAuthLabel) {
      btnAuthLabel.textContent = user ? "Sair" : "Entrar";
    }
    const iconEl = btnAuth.querySelector("[data-lucide]");
    if (iconEl) {
      iconEl.setAttribute("data-lucide", user ? "log-out" : "log-in");
    }
    renderIcons();
  } catch (err) {
    console.warn("Falha ao atualizar botão de autenticação:", err);
  }
}

function bindAuthEvents() {
  try {
    btnAuth?.addEventListener("click", async () => {
      if (!authService) {
        console.warn("authService indisponível no momento.");
        return;
      }

      if (authService.currentUser) {
        const confirmed = confirm(`Encerrar sessão de ${authService.currentUser.email}?`);
        if (confirmed) {
          await authService.logout();
        }
        return;
      }

      authForm?.reset();
      if (authErrorEl) {
        authErrorEl.hidden = true;
        authErrorEl.textContent = "";
      }

      if (authModal && typeof authModal.showModal === "function") {
        authModal.showModal();
      } else if (authModal) {
        authModal.setAttribute("open", "");
      }
      authEmailInput?.focus();
    });

    btnCloseAuth?.addEventListener("click", () => {
      if (authModal && typeof authModal.close === "function") {
        authModal.close();
      } else {
        authModal?.removeAttribute("open");
      }
    });

    btnCancelAuth?.addEventListener("click", () => {
      if (authModal && typeof authModal.close === "function") {
        authModal.close();
      } else {
        authModal?.removeAttribute("open");
      }
    });

    authForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!authService) return;

      if (authErrorEl) {
        authErrorEl.hidden = true;
        authErrorEl.textContent = "";
      }
      if (btnSubmitAuth) {
        btnSubmitAuth.disabled = true;
        btnSubmitAuth.textContent = "Entrando...";
      }

      try {
        await authService.login(authEmailInput?.value, authPasswordInput?.value);
        if (authModal && typeof authModal.close === "function") {
          authModal.close();
        } else {
          authModal?.removeAttribute("open");
        }
      } catch (err) {
        console.warn("Falha no login:", err);
        if (authErrorEl) {
          authErrorEl.textContent = "E-mail ou senha inválidos, ou acesso não autorizado.";
          authErrorEl.hidden = false;
        }
      } finally {
        if (btnSubmitAuth) {
          btnSubmitAuth.disabled = false;
          btnSubmitAuth.textContent = "Entrar";
        }
      }
    });
  } catch (err) {
    console.error("Erro ao vincular eventos de autenticação:", err);
  }
}

function setSyncStatus(mode, text) {
  if (syncDotEl) {
    syncDotEl.classList.toggle("status-dot--online", mode === "online");
  }
  if (syncStatusTextEl && text) {
    syncStatusTextEl.textContent = text;
  }
}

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

  if (viewGridWrapper) {
    viewGridWrapper.hidden = !isGrid;
  } else if (viewGrid) {
    viewGrid.hidden = !isGrid;
  }

  if (viewHistory) {
    viewHistory.hidden = isGrid;
  }

  renderIcons();
}

function closeChooserModal() {
  if (!chooserDialog) return;
  if (typeof chooserDialog.close === "function") {
    chooserDialog.close();
  } else {
    chooserDialog.removeAttribute("open");
  }
}

function openQuadrantChooser(coord, items) {
  if (!chooserDialog || !chooserItemsListEl) return;

  const listItems = Array.isArray(items) ? items : [];
  if (chooserTitleEl) {
    chooserTitleEl.textContent = `Quadrante ${coord} — ${listItems.length} ${listItems.length === 1 ? "registro" : "registros"
      }`;
  }
  if (chooserAddLabelEl) {
    chooserAddLabelEl.textContent = `Adicionar outro cultivo em ${coord}`;
  }

  chooserItemsListEl.innerHTML = "";

  listItems.forEach((rec) => {
    const row = document.createElement("div");
    row.className = "chooser-item";

    const info = document.createElement("div");
    const title = document.createElement("div");
    title.className = "chooser-item__title";
    title.textContent = rec.crop || "Sem nome";

    const meta = document.createElement("div");
    meta.className = "chooser-item__meta";
    meta.textContent = `${rec.status || "canteiro"} • Plantio: ${rec.plantDate || "-"}`;

    info.appendChild(title);
    info.appendChild(meta);

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn btn--secondary btn--sm";
    editBtn.textContent = "Editar";
    editBtn.addEventListener("click", () => {
      closeChooserModal();
      openRecordModal(coord, rec);
    });

    row.appendChild(info);
    row.appendChild(editBtn);
    chooserItemsListEl.appendChild(row);
  });

  if (btnChooserAddNew) {
    btnChooserAddNew.onclick = () => {
      closeChooserModal();
      openRecordModal(coord, null, {
        quadrant: coord,
        status: "canteiro",
        method: "direto"
      });
    };
  }

  if (typeof chooserDialog.showModal === "function") {
    chooserDialog.showModal();
  } else {
    chooserDialog.setAttribute("open", "");
  }
  renderIcons();
}

btnCloseChooser?.addEventListener("click", closeChooserModal);
chooserDialog?.addEventListener("click", (e) => {
  if (e.target === chooserDialog) {
    closeChooserModal();
  }
});

let modalView = null;
try {
  modalView = new ModalView({
    dialogEl: document.getElementById("cultivo-modal"),
    formEl: document.getElementById("cultivo-form"),
    getBedContext: () => {
      const activeBed = typeof store.getActiveBed === "function" ? store.getActiveBed() : null;
      const allRecords = Array.isArray(store.state?.records) ? store.state.records : [];
      const batchRecords = activeModalRecord
        ? getBatchRecords(allRecords, activeModalRecord)
        : [];
      return {
        activeBed,
        activeRecords:
          activeBed && typeof store.getActiveRecordsForBed === "function"
            ? store.getActiveRecordsForBed(activeBed.id)
            : [],
        batchRecords,
        seedCatalog: typeof store.getSeedCatalog === "function" ? store.getSeedCatalog() : []
      };
    },
    onSave: async (data) => {
      const {
        quantity = 1,
        applyToBatch = false,
        batchIds = [],
        ...recordData
      } = data || {};

      if (recordData.id && applyToBatch && Array.isArray(batchIds) && batchIds.length > 1) {
        const { id: _ignoredId, ...patchData } = recordData;
        if (typeof store.updateManyRecords === "function") {
          await store.updateManyRecords(batchIds, patchData);
          activeModalRecord = null;
          return;
        }
      }

      const qty =
        Number.isFinite(Number(quantity)) && Number(quantity) > 1
          ? Math.floor(Number(quantity))
          : 1;

      if (qty > 1 && typeof store.saveManyRecords === "function") {
        await store.saveManyRecords(recordData, qty);
        activeModalRecord = null;
        return;
      }

      if (typeof store.saveRecord === "function") {
        await store.saveRecord(recordData);
      }
      activeModalRecord = null;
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
    seedlingListEl,
    onSelectQuadrant: (coord, record) => {
      openRecordModal(coord, record);
    },
    onSelectRecord: (record) => {
      openRecordModal(record.quadrant || "SEM", record);
    },
    onDuplicateRecord: (record) => {
      const {
        id: _ignoredId,
        createdAt: _createdAt,
        updatedAt: _updatedAt,
        batchId: _batchId,
        ...templateData
      } = record || {};
      openRecordModal(record.quadrant || "SEM", null, {
        ...templateData,
        status: "sementeira",
        method: "sementeira",
        quantity: 1
      });
    },
    onSelectQuadrantList: (coord, items) => {
      openQuadrantChooser(coord, items);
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
      openRecordModal(record.quadrant || "SEM", record);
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

    const allRecords = Array.isArray(currentState.records) ? currentState.records : [];

    const bedActiveRecords = allRecords.filter(
      (r) => !r.archived && r.bedId === activeBed.id && !isSeedlingEntry(r)
    );

    const seedlingActiveRecords = allRecords.filter(
      (r) => !r.archived && isSeedlingEntry(r)
    );

    const activeRecordsForGrid = [...bedActiveRecords, ...seedlingActiveRecords];

    const relevantRecords = allRecords.filter(
      (r) => r.bedId === activeBed.id || isSeedlingEntry(r)
    );

    const seedCatalog =
      typeof store.getSeedCatalog === "function" ? store.getSeedCatalog() : [];

    gridView?.render?.(activeBed, activeRecordsForGrid, relevantRecords, seedCatalog);
    historyView?.render?.(relevantRecords);
    renderIcons();
  } catch (err) {
    console.error("Erro em renderAll:", err);
  }
}

tabGrid?.addEventListener("click", () => setActiveTab("grid"));
tabHistory?.addEventListener("click", () => setActiveTab("history"));

btnNewSeedling?.addEventListener("click", () => {
  openRecordModal("SEM", null, {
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
  const name = prompt("Nome do novo canteiro (ex: Temperos):");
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

  const isLastBed = (store.state?.beds?.length || 0) <= 1;
  const msg = isLastBed
    ? `Excluir o canteiro "${activeBed.name}" e os registros vinculados a ele? Um novo canteiro padrão será criado e a sementeira será mantida.`
    : `Excluir o canteiro "${activeBed.name}" e os registros vinculados a ele? A sementeira será mantida.`;

  const confirmed = confirm(msg);
  if (!confirmed) return;

  try {
    await store.deleteActiveBed?.(activeBed.id);

    if (bedConfigPanel) {
      bedConfigPanel.hidden = true;
    }
    btnToggleBedConfig?.setAttribute("aria-expanded", "false");
  } catch (err) {
    console.error("Erro ao excluir canteiro:", err);
    alert(err?.message || "Não foi possível excluir o canteiro.");
  }
});

function bindBackupEvents() {
  try {
    const btnOpenBackup =
      document.getElementById("btn-open-backup") ||
      document.getElementById("btn-backup");
    const backupModal = document.getElementById("backup-modal");
    const btnCloseBackup = document.getElementById("btn-close-backup");
    const btnCancelBackup = document.getElementById("btn-cancel-backup");
    const backupSummaryText = document.getElementById("backup-summary-text");
    const btnExportBackup = document.getElementById("btn-export-backup");
    const inputRestoreFile = document.getElementById("input-restore-file");
    const btnImportBackup = document.getElementById("btn-import-backup");
    const backupFeedback = document.getElementById("backup-feedback");

    if (!btnOpenBackup || !backupModal) return;

    function setFeedback(message, isError = false) {
      if (!backupFeedback) return;
      backupFeedback.textContent = message;
      backupFeedback.classList.toggle("text-danger", isError);
      backupFeedback.classList.toggle("text-success", !isError);
      backupFeedback.hidden = false;
    }

    function refreshSummary() {
      if (!backupSummaryText) return;
      const bedsCount = Array.isArray(store.state?.beds) ? store.state.beds.length : 0;
      const recordsCount = Array.isArray(store.state?.records) ? store.state.records.length : 0;
      const statusLabel =
        isFirebaseConfigured && authService?.currentUser
          ? `Firestore ativo (${authService.currentUser.email})`
          : "Armazenamento local";

      backupSummaryText.textContent = `Resumo atual: ${bedsCount} canteiro(s) e ${recordsCount} registro(s) • ${statusLabel}.`;
    }

    function closeBackupModal() {
      if (typeof backupModal.close === "function") {
        backupModal.close();
      } else {
        backupModal.removeAttribute("open");
      }
    }

    btnOpenBackup.addEventListener("click", () => {
      if (inputRestoreFile) inputRestoreFile.value = "";
      if (btnImportBackup) btnImportBackup.disabled = true;
      if (backupFeedback) {
        backupFeedback.hidden = true;
        backupFeedback.textContent = "";
      }
      refreshSummary();

      if (typeof backupModal.showModal === "function") {
        backupModal.showModal();
      } else {
        backupModal.setAttribute("open", "");
      }
      renderIcons();
    });

    btnCloseBackup?.addEventListener("click", closeBackupModal);
    btnCancelBackup?.addEventListener("click", closeBackupModal);

    btnExportBackup?.addEventListener("click", () => {
      try {
        backupService.exportToFile(store.state);
        setFeedback("Backup JSON exportado com sucesso!");
      } catch (err) {
        console.error("Erro ao exportar backup:", err);
        setFeedback("Não foi possível exportar o arquivo de backup.", true);
      }
    });

    inputRestoreFile?.addEventListener("change", () => {
      const hasFile = Boolean(inputRestoreFile.files && inputRestoreFile.files.length > 0);
      if (btnImportBackup) {
        btnImportBackup.disabled = !hasFile;
      }
      if (backupFeedback) {
        backupFeedback.hidden = true;
      }
    });

    btnImportBackup?.addEventListener("click", async () => {
      const file = inputRestoreFile?.files?.[0];
      if (!file) return;

      try {
        const restoredData = await backupService.parseFile(file);
        const confirmed = confirm(
          `Restaurar ${restoredData.beds.length} canteiro(s) e ${restoredData.records.length} registro(s) a partir deste arquivo? Isso substituirá os dados atuais.`
        );
        if (!confirmed) return;

        if (btnImportBackup) {
          btnImportBackup.disabled = true;
          btnImportBackup.textContent = "Restaurando...";
        }

        await store.replaceAll(restoredData);
        refreshSummary();
        if (inputRestoreFile) inputRestoreFile.value = "";
        setFeedback("Backup restaurado e sincronizado com sucesso!");
      } catch (err) {
        console.warn("Erro ao restaurar backup:", err);
        setFeedback(err.message || "Falha ao restaurar o arquivo selecionado.", true);
      } finally {
        if (btnImportBackup) {
          btnImportBackup.innerHTML = `<i data-lucide="upload"></i><span>Restaurar Arquivo Selecionado</span>`;
          btnImportBackup.disabled = !inputRestoreFile?.files?.length;
          renderIcons();
        }
      }
    });
  } catch (err) {
    console.error("Erro ao configurar modal de backup:", err);
  }
}

function bindSeedCatalogEvents() {
  const seedsModal = document.getElementById("seeds-modal");
  const btnOpenSeeds = document.getElementById("btn-open-seeds");
  const btnCloseSeeds = document.getElementById("btn-close-seeds");
  const btnCancelSeeds = document.getElementById("btn-cancel-seeds");
  const seedForm = document.getElementById("seed-form");
  const seedIdInput = document.getElementById("seed-id");
  const seedNameInput = document.getElementById("seed-name");
  const seedMethodInput = document.getElementById("seed-default-method");
  const seedGermMin = document.getElementById("seed-germ-min");
  const seedGermMax = document.getElementById("seed-germ-max");
  const seedTransplantMin = document.getElementById("seed-transplant-min");
  const seedTransplantMax = document.getElementById("seed-transplant-max");
  const seedCycleMin = document.getElementById("seed-cycle-min");
  const seedCycleMax = document.getElementById("seed-cycle-max");
  const seedFormError = document.getElementById("seed-form-error");
  const btnResetSeedForm = document.getElementById("btn-reset-seed-form");
  const seedListUi = document.getElementById("seed-catalog-list-ui");

  if (!seedsModal || !btnOpenSeeds || !seedForm) return;

  const formatRange = (min, max, label) => {
    if (min == null && max == null) return null;
    if (min != null && max != null) return `${label}: ${min}–${max}d`;
    return `${label}: ${min ?? max}d`;
  };

  const resetSeedForm = () => {
    seedForm.reset();
    if (seedIdInput) seedIdInput.value = "";
    if (seedMethodInput) seedMethodInput.value = "sementeira";
    if (seedFormError) {
      seedFormError.hidden = true;
      seedFormError.textContent = "";
    }
  };

  const renderSeedList = () => {
    if (!seedListUi) return;
    const catalog = typeof store.getSeedCatalog === "function" ? store.getSeedCatalog() : [];

    if (!catalog.length) {
      seedListUi.innerHTML = `<p class="seedling-section__subtitle">Nenhuma semente cadastrada ainda.</p>`;
      return;
    }

    seedListUi.innerHTML = "";
    catalog.forEach((seed) => {
      const row = document.createElement("div");
      row.className = "chooser-item";

      const info = document.createElement("div");
      const title = document.createElement("div");
      title.className = "chooser-item__title";
      title.textContent = `${seed.name} (${seed.defaultMethod === "direto" ? "Direto" : "Sementeira"})`;

      const parts = [
        formatRange(seed.germinationDaysMin, seed.germinationDaysMax, "Germ."),
        formatRange(seed.transplantDaysMin, seed.transplantDaysMax, "Transp."),
        formatRange(seed.cycleDaysMin, seed.cycleDaysMax, "Ciclo")
      ].filter(Boolean);

      const meta = document.createElement("div");
      meta.className = "chooser-item__meta";
      meta.textContent = parts.length ? parts.join(" • ") : "Sem tempos informados";

      info.appendChild(title);
      info.appendChild(meta);

      const actions = document.createElement("div");
      actions.className = "action-row";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn--secondary btn--sm";
      editBtn.textContent = "Editar";
      editBtn.addEventListener("click", () => {
        if (seedIdInput) seedIdInput.value = seed.id;
        if (seedNameInput) seedNameInput.value = seed.name;
        if (seedMethodInput) seedMethodInput.value = seed.defaultMethod || "sementeira";
        if (seedGermMin) seedGermMin.value = seed.germinationDaysMin ?? "";
        if (seedGermMax) seedGermMax.value = seed.germinationDaysMax ?? "";
        if (seedTransplantMin) seedTransplantMin.value = seed.transplantDaysMin ?? "";
        if (seedTransplantMax) seedTransplantMax.value = seed.transplantDaysMax ?? "";
        if (seedCycleMin) seedCycleMin.value = seed.cycleDaysMin ?? "";
        if (seedCycleMax) seedCycleMax.value = seed.cycleDaysMax ?? "";
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn--danger-outline btn--sm";
      delBtn.textContent = "Excluir";
      delBtn.addEventListener("click", async () => {
        if (!confirm(`Excluir "${seed.name}" do banco de sementes?`)) return;
        await store.deleteSeed?.(seed.id);
        renderSeedList();
      });

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
      row.appendChild(info);
      row.appendChild(actions);
      seedListUi.appendChild(row);
    });
  };

  const closeSeedsModal = () => {
    if (typeof seedsModal.close === "function") seedsModal.close();
    else seedsModal.removeAttribute("open");
  };

  btnOpenSeeds.addEventListener("click", () => {
    resetSeedForm();
    renderSeedList();
    if (typeof seedsModal.showModal === "function") seedsModal.showModal();
    else seedsModal.setAttribute("open", "");
    renderIcons();
  });

  btnCloseSeeds?.addEventListener("click", closeSeedsModal);
  btnCancelSeeds?.addEventListener("click", closeSeedsModal);
  btnResetSeedForm?.addEventListener("click", resetSeedForm);

  seedForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (seedFormError) {
      seedFormError.hidden = true;
      seedFormError.textContent = "";
    }

    try {
      await store.saveSeed?.({
        id: seedIdInput?.value || undefined,
        name: seedNameInput?.value || "",
        defaultMethod: seedMethodInput?.value || "sementeira",
        germinationDaysMin: seedGermMin?.value,
        germinationDaysMax: seedGermMax?.value,
        transplantDaysMin: seedTransplantMin?.value,
        transplantDaysMax: seedTransplantMax?.value,
        cycleDaysMin: seedCycleMin?.value,
        cycleDaysMax: seedCycleMax?.value
      });
      resetSeedForm();
      renderSeedList();
    } catch (err) {
      if (seedFormError) {
        seedFormError.textContent = err?.message || "Não foi possível salvar a semente.";
        seedFormError.hidden = false;
      }
    }
  });
}

async function init() {
  bindAuthEvents();
  bindBackupEvents();
  bindSeedCatalogEvents();

  if (typeof store.subscribe === "function") {
    store.subscribe((nextState) => {
      renderAll(nextState);
      if (isFirebaseConfigured && authService?.currentUser) {
        setSyncStatus("online", `Sincronizado (${authService.currentUser.email})`);
      }
    });
  }

  if (!isFirebaseConfigured || !authService) {
    updateAuthButton(null);
    setSyncStatus("offline", "Modo local (Firebase não configurado)");
    await store.init?.();
    setActiveTab("grid");
    renderAll(store.state);
    return;
  }

  updateAuthButton(null);
  setSyncStatus("offline", "Aguardando login...");
  authService.onAuthChange(async (user) => {
    updateAuthButton(user);
    if (user) {
      setSyncStatus("online", `Sincronizado (${user.email})`);
    } else {
      setSyncStatus("offline", "Não autenticado (modo local)");
    }
    await store.init?.();
    setActiveTab("grid");
    renderAll(store.state);
  });
}

init();
/* LCL QUICK SEARCH - UI + RECORD MANAGEMENT */

const searchInput = document.getElementById("searchInput");
const resultsContainer = document.getElementById("results");
const tabs = document.querySelectorAll(".tab");
const recordCount = document.getElementById("recordCount");
const modalBackdrop = document.getElementById("modalBackdrop");
const recordForm = document.getElementById("recordForm");
const formFields = document.getElementById("formFields");
const formError = document.getElementById("formError");
const settingsBackdrop = document.getElementById("settingsBackdrop");
const backupFileInput = document.getElementById("backupFileInput");

let database = { consignees: [], agents: [] };
let activeTab = "consignee";
let editingId = null;

const getRecords = () =>
  activeTab === "consignee" ? database.consignees : database.agents;

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[char],
  );
}

function makeId(records) {
  return (
    records.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1
  );
}

async function persistDatabase() {
  await LCLStorage.saveAll(database);
}

async function initApp() {
  try {
    database = await LCLStorage.initialize();
    database.consignees ||= [];
    database.agents ||= [];
    renderResults();
  } catch (error) {
    console.error("Database error:", error);
    resultsContainer.innerHTML =
      '<div class="empty-state"><strong>Unable to load database</strong>Check that data/default-data.json exists.</div>';
  }
}

function getFilteredRecords() {
  const query = searchInput.value.trim().toLowerCase();
  return getRecords().filter((record) => {
    const primary = activeTab === "consignee" ? record.name : record.company;
    const searchable =
      activeTab === "consignee"
        ? [primary, record.ntn, record.stn]
        : [
            primary,
            ...(record.contacts || []).flatMap((person) => [
              person.name,
              person.mobile,
            ]),
          ];
    return searchable.some((value) =>
      String(value || "")
        .toLowerCase()
        .includes(query),
    );
  });
}

function renderResults() {
  const records = getFilteredRecords();
  recordCount.textContent = `${records.length} ${records.length === 1 ? "record" : "records"} found`;
  document.getElementById("clearSearchBtn").hidden = !searchInput.value;

  if (!records.length) {
    resultsContainer.innerHTML = `<div class="empty-state"><strong>${searchInput.value.trim() ? "No matching records" : "No records yet"}</strong>${searchInput.value.trim() ? "Try another search term." : "Use Add New to create your first record."}</div>`;
    return;
  }

  resultsContainer.innerHTML = records
    .map((record) =>
      activeTab === "consignee" ? renderConsignee(record) : renderAgent(record),
    )
    .join("");
}

function actionButtons(recordId) {
  return `
    <div class="card-actions">
      ${activeTab === "consignee" ? "" : ""}
      <button class="action-btn edit" data-action="edit" data-id="${escapeHTML(recordId)}" type="button">✎ Edit</button>
      <button class="action-btn delete" data-action="delete" data-id="${escapeHTML(recordId)}" type="button">▣ Delete</button>
    </div>`;
}

function renderConsignee(record) {
  return `
    <article class="result-card">
      <div class="card-top">
        <div class="company-icon" aria-hidden="true">▤</div>
        <div class="card-main">
          <div class="card-title-row">
            <h3 class="card-title">${escapeHTML(record.name)}</h3>
          </div>
          <div class="data-line"><span class="data-label">NTN</span><span>${escapeHTML(record.ntn || "—")}</span>
            <button class="contact-copy" data-action="copy" data-value="${escapeHTML(record.ntn || "")}" type="button">Copy</button></div>
          <div class="data-line"><span class="data-label">STN</span><span>${escapeHTML(record.stn || "—")}</span>
            <button class="contact-copy" data-action="copy" data-value="${escapeHTML(record.stn || "")}" type="button">Copy</button></div>
        </div>
      </div>
      ${actionButtons(record.id)}
    </article>`;
}

function renderAgent(record) {
  const contacts = record.contacts || [];
  const contactMarkup = contacts.length
    ? contacts
        .map(
          (person) => `
        <div class="contact-row">
          <div><span class="contact-name">${escapeHTML(person.name)}</span><span class="contact-mobile">${escapeHTML(person.mobile)}</span></div>
          <button class="contact-copy" data-action="copy" data-value="${escapeHTML(`${person.name} - ${person.mobile}`)}" type="button">Copy</button>
        </div>`,
        )
        .join("")
    : '<div class="contact-row"><span class="contact-mobile">No contacts added.</span></div>';

  return `
    <article class="result-card">
      <div class="card-top">
        <div class="company-icon" aria-hidden="true">▤</div>
        <div class="card-main">
          <div class="card-title-row">
            <h3 class="card-title">${escapeHTML(record.company)}</h3>
          </div>
          <div class="data-line"><span>${contacts.length} ${contacts.length === 1 ? "representative" : "representatives"}</span></div>
        </div>
      </div>
      <div class="contacts">${contactMarkup}</div>
      ${actionButtons(record.id)}
    </article>`;
}

function openModal(record = null) {
  editingId = record ? record.id : null;
  formError.textContent = "";
  document.getElementById("modalTitle").textContent = record
    ? "Edit record"
    : "Add new record";
  document.getElementById("modalSubtitle").textContent =
    activeTab === "consignee"
      ? "Enter consignee details."
      : "Enter clearing agent and contact details.";

  if (activeTab === "consignee") {
    formFields.innerHTML = `
      <label class="field"><span>Consignee name *</span><input name="name" required maxlength="150" value="${escapeHTML(record?.name || "")}" placeholder="Company name" /></label>
      <label class="field"><span>NTN</span><input name="ntn" maxlength="40" value="${escapeHTML(record?.ntn || "")}" placeholder="Enter NTN" /></label>
      <label class="field"><span>STN</span><input name="stn" maxlength="40" value="${escapeHTML(record?.stn || "")}" placeholder="Enter STN" /></label>`;
  } else {
    const contactText = (record?.contacts || [])
      .map((person) => `${person.name || ""} | ${person.mobile || ""}`)
      .join("\n");
    formFields.innerHTML = `
      <label class="field"><span>Clearing agent company *</span><input name="company" required maxlength="150" value="${escapeHTML(record?.company || "")}" placeholder="Company name" /></label>
      <label class="field"><span>Contact persons</span><textarea name="contacts" placeholder="Ali Ahmed | 03001234567&#10;Usman Khan | 03217654321">${escapeHTML(contactText)}</textarea></label>
      <p class="field-hint">One contact per line. Format: Name | Mobile. You can add multiple contacts.</p>`;
  }

  modalBackdrop.hidden = false;
  const firstInput = formFields.querySelector("input");
  if (firstInput) firstInput.focus();
}

function closeModal() {
  modalBackdrop.hidden = true;
  recordForm.reset();
  editingId = null;
}

function parseContacts(raw) {
  if (!raw.trim()) return [];
  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const parts = line.split("|");
      const name = (parts[0] || "").trim();
      const mobile = parts.slice(1).join("|").trim();
      if (!name || !mobile)
        throw new Error(
          `Contact line ${index + 1}: enter both name and mobile separated by |.`,
        );
      return { id: index + 1, name, mobile };
    });
}

recordForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  formError.textContent = "";
  const data = new FormData(recordForm);

  try {
    if (activeTab === "consignee") {
      const name = String(data.get("name") || "").trim();
      if (!name) throw new Error("Consignee name is required.");
      const record = {
        id: editingId ?? makeId(database.consignees),
        name,
        ntn: String(data.get("ntn") || "").trim(),
        stn: String(data.get("stn") || "").trim(),
      };
      if (editingId !== null) {
        database.consignees = database.consignees.map((item) =>
          item.id === editingId ? record : item,
        );
      } else database.consignees.push(record);
    } else {
      const company = String(data.get("company") || "").trim();
      if (!company) throw new Error("Clearing agent company name is required.");
      const contacts = parseContacts(String(data.get("contacts") || ""));
      const oldRecord = database.agents.find((item) => item.id === editingId);
      contacts.forEach((person, index) => {
        const oldContact = oldRecord?.contacts?.[index];
        person.id = oldContact?.id ?? index + 1;
      });
      const record = {
        id: editingId ?? makeId(database.agents),
        company,
        contacts,
      };
      if (editingId !== null) {
        database.agents = database.agents.map((item) =>
          item.id === editingId ? record : item,
        );
      } else database.agents.push(record);
    }

    await persistDatabase();
    closeModal();
    renderResults();
  } catch (error) {
    formError.textContent = error.message || "Unable to save this record.";
  }
});

tabs.forEach((tab) =>
  tab.addEventListener("click", () => {
    tabs.forEach((item) => item.classList.toggle("active", item === tab));
    activeTab = tab.dataset.tab;
    searchInput.value = "";
    searchInput.placeholder =
      activeTab === "consignee"
        ? "Search consignee name..."
        : "Search agent company or contact...";
    renderResults();
  }),
);

searchInput.addEventListener("input", renderResults);
document.getElementById("clearSearchBtn").addEventListener("click", () => {
  searchInput.value = "";
  renderResults();
  searchInput.focus();
});
document
  .getElementById("addNewBtn")
  .addEventListener("click", () => openModal());
document.getElementById("closeModalBtn").addEventListener("click", closeModal);
document.getElementById("cancelBtn").addEventListener("click", closeModal);
modalBackdrop.addEventListener("click", (event) => {
  if (event.target === modalBackdrop) closeModal();
});

resultsContainer.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const action = button.dataset.action;

  if (action === "copy") {
    const value = button.dataset.value || "";
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      const oldText = button.textContent;
      button.textContent = "Copied";
      setTimeout(() => {
        button.textContent = oldText;
      }, 1000);
    } catch (error) {
      console.error("Copy failed:", error);
      button.textContent = "Failed";
    }
    return;
  }

  const id = Number(button.dataset.id);
  const records = getRecords();
  const record = records.find((item) => item.id === id);
  if (!record) return;

  if (action === "edit") {
    openModal(record);
  } else if (action === "delete") {
    const label = activeTab === "consignee" ? record.name : record.company;
    if (!confirm(`Delete "${label}"? This cannot be undone.`)) return;
    if (activeTab === "consignee") {
      database.consignees = database.consignees.filter(
        (item) => item.id !== id,
      );
    } else {
      database.agents = database.agents.filter((item) => item.id !== id);
    }
    await persistDatabase();
    renderResults();
  }
});

/* ========================================
   SETTINGS & BACKUP EVENTS
======================================== */

document.getElementById("settingsBtn").addEventListener("click", () => {
  settingsBackdrop.hidden = false;
});

document.getElementById("closeSettingsBtn").addEventListener("click", () => {
  settingsBackdrop.hidden = true;
});

settingsBackdrop.addEventListener("click", (event) => {
  if (event.target === settingsBackdrop) {
    settingsBackdrop.hidden = true;
  }
});

document
  .getElementById("exportBackupBtn")
  .addEventListener("click", exportBackup);

document.getElementById("importBackupBtn").addEventListener("click", () => {
  backupFileInput.click();
});

backupFileInput.addEventListener("change", async () => {
  const file = backupFileInput.files[0];

  if (file) {
    await importBackup(file);
  }
});

document.getElementById("resetBtn").addEventListener("click", async () => {
  if (
    !confirm(
      "Reset the database to the original sample records? Your current changes will be lost.",
    )
  )
    return;
  try {
    database = await LCLStorage.reset();
    database.consignees ||= [];
    database.agents ||= [];
    searchInput.value = "";
    renderResults();
  } catch (error) {
    alert("Could not reset the database.");
    console.error(error);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (!modalBackdrop.hidden) closeModal();
    if (!settingsBackdrop.hidden) settingsBackdrop.hidden = true;
  }
});

/* ========================================
   DATABASE BACKUP
======================================== */

function exportBackup() {
  const backup = {
    app: "LCL Quick Search",
    version: 1,
    exportedAt: new Date().toISOString(),
    data: database,
  };

  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `LCL-Backup-${new Date().toISOString().slice(0, 10)}.json`;

  link.click();
  URL.revokeObjectURL(url);
}

function validateBackup(backup) {
  if (
    !backup ||
    backup.app !== "LCL Quick Search" ||
    backup.version !== 1 ||
    !backup.data ||
    !Array.isArray(backup.data.consignees) ||
    !Array.isArray(backup.data.agents)
  ) {
    throw new Error("Invalid LCL backup file.");
  }

  const validConsignees = backup.data.consignees.every(
    (record) =>
      record &&
      Number.isSafeInteger(record.id) &&
      typeof record.name === "string" &&
      typeof record.ntn === "string" &&
      typeof record.stn === "string",
  );

  const validAgents = backup.data.agents.every(
    (record) =>
      record &&
      Number.isSafeInteger(record.id) &&
      typeof record.company === "string" &&
      Array.isArray(record.contacts) &&
      record.contacts.every(
        (person) =>
          person &&
          Number.isSafeInteger(person.id) &&
          typeof person.name === "string" &&
          typeof person.mobile === "string",
      ),
  );

  if (!validConsignees || !validAgents) {
    throw new Error("Backup data format is incorrect.");
  }

  return true;
}

async function importBackup(file) {
  try {
    const text = await file.text();
    const backup = JSON.parse(text);

    validateBackup(backup);

    if (
      !confirm("Import this backup? Your current records will be replaced.")
    ) {
      backupFileInput.value = "";
      return;
    }

    const restoredData = {
      consignees: backup.data.consignees,
      agents: backup.data.agents,
    };

    await LCLStorage.saveAll(restoredData);

    database = restoredData;

    searchInput.value = "";
    activeTab = "consignee";

    tabs.forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.tab === "consignee");
    });

    searchInput.placeholder = "Search consignee name...";

    renderResults();

    settingsBackdrop.hidden = true;

    alert("Backup imported successfully!");
  } catch (error) {
    console.error("Import error:", error);
    alert(
      error instanceof SyntaxError
        ? "Invalid JSON backup file."
        : error.message || "Unable to import backup.",
    );
  }

  backupFileInput.value = "";
}

initApp();

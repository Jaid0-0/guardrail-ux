const VerityStore = (() => {
  const DB_NAME = "VerityUX_DB";
  const STORE_NAME = "audits";
  const ACTIVE_KEY = "verityux_active_audit_id";
  const USER_KEY = "verityux_current_user";
  const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("verityux_realtime") : null;

  const ROLES = {
    designer: {
      id: "designer",
      label: "Lead Designer",
      badge: "Approver",
      canAudit: true,
      canApprove: true,
      canEditNotes: true,
      description: "Full access: run audits, approve or reject disputed flaws, and export handoff reports."
    },
    auditor: {
      id: "auditor",
      label: "UX Auditor",
      badge: "Contributor",
      canAudit: true,
      canApprove: false,
      canEditNotes: true,
      description: "Contributor access: run two-agent evaluations and add notes, but cannot sign off final approvals."
    },
    viewer: {
      id: "viewer",
      label: "Stakeholder",
      badge: "Read-Only",
      canAudit: false,
      canApprove: false,
      canEditNotes: false,
      description: "Viewer access: inspect agent debates and view final fix summaries without editing."
    }
  };

  const DEFAULT_SAMPLE = {
    id: "sample-clinical-flow",
    updatedAt: new Date().toISOString(),
    projectTitle: "Patient Portal: 2-Screen Refill Flow",
    engineMode: "Sample 2-Screen Flow",
    screens: [
      {
        name: "1. Medication Overview",
        imageUrl: null,
        mockupHtml: `
          <div style="font-weight:700; font-size:1rem; margin-bottom:4px;">My Medications</div>
          <div style="font-size:0.76rem; color:#9ca3af; margin-bottom:16px;">Last updated today at 9:15 AM</div>
          <div style="padding:12px; border:1px solid #e2e0d8; border-radius:10px; margin-bottom:16px;">
            <div style="font-weight:600; font-size:0.88rem;">Lisinopril 10mg</div>
            <div style="font-size:0.78rem; color:#4e5360;">Take 1 tablet by mouth every morning</div>
          </div>
          <div style="display:flex; gap:10px;">
            <div style="flex:1; text-align:center; padding:10px; border-radius:8px; background:#0b0d11; color:#fff; font-size:0.8rem; font-weight:600;">Stop Medication</div>
            <div style="flex:1; text-align:center; padding:10px; border-radius:8px; background:#0b0d11; color:#fff; font-size:0.8rem; font-weight:600;">Request Refill</div>
          </div>
        `,
        findings: [
          {
            id: "UX-01", pin: 1, x: 25, y: 22, type: "safe",
            heuristic: "H1: Visibility of System Status",
            marker: "Low Status Timestamp Contrast",
            fixAction: "Darken timestamp text from #9ca3af to #4e5360 so system status passes WCAG AA contrast.",
            auditor: "H1 check: Subtitle timestamp falls below WCAG AA contrast standards.",
            skeptic: "Agreed. Darken gray text so users can verify when data was last refreshed.",
            disputed: false, note: "", verified: false
          },
          {
            id: "UX-02", pin: 2, x: 68, y: 52, type: "safe",
            heuristic: "H2: Match Between System & Real World",
            marker: "Plain-Language Dosage Copy",
            fixAction: "Keep plain-English schedule copy ('Take 1 tablet by mouth every morning').",
            auditor: "H2 check: Medication strength and daily schedule use natural, user-familiar wording.",
            skeptic: "No confusing medical shorthand detected. Cleared.",
            disputed: false, note: "", verified: false
          },
          {
            id: "UX-03", pin: 3, x: 50, y: 82, type: "flag",
            heuristic: "H5: Error Prevention",
            marker: "Identical Destructive & Primary CTAs",
            fixAction: "Change 'Stop Medication' to a secondary outlined button and add a confirmation modal.",
            auditor: "H4/H8 check: Buttons are aligned and meet standard touch-target sizing.",
            skeptic: "DISPUTED (H5 Error Prevention): 'Stop Medication' and 'Request Refill' look identical. High risk of accidental cancellation, requiring human designer fix.",
            disputed: true, note: "", verified: false
          }
        ]
      },
      {
        name: "2. Refill Confirmation",
        imageUrl: null,
        mockupHtml: `
          <div style="font-weight:700; font-size:1rem; margin-bottom:4px;">Confirm Pharmacy Pickup</div>
          <div style="font-size:0.76rem; color:#4e5360; margin-bottom:16px;">CVS Pharmacy #4812 &middot; Ready in 2 hours</div>
          <div style="padding:12px; border:1px solid #e2e0d8; border-radius:10px; margin-bottom:16px; font-size:0.8rem;">
            <strong>Lisinopril 10mg (30 tablets)</strong><br/>
            <span style="color:#787e8c;">Copay: $0.00 &middot; Auto-refill enabled</span>
          </div>
          <div style="text-align:center; padding:10px; border-radius:8px; background:#f04e23; color:#fff; font-size:0.8rem; font-weight:600;">Submit Prescription Refill</div>
        `,
        findings: [
          {
            id: "UX-04", pin: 1, x: 42, y: 52, type: "safe",
            heuristic: "H6: Recognition Rather Than Recall",
            marker: "Visible Pharmacy & Copay Summary",
            fixAction: "Keep pharmacy location, tablet count, and copay visible on the confirmation step.",
            auditor: "H6 check: Users do not need to remember details from the previous screen.",
            skeptic: "All critical order parameters are visible before submission. Cleared.",
            disputed: false, note: "", verified: false
          },
          {
            id: "UX-05", pin: 2, x: 50, y: 82, type: "flag",
            heuristic: "H3: User Control and Freedom",
            marker: "Missing Back / Edit Escape Hatch",
            fixAction: "Add a visible 'Edit Pharmacy' or 'Back' link beside the primary submit action.",
            auditor: "H8 check: Single primary CTA keeps the confirmation screen minimal and focused.",
            skeptic: "DISPUTED (H3 User Control and Freedom): If the wrong pharmacy is selected, there is no visible back or change button on this screen.",
            disputed: true, note: "", verified: false
          }
        ]
      }
    ]
  };

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = e => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveAudit(auditObj) {
    auditObj.updatedAt = new Date().toISOString();
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(auditObj);
      tx.oncomplete = () => {
        localStorage.setItem(ACTIVE_KEY, auditObj.id);
        broadcast("audit_updated", { id: auditObj.id, title: auditObj.projectTitle });
        resolve(auditObj);
      };
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getAudit(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function getActiveAudit() {
    const activeId = localStorage.getItem(ACTIVE_KEY) || DEFAULT_SAMPLE.id;
    let found = await getAudit(activeId);
    if (!found) {
      found = JSON.parse(JSON.stringify(DEFAULT_SAMPLE));
      await saveAudit(found);
    }
    return found;
  }

  async function listAudits() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const list = (req.result || []).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function deleteAudit(id) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        if (localStorage.getItem(ACTIVE_KEY) === id) {
          localStorage.removeItem(ACTIVE_KEY);
        }
        broadcast("audit_deleted", { id });
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    });
  }

  function setActiveAuditId(id) {
    localStorage.setItem(ACTIVE_KEY, id);
    broadcast("active_switched", { id });
  }

  function getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return { ...parsed, roleObj: ROLES[parsed.role] || ROLES.designer };
      }
    } catch (e) {}
    return { name: "Alex Rivera", role: "designer", roleObj: ROLES.designer };
  }

  function setUser(name, role) {
    const cleanName = (name || "Alex Rivera").trim();
    const validRole = ROLES[role] ? role : "designer";
    localStorage.setItem(USER_KEY, JSON.stringify({ name: cleanName, role: validRole }));
    broadcast("role_changed", { name: cleanName, role: validRole });
  }

  function broadcast(type, payload) {
    if (channel) {
      channel.postMessage({ type, payload, ts: Date.now() });
    }
  }

  function onRealtimeUpdate(callback) {
    if (channel) {
      channel.onmessage = evt => callback(evt.data);
    }
    window.addEventListener("storage", evt => {
      if (evt.key === ACTIVE_KEY || evt.key === USER_KEY) {
        callback({ type: "storage_sync", key: evt.key });
      }
    });
  }

  return {
    ROLES,
    DEFAULT_SAMPLE,
    saveAudit,
    getActiveAudit,
    listAudits,
    deleteAudit,
    setActiveAuditId,
    getUser,
    setUser,
    onRealtimeUpdate
  };
})();

function renderTopNav(activeStep) {
  const user = VerityStore.getUser();
  const header = document.getElementById("globalNavbar");
  if (!header) return;

  header.innerHTML = `
    <nav class="topbar">
      <a class="logo" href="index.html">
        <div class="logo-emblem" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M4.5 5.5L12 19.5" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
            <path d="M19.5 5.5L12 19.5" stroke="#f04e23" stroke-width="2.6" stroke-linecap="round"/>
            <path d="M8.5 11.5L15.5 11.5" stroke="#10b981" stroke-width="2.2" stroke-linecap="round"/>
          </svg>
        </div>
        <span>Verity<span class="logo-ux">UX</span></span>
      </a>

      <div class="stepper">
        <a class="step-pill ${activeStep === 1 ? "active" : ""}" href="upload.html"><span class="num">1</span> Upload Design</a>
        <a class="step-pill ${activeStep === 2 ? "active" : ""}" href="debate.html"><span class="num">2</span> Agent Debate</a>
        <a class="step-pill ${activeStep === 3 ? "active" : ""}" href="approve.html"><span class="num">3</span> Approve Fixes</a>
        <a class="step-pill ${activeStep === 4 ? "active" : ""}" href="summary.html"><span class="num">4</span> Fix Summary</a>
      </div>

      <div class="nav-right">
        <button type="button" class="role-btn" onclick="openRoleModal()" title="Switch signed-in team role">
          <span class="role-dot ${user.role}"></span>
          <span>${user.name} &middot; ${user.roleObj.label}</span>
        </button>
        <a class="btn btn-primary" style="padding:8px 15px; font-size:0.82rem;" href="upload.html">
          Start Audit
        </a>
      </div>
    </nav>

    <div class="modal-backdrop" id="roleModal" onclick="if(event.target===this) closeRoleModal()">
      <div class="modal-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <h3 style="margin:0; font-size:1.25rem;">Team Sign-In &amp; Role Access</h3>
          <button type="button" onclick="closeRoleModal()" style="background:none; border:none; font-size:1.2rem; cursor:pointer;">&times;</button>
        </div>
        <p style="margin:0 0 14px; font-size:0.84rem; color:var(--ink-soft); line-height:1.45;">
          VerityUX enforces role-based sign-off gates so only authorized leads can approve high-risk UX changes.
        </p>

        <label class="field-label" for="roleUserNameInput" style="margin-top:0;">Display Name</label>
        <input type="text" id="roleUserNameInput" value="${user.name.replace(/"/g, "&quot;")}" />

        <div id="roleOptionsContainer" style="margin-top:12px;">
          ${Object.values(VerityStore.ROLES).map(r => `
            <div class="role-option ${user.role === r.id ? "active" : ""}" onclick="selectRoleOption('${r.id}')">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong style="font-size:0.9rem;">${r.label}</strong>
                <span class="mono" style="font-size:0.7rem; color:var(--orange);">${r.badge}</span>
              </div>
              <div style="font-size:0.78rem; color:var(--ink-soft); margin-top:4px;">${r.description}</div>
            </div>
          `).join("")}
        </div>
      </div>
    </div>

    <div class="sync-toast" id="realtimeSyncToast">Synced live update from another tab</div>
  `;
}

function openRoleModal() {
  document.getElementById("roleModal").classList.add("open");
}
function closeRoleModal() {
  document.getElementById("roleModal").classList.remove("open");
}
function selectRoleOption(roleId) {
  const nameVal = document.getElementById("roleUserNameInput").value;
  VerityStore.setUser(nameVal, roleId);
  closeRoleModal();
  if (typeof onPageSync === "function") onPageSync();
  else location.reload();
}

function showSyncToast(msg) {
  const el = document.getElementById("realtimeSyncToast");
  if (!el) return;
  el.textContent = msg || "Synced live update across tabs";
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}

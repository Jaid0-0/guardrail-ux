function renderTopNav(activeStep) {
  const user = VerityStore.getCurrentUser();
  const header = document.getElementById("globalNavbar");
  if (!header) return;

  const authControls = user
    ? `
      <div class="user-chip" title="Signed in as ${user.email}">
        <span class="role-dot ${user.role}"></span>
        <span>${user.name} &middot; ${user.roleObj.label}</span>
      </div>
      <button type="button" class="signout-btn" onclick="VerityStore.logoutUser()">Sign Out</button>
    `
    : `
      <a class="signout-btn" href="login.html">Sign In</a>
    `;

  header.innerHTML = `
    <nav class="topbar">
      <a class="logo" href="index.html">
        <div class="logo-emblem" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path d="M6.5 7.5L12 17.5L17.5 7.5" stroke="#ffffff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </div>
        <span>VerityUX</span>
      </a>

      <div class="stepper">
        <a class="step-pill ${activeStep === 1 ? "active" : ""}" href="upload.html"><span class="num">1</span> Upload Design</a>
        <a class="step-pill ${activeStep === 2 ? "active" : ""}" href="debate.html"><span class="num">2</span> Agent Debate</a>
        <a class="step-pill ${activeStep === 3 ? "active" : ""}" href="approve.html"><span class="num">3</span> Approve Fixes</a>
        <a class="step-pill ${activeStep === 4 ? "active" : ""}" href="summary.html"><span class="num">4</span> Fix Summary</a>
      </div>

      <div class="nav-right">
        ${authControls}
        <a class="btn btn-primary" style="padding:8px 15px; font-size:0.82rem;" href="upload.html">
          Start Audit
        </a>
      </div>
    </nav>

    <div class="sync-toast" id="realtimeSyncToast">Synced live update across tabs</div>
  `;
}

function showSyncToast(msg) {
  const el = document.getElementById("realtimeSyncToast");
  if (!el) return;
  el.textContent = msg || "Synced live update across tabs";
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}

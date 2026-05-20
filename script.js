/* ============================================================
   Team Portfolio — script.js
   Note: Initial scaffolding for the GitHub fetch logic and the
   project filter were drafted with the help of an AI coding
   assistant (GitHub Copilot Chat) and then reviewed, edited,
   and extended by the team. AI-assisted sections are marked
   inline with "[AI-ASSISTED]" comments.
   ============================================================ */

/* ------------------------------------------------------------
   CONFIGURATION
   The team-lead's GitHub handle is used for the "by user" list
   of repos. We additionally curate a small set of project repos
   from each team member so the section reflects the whole team.
------------------------------------------------------------ */
const GITHUB_USERNAME = "SeifMolokhia";
const GITHUB_API_URL  = `https://api.github.com/users/${GITHUB_USERNAME}/repos`;

// Curated team-wide repo list — one project per team member.
// Each entry resolves to https://api.github.com/repos/{owner}/{name}
const TEAM_REPOS = [
  { owner: "SeifMolokhia",   name: "SeifMolokhia_WBS_Ass3" },
  { owner: "Seif-Hermina",   name: "cv-website"            },
  { owner: "keem202",        name: "WB-Assignments"        },
  { owner: "salmaamrrr395",  name: "salma-assignment-2"    },
  { owner: "SeifMolokhia",   name: "ClinicGo---App"        },
];


/* ------------------------------------------------------------
   initApp
   Entry point. Runs once the DOM is fully parsed and wires up
   every interactive feature on the page.
------------------------------------------------------------ */
function initApp() {
  setFooterYear();
  setupMobileNav();
  setupSmoothScroll();
  setupSkillsToggle();
  setupProjectFilter();
  setupContactForm();
  fetchGitHubRepos();
}


/* ------------------------------------------------------------
   setFooterYear
   Writes the current year into the footer so it stays fresh
   without a yearly code edit.
------------------------------------------------------------ */
function setFooterYear() {
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();
}


/* ------------------------------------------------------------
   setupMobileNav
   Toggles the slide-down navigation menu on small screens and
   closes it automatically once a link is tapped.
------------------------------------------------------------ */
function setupMobileNav() {
  const toggleBtn = document.getElementById("navToggle");
  const navLinks  = document.getElementById("navLinks");
  if (!toggleBtn || !navLinks) return;

  toggleBtn.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("open");
    toggleBtn.setAttribute("aria-expanded", String(isOpen));
  });

  // Close the mobile menu after clicking any nav link
  navLinks.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("open");
      toggleBtn.setAttribute("aria-expanded", "false");
    });
  });
}


/* ------------------------------------------------------------
   setupSmoothScroll
   In-page anchor clicks already get CSS smooth scrolling, but
   we additionally offset for the sticky navbar so target
   headings don't end up hidden underneath it.
------------------------------------------------------------ */
function setupSmoothScroll() {
  const navHeight = 64; // matches --nav-height in styles.css
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener("click", e => {
      const targetId = anchor.getAttribute("href");
      if (!targetId || targetId === "#") return;
      const target = document.querySelector(targetId);
      if (!target) return;
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.pageYOffset - navHeight;
      window.scrollTo({ top, behavior: "smooth" });
    });
  });
}


/* ------------------------------------------------------------
   setupSkillsToggle
   Wires the "Show / Hide Skills" button to expand or collapse
   the skills list, and updates the button label + ARIA state.
------------------------------------------------------------ */
function setupSkillsToggle() {
  const btn  = document.getElementById("skillsToggle");
  const list = document.getElementById("skillsList");
  if (!btn || !list) return;

  btn.addEventListener("click", () => {
    const isHidden = list.classList.toggle("hidden");
    if (isHidden) {
      btn.textContent = "Show Skills";
      btn.setAttribute("aria-expanded", "false");
    } else {
      btn.textContent = "Hide Skills";
      btn.setAttribute("aria-expanded", "true");
    }
  });
}


/* ------------------------------------------------------------
   setupProjectFilter  [AI-ASSISTED]
   Listens to clicks on the category filter buttons and shows
   only the project cards whose data-category attribute matches
   the selected filter. The "all" filter shows every card.
------------------------------------------------------------ */
function setupProjectFilter() {
  const filterBar = document.getElementById("filterBar");
  const cards     = document.querySelectorAll("#projectsGrid .project-card");
  if (!filterBar || cards.length === 0) return;

  filterBar.addEventListener("click", event => {
    const button = event.target.closest(".filter-btn");
    if (!button) return;

    // Update the active button state
    filterBar.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
    button.classList.add("active");

    const filter = button.dataset.filter;
    cards.forEach(card => {
      const matches = filter === "all" || card.dataset.category === filter;
      card.classList.toggle("is-hidden", !matches);
    });
  });
}


/* ------------------------------------------------------------
   fetchGitHubRepos  [AI-ASSISTED]
   Calls the GitHub public REST API to retrieve each of the
   curated team repositories (one per member). Renders repo
   cards on success and a friendly message on failure
   (network error, rate limit, or a repo that can't be found).
------------------------------------------------------------ */
async function fetchGitHubRepos() {
  const statusEl = document.getElementById("repoStatus");
  const listEl   = document.getElementById("repoList");
  if (!statusEl || !listEl) return;

  try {
    // Fetch each team repo in parallel; settle individually so
    // one bad repo doesn't wipe out the whole section.
    const results = await Promise.allSettled(
      TEAM_REPOS.map(r => fetchSingleRepo(r.owner, r.name))
    );

    const repos  = results.filter(r => r.status === "fulfilled").map(r => r.value);
    const failed = results.filter(r => r.status === "rejected");

    if (repos.length === 0) {
      // Surface the first error message so the user has a useful hint.
      const firstErr = failed[0]?.reason?.message || "Could not load repositories.";
      throw new Error(firstErr);
    }

    renderRepos(repos);

    if (failed.length > 0) {
      statusEl.classList.remove("hidden");
      statusEl.classList.remove("error");
      statusEl.textContent = `Loaded ${repos.length} of ${TEAM_REPOS.length} repositories. Some could not be fetched.`;
    } else {
      statusEl.classList.add("hidden");
    }

  } catch (err) {
    showRepoError(err.message || "Could not load repositories. Please check your connection and try again.");
  }
}


/* ------------------------------------------------------------
   fetchSingleRepo
   Fetches one repository object from the GitHub REST API and
   converts non-OK responses (404, 403, 5xx) into thrown errors
   so callers can decide how to react.
------------------------------------------------------------ */
async function fetchSingleRepo(owner, name) {
  const url = `https://api.github.com/repos/${owner}/${name}`;
  const response = await fetch(url);

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(`Repository "${owner}/${name}" was not found.`);
    }
    if (response.status === 403) {
      throw new Error("GitHub API rate limit reached. Please try again in a few minutes.");
    }
    throw new Error(`GitHub API request failed with status ${response.status} for ${owner}/${name}.`);
  }

  return response.json();
}


/* ------------------------------------------------------------
   renderRepos
   Renders an array of GitHub repo objects into the repo grid.
   Preserves the order of TEAM_REPOS so each team member's repo
   appears in the same slot every time the page loads.
------------------------------------------------------------ */
function renderRepos(repos) {
  const listEl = document.getElementById("repoList");
  if (!listEl) return;

  listEl.innerHTML = repos.map(repo => `
    <article class="repo-card">
      <h3><a href="${escapeHTML(repo.html_url)}" target="_blank" rel="noopener noreferrer">
        ${escapeHTML(repo.name)}
      </a></h3>
      <p class="repo-owner">by ${escapeHTML(repo.owner?.login || "unknown")}</p>
      <p>${escapeHTML(repo.description || "No description provided.")}</p>
      <span class="repo-stars">&#9733; ${repo.stargazers_count || 0}</span>
    </article>
  `).join("");
}


/* ------------------------------------------------------------
   showRepoError
   Displays a visible, accessible error message in the repos
   section when something goes wrong with the fetch call.
------------------------------------------------------------ */
function showRepoError(message) {
  const statusEl = document.getElementById("repoStatus");
  const listEl   = document.getElementById("repoList");
  if (statusEl) {
    statusEl.textContent = message;
    statusEl.classList.add("error");
  }
  if (listEl) listEl.innerHTML = "";
}


/* ------------------------------------------------------------
   escapeHTML
   Tiny helper that escapes user-controlled strings before
   injecting them via innerHTML, preventing XSS from malicious
   repo names or descriptions.
------------------------------------------------------------ */
function escapeHTML(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}


/* ------------------------------------------------------------
   setupContactForm
   Attaches submit and input handlers to the contact form.
   Validates that all fields are filled and that the email
   matches a standard format; shows inline errors per field.
------------------------------------------------------------ */
function setupContactForm() {
  const form = document.getElementById("contactForm");
  if (!form) return;

  const nameInput    = document.getElementById("name");
  const emailInput   = document.getElementById("email");
  const messageInput = document.getElementById("message");
  const successMsg   = document.getElementById("formSuccess");

  // Clear errors live as the user fixes each field
  [nameInput, emailInput, messageInput].forEach(input => {
    input.addEventListener("input", () => clearFieldError(input));
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    successMsg.classList.add("hidden");

    const errors = validateContactForm({
      name:    nameInput.value,
      email:   emailInput.value,
      message: messageInput.value,
    });

    // Show or clear errors per field
    setFieldError(nameInput,    "nameError",    errors.name);
    setFieldError(emailInput,   "emailError",   errors.email);
    setFieldError(messageInput, "messageError", errors.message);

    const hasErrors = Object.values(errors).some(Boolean);
    if (hasErrors) return;

    // No backend in this static project — simulate success.
    form.reset();
    successMsg.classList.remove("hidden");
  });
}


/* ------------------------------------------------------------
   validateContactForm
   Pure validation function: takes the raw field values and
   returns an object of error strings (or empty strings if a
   field is valid). Kept separate so it would be easy to unit
   test independently of the DOM.
------------------------------------------------------------ */
function validateContactForm({ name, email, message }) {
  const errors = { name: "", email: "", message: "" };

  if (!name || name.trim().length === 0) {
    errors.name = "Please enter your name.";
  } else if (name.trim().length < 2) {
    errors.name = "Name must be at least 2 characters.";
  }

  if (!email || email.trim().length === 0) {
    errors.email = "Please enter your email address.";
  } else if (!isValidEmail(email.trim())) {
    errors.email = "Please enter a valid email address (e.g. you@example.com).";
  }

  if (!message || message.trim().length === 0) {
    errors.message = "Please enter a message.";
  } else if (message.trim().length < 10) {
    errors.message = "Message should be at least 10 characters long.";
  }

  return errors;
}


/* ------------------------------------------------------------
   isValidEmail
   Standard, intentionally simple email regex. Catches the
   overwhelmingly common typos (missing @, missing TLD, spaces)
   without going overboard trying to parse RFC 5322.
------------------------------------------------------------ */
function isValidEmail(email) {
  const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return pattern.test(email);
}


/* ------------------------------------------------------------
   setFieldError / clearFieldError
   Small DOM helpers that show or hide an inline error message
   beneath a single form field and toggle its error styling.
------------------------------------------------------------ */
function setFieldError(inputEl, errorId, message) {
  const errorEl = document.getElementById(errorId);
  const group   = inputEl.closest(".form-group");
  if (!errorEl || !group) return;

  if (message) {
    errorEl.textContent = message;
    group.classList.add("has-error");
  } else {
    errorEl.textContent = "";
    group.classList.remove("has-error");
  }
}

function clearFieldError(inputEl) {
  const group = inputEl.closest(".form-group");
  if (!group) return;
  group.classList.remove("has-error");
  const errorEl = group.querySelector(".error-msg");
  if (errorEl) errorEl.textContent = "";
}


/* ------------------------------------------------------------
   Bootstrap: wait for the DOM, then start everything.
------------------------------------------------------------ */
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}

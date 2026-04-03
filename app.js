import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getAnalytics, isSupported as analyticsSupported } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-analytics.js";
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { doc, getDoc, getFirestore, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBQn5lm6_mcVWQPfOf_d1Lz1oD_b3SaCGU",
  authDomain: "basketball-assistance.firebaseapp.com",
  projectId: "basketball-assistance",
  storageBucket: "basketball-assistance.firebasestorage.app",
  messagingSenderId: "799591492909",
  appId: "1:799591492909:web:6ecc00460a0d968f6fb7a4",
  measurementId: "G-JJ4R95LGKW"
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);

analyticsSupported()
  .then((supported) => {
    if (supported) {
      getAnalytics(firebaseApp);
    }
  })
  .catch(() => {});

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
];

const POSITIONS = ["PG", "SG", "SF", "PF", "C"];
const GOALS = ["Finishing", "3-Point Shooting", "Midrange Shooting", "Ball Handling"];
const TOTAL_STEPS = 5;

const refs = {
  stateLabel: document.getElementById("state-label"),
  logoutBtn: document.getElementById("logout-btn"),

  authView: document.getElementById("auth-view"),
  authForm: document.getElementById("auth-form"),
  authEmail: document.getElementById("auth-email"),
  authPassword: document.getElementById("auth-password"),
  authSubmit: document.getElementById("auth-submit"),
  authFeedback: document.getElementById("auth-feedback"),
  authModeButtons: Array.from(document.querySelectorAll("[data-auth-mode]")),

  onboardingView: document.getElementById("onboarding-view"),
  onboardingForm: document.getElementById("onboarding-form"),
  stepMeta: document.getElementById("step-meta"),
  progressFill: document.getElementById("progress-fill"),
  stepContent: document.getElementById("step-content"),
  onboardingFeedback: document.getElementById("onboarding-feedback"),
  prevStepBtn: document.getElementById("prev-step-btn"),
  nextStepBtn: document.getElementById("next-step-btn"),

  coachView: document.getElementById("coach-view"),
  editProfileBtn: document.getElementById("edit-profile-btn"),
  profilePills: document.getElementById("profile-pills"),
  chatMessages: document.getElementById("chat-messages"),
  chatForm: document.getElementById("chat-form"),
  chatInput: document.getElementById("chat-input"),
  chatSendBtn: document.getElementById("chat-send-btn")
};

const state = {
  authMode: "signup",
  currentUser: null,
  profileDoc: null,
  step: 0,
  onboarding: createEmptyOnboarding(),
  chat: []
};

function createEmptyOnboarding() {
  return {
    birthMonth: "",
    birthYear: "",
    height: "",
    positions: [],
    team: "",
    goals: []
  };
}

function text(value) {
  return String(value || "").trim();
}

function escapeHtml(value) {
  return text(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function setAuthFeedback(message, success = false) {
  refs.authFeedback.textContent = message;
  refs.authFeedback.classList.toggle("success", success);
}

function setOnboardingFeedback(message, success = false) {
  refs.onboardingFeedback.textContent = message;
  refs.onboardingFeedback.classList.toggle("success", success);
}

function setAuthMode(mode) {
  state.authMode = mode === "login" ? "login" : "signup";
  refs.authModeButtons.forEach((button) => {
    const isActive = button.dataset.authMode === state.authMode;
    button.classList.toggle("active", isActive);
  });

  refs.authSubmit.textContent = state.authMode === "signup" ? "Create Account" : "Log In";
  refs.authPassword.setAttribute("autocomplete", state.authMode === "signup" ? "new-password" : "current-password");
  setAuthFeedback("");
}

function showView(viewName) {
  const views = {
    auth: refs.authView,
    onboarding: refs.onboardingView,
    coach: refs.coachView
  };

  Object.entries(views).forEach(([key, view]) => {
    view.classList.toggle("hidden", key !== viewName);
  });

  if (viewName === "auth") {
    refs.stateLabel.textContent = "Account";
    refs.logoutBtn.classList.add("hidden");
  } else if (viewName === "onboarding") {
    refs.stateLabel.textContent = "Player Setup";
    refs.logoutBtn.classList.remove("hidden");
  } else {
    refs.stateLabel.textContent = "Coach";
    refs.logoutBtn.classList.remove("hidden");
  }
}

function updateProgress() {
  refs.stepMeta.textContent = `Step ${state.step + 1} of ${TOTAL_STEPS}`;
  refs.progressFill.style.width = `${((state.step + 1) / TOTAL_STEPS) * 100}%`;
  refs.prevStepBtn.classList.toggle("hidden", state.step === 0);
  refs.nextStepBtn.textContent = state.step === TOTAL_STEPS - 1 ? "Finish Setup" : "Next";
}

function renderOnboardingStep() {
  updateProgress();
  setOnboardingFeedback("");

  if (state.step === 0) {
    refs.stepContent.innerHTML = `
      <h3 class="step-title">When were you born?</h3>
      <p class="step-text">Enter birth month and year.</p>
      <div class="field-row">
        <label class="field">
          <span>Birth month</span>
          <select id="birth-month" required>
            <option value="">Select month</option>
            ${MONTHS.map((month) => `<option value="${month}" ${state.onboarding.birthMonth === month ? "selected" : ""}>${month}</option>`).join("")}
          </select>
        </label>
        <label class="field">
          <span>Birth year</span>
          <input
            id="birth-year"
            type="number"
            inputmode="numeric"
            min="1950"
            max="${new Date().getFullYear()}"
            placeholder="2009"
            value="${escapeHtml(state.onboarding.birthYear)}"
            required
          />
        </label>
      </div>
    `;
    return;
  }

  if (state.step === 1) {
    refs.stepContent.innerHTML = `
      <h3 class="step-title">What is your height?</h3>
      <p class="step-text">Example: 6'2" or 188 cm.</p>
      <label class="field">
        <span>Height</span>
        <input id="height" type="text" placeholder="6'2&quot; or 188 cm" value="${escapeHtml(state.onboarding.height)}" required />
      </label>
    `;
    return;
  }

  if (state.step === 2) {
    refs.stepContent.innerHTML = `
      <h3 class="step-title">What position do you play?</h3>
      <p class="step-text">You can pick more than one.</p>
      <div class="option-grid">
        ${POSITIONS.map((position) => {
          const active = state.onboarding.positions.includes(position);
          return `<button type="button" class="option-chip ${active ? "active" : ""}" data-position="${position}" aria-pressed="${active}">${position}</button>`;
        }).join("")}
      </div>
    `;
    return;
  }

  if (state.step === 3) {
    refs.stepContent.innerHTML = `
      <h3 class="step-title">What team do you play for?</h3>
      <p class="step-text">Write your team name.</p>
      <label class="field">
        <span>Team</span>
        <input id="team" type="text" placeholder="Example: Beirut Falcons U18" value="${escapeHtml(state.onboarding.team)}" required />
      </label>
    `;
    return;
  }

  refs.stepContent.innerHTML = `
    <h3 class="step-title">Pick your current goals</h3>
    <p class="step-text">Select one or more focus areas.</p>
    <div class="option-grid">
      ${GOALS.map((goal) => {
        const active = state.onboarding.goals.includes(goal);
        return `<button type="button" class="option-chip ${active ? "active" : ""}" data-goal="${goal}" aria-pressed="${active}">${goal}</button>`;
      }).join("")}
    </div>
  `;
}

function updateOnboardingFromField(target) {
  if (target.id === "birth-month") {
    state.onboarding.birthMonth = text(target.value);
  }
  if (target.id === "birth-year") {
    state.onboarding.birthYear = text(target.value);
  }
  if (target.id === "height") {
    state.onboarding.height = text(target.value);
  }
  if (target.id === "team") {
    state.onboarding.team = text(target.value);
  }
}

function toggleOption(key, value) {
  const list = Array.isArray(state.onboarding[key]) ? [...state.onboarding[key]] : [];
  const exists = list.includes(value);
  state.onboarding[key] = exists ? list.filter((item) => item !== value) : [...list, value];
}

function validateCurrentStep() {
  const currentYear = new Date().getFullYear();

  if (state.step === 0) {
    const year = Number(state.onboarding.birthYear);
    if (!state.onboarding.birthMonth) {
      return "Please choose your birth month.";
    }
    if (!Number.isInteger(year) || year < 1950 || year > currentYear) {
      return "Please enter a valid birth year.";
    }
  }

  if (state.step === 1 && !state.onboarding.height) {
    return "Please enter your height.";
  }

  if (state.step === 2 && state.onboarding.positions.length === 0) {
    return "Select at least one position.";
  }

  if (state.step === 3 && !state.onboarding.team) {
    return "Please enter your team.";
  }

  if (state.step === 4 && state.onboarding.goals.length === 0) {
    return "Select at least one goal.";
  }

  return "";
}

async function saveProfile() {
  if (!state.currentUser) {
    return;
  }

  refs.nextStepBtn.disabled = true;
  refs.prevStepBtn.disabled = true;
  setOnboardingFeedback("Saving profile...", true);

  const docRef = doc(db, "players", state.currentUser.uid);
  const payload = {
    email: state.currentUser.email || "",
    birthMonth: state.onboarding.birthMonth,
    birthYear: Number(state.onboarding.birthYear),
    height: state.onboarding.height,
    positions: state.onboarding.positions,
    team: state.onboarding.team,
    goals: state.onboarding.goals,
    onboardingComplete: true,
    updatedAt: serverTimestamp(),
    createdAt: state.profileDoc && state.profileDoc.createdAt ? state.profileDoc.createdAt : serverTimestamp()
  };

  try {
    await setDoc(docRef, payload, { merge: true });
    state.profileDoc = {
      ...(state.profileDoc || {}),
      ...payload
    };
    setOnboardingFeedback("Profile saved.", true);
    showCoachRoom();
  } catch (error) {
    setOnboardingFeedback("Could not save profile. Check Firebase rules.");
  } finally {
    refs.nextStepBtn.disabled = false;
    refs.prevStepBtn.disabled = false;
  }
}

function renderProfilePills() {
  const items = [
    `Birth: ${state.onboarding.birthMonth} ${state.onboarding.birthYear}`,
    `Height: ${state.onboarding.height}`,
    `Positions: ${state.onboarding.positions.join(", ")}`,
    `Team: ${state.onboarding.team}`,
    `Goals: ${state.onboarding.goals.join(", ")}`
  ];

  refs.profilePills.innerHTML = items.map((item) => `<span class="pill">${escapeHtml(item)}</span>`).join("");
}

function addChatMessage(role, content) {
  state.chat.push({ role, content });
  if (state.chat.length > 40) {
    state.chat = state.chat.slice(-40);
  }
  renderChatMessages();
}

function renderChatMessages() {
  refs.chatMessages.innerHTML = "";
  state.chat.forEach((message) => {
    const bubble = document.createElement("article");
    bubble.className = `chat-bubble ${message.role === "user" ? "user" : "coach"}`;
    bubble.textContent = message.content;
    refs.chatMessages.appendChild(bubble);
  });
  refs.chatMessages.scrollTop = refs.chatMessages.scrollHeight;
}

function inferFocus(prompt) {
  const source = prompt.toLowerCase();
  const focus = [];

  if (source.includes("finish") || source.includes("layup") || source.includes("left")) {
    focus.push("Finishing");
  }
  if (source.includes("3") || source.includes("three") || source.includes("shoot")) {
    focus.push("3-Point Shooting");
  }
  if (source.includes("mid") || source.includes("pull up")) {
    focus.push("Midrange Shooting");
  }
  if (source.includes("handle") || source.includes("drib") || source.includes("turnover")) {
    focus.push("Ball Handling");
  }

  state.onboarding.goals.forEach((goal) => {
    if (!focus.includes(goal)) {
      focus.push(goal);
    }
  });

  if (!focus.length) {
    focus.push("Ball Handling", "Finishing");
  }

  return focus.slice(0, 2);
}

function buildCoachReply(prompt) {
  const focus = inferFocus(prompt);
  const currentYear = new Date().getFullYear();
  const age = currentYear - Number(state.onboarding.birthYear || currentYear - 16);
  const duration = age <= 15 ? 60 : 75;

  return [
    "Direct Plan",
    `Player profile loaded for ${state.onboarding.positions.join("/") || "multi-position"} on ${state.onboarding.team}.`,
    "",
    "Today Session",
    `1. ${focus[0]} (20m): game-speed reps, track makes and misses.`,
    `2. ${focus[1]} (15m): pressure reps with time and score constraints.`,
    "3. Competitive drill block (15m): score target and consequence for misses.",
    "4. Decision-making (10m): read the defender before every move.",
    `${duration > 60 ? "5. Conditioning (15m): sprint ladder + recovery breathing." : "5. Conditioning (10m): sprint ladder + recovery breathing."}`,
    "",
    "Recovery",
    "Hydrate right after training, then protein + carbs meal within 45 minutes.",
    "",
    "Mindset",
    "Train with game pace and discipline. Every rep must have intent."
  ].join("\n");
}

function autoResizeChatInput() {
  refs.chatInput.style.height = "auto";
  refs.chatInput.style.height = `${Math.min(refs.chatInput.scrollHeight, 200)}px`;
}

async function handleChatSubmit(event) {
  event.preventDefault();
  const prompt = text(refs.chatInput.value);
  if (!prompt) {
    return;
  }

  refs.chatSendBtn.disabled = true;
  addChatMessage("user", prompt);
  addChatMessage("coach", "Building your plan...");

  await new Promise((resolve) => setTimeout(resolve, 260));
  const reply = buildCoachReply(prompt);
  state.chat[state.chat.length - 1] = { role: "coach", content: reply };
  renderChatMessages();

  refs.chatInput.value = "";
  autoResizeChatInput();
  refs.chatSendBtn.disabled = false;
  refs.chatInput.focus();
}

function showCoachRoom() {
  showView("coach");
  renderProfilePills();

  state.chat = [
    {
      role: "coach",
      content:
        "Your profile is ready. Send your weakness, training schedule, or today goal and I will give a direct basketball plan."
    }
  ];
  renderChatMessages();
}

function getFirstIncompleteStep() {
  if (!state.onboarding.birthMonth || !state.onboarding.birthYear) {
    return 0;
  }
  if (!state.onboarding.height) {
    return 1;
  }
  if (!state.onboarding.positions.length) {
    return 2;
  }
  if (!state.onboarding.team) {
    return 3;
  }
  if (!state.onboarding.goals.length) {
    return 4;
  }
  return 0;
}

function hydrateOnboarding(profile) {
  return {
    birthMonth: text(profile.birthMonth),
    birthYear: text(profile.birthYear),
    height: text(profile.height),
    positions: Array.isArray(profile.positions) ? profile.positions : [],
    team: text(profile.team),
    goals: Array.isArray(profile.goals) ? profile.goals : []
  };
}

async function routeSignedInUser(user) {
  state.currentUser = user;
  refs.logoutBtn.classList.remove("hidden");

  try {
    const profileSnap = await getDoc(doc(db, "players", user.uid));

    if (profileSnap.exists()) {
      state.profileDoc = profileSnap.data();
      state.onboarding = hydrateOnboarding(state.profileDoc);
    } else {
      state.profileDoc = null;
      state.onboarding = createEmptyOnboarding();
    }

    if (state.profileDoc && state.profileDoc.onboardingComplete) {
      showCoachRoom();
      return;
    }

    state.step = getFirstIncompleteStep();
    renderOnboardingStep();
    showView("onboarding");
  } catch (error) {
    showView("onboarding");
    setOnboardingFeedback("Could not load profile. Check Firebase setup.");
    renderOnboardingStep();
  }
}

function resetToAuth() {
  state.currentUser = null;
  state.profileDoc = null;
  state.step = 0;
  state.onboarding = createEmptyOnboarding();
  state.chat = [];
  refs.authForm.reset();
  setAuthFeedback("");
  setOnboardingFeedback("");
  showView("auth");
}

function mapAuthError(error) {
  const code = text(error && error.code);
  if (code.includes("auth/email-already-in-use")) {
    return "This email is already in use.";
  }
  if (code.includes("auth/invalid-email")) {
    return "Invalid email format.";
  }
  if (code.includes("auth/weak-password")) {
    return "Password must be at least 6 characters.";
  }
  if (code.includes("auth/invalid-credential") || code.includes("auth/wrong-password") || code.includes("auth/user-not-found")) {
    return "Email or password is incorrect.";
  }
  return "Authentication failed. Check your Firebase project settings.";
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  const email = text(refs.authEmail.value).toLowerCase();
  const password = text(refs.authPassword.value);

  if (!email || !password) {
    setAuthFeedback("Email and password are required.");
    return;
  }

  refs.authSubmit.disabled = true;
  setAuthFeedback(state.authMode === "signup" ? "Creating account..." : "Logging in...", true);

  try {
    if (state.authMode === "signup") {
      await createUserWithEmailAndPassword(auth, email, password);
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
    setAuthFeedback("Success.", true);
  } catch (error) {
    setAuthFeedback(mapAuthError(error));
  } finally {
    refs.authSubmit.disabled = false;
  }
}

function bindEvents() {
  refs.authModeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      setAuthMode(button.dataset.authMode);
    });
  });

  refs.authForm.addEventListener("submit", handleAuthSubmit);

  refs.onboardingForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const errorMessage = validateCurrentStep();
    if (errorMessage) {
      setOnboardingFeedback(errorMessage);
      return;
    }

    setOnboardingFeedback("");
    if (state.step === TOTAL_STEPS - 1) {
      await saveProfile();
      return;
    }

    state.step += 1;
    renderOnboardingStep();
  });

  refs.prevStepBtn.addEventListener("click", () => {
    if (state.step > 0) {
      state.step -= 1;
      renderOnboardingStep();
    }
  });

  refs.stepContent.addEventListener("input", (event) => {
    updateOnboardingFromField(event.target);
  });

  refs.stepContent.addEventListener("change", (event) => {
    updateOnboardingFromField(event.target);
  });

  refs.stepContent.addEventListener("click", (event) => {
    const positionButton = event.target.closest("[data-position]");
    if (positionButton) {
      toggleOption("positions", positionButton.dataset.position);
      renderOnboardingStep();
      return;
    }

    const goalButton = event.target.closest("[data-goal]");
    if (goalButton) {
      toggleOption("goals", goalButton.dataset.goal);
      renderOnboardingStep();
    }
  });

  refs.logoutBtn.addEventListener("click", async () => {
    await signOut(auth);
  });

  refs.editProfileBtn.addEventListener("click", () => {
    state.step = 0;
    renderOnboardingStep();
    showView("onboarding");
  });

  refs.chatForm.addEventListener("submit", handleChatSubmit);

  refs.chatInput.addEventListener("input", autoResizeChatInput);
  refs.chatInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      refs.chatForm.requestSubmit();
    }
  });
}

function init() {
  bindEvents();
  setAuthMode("signup");
  showView("auth");
  autoResizeChatInput();

  onAuthStateChanged(auth, async (user) => {
    if (!user) {
      resetToAuth();
      return;
    }

    await routeSignedInUser(user);
  });
}

init();

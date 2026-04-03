const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");
const messages = document.getElementById("messages");
const sendButton = document.getElementById("send-button");
const sendIcon = sendButton.querySelector(".send-icon");
const liveStatus = document.getElementById("live-status");
let chatHistory = [];
const transcript = [
  {
    role: "assistant",
    content:
      "Share your basketball weaknesses, training schedule, and goals. I will give direct coaching plans with no extra questions."
  }
];
let isSending = false;

function text(value) {
  return String(value || "").trim();
}

function autoResizeInput() {
  chatInput.style.height = "auto";
  chatInput.style.height = `${Math.min(chatInput.scrollHeight, 220)}px`;
}

function buildMessageEl(message) {
  const item = document.createElement("article");
  item.className = `message message-${message.role}`;

  const label = document.createElement("p");
  label.className = "message-role";
  label.textContent = message.role === "assistant" ? "Coach" : "You";
  item.appendChild(label);

  const body = document.createElement("p");
  body.className = "message-body";
  body.textContent = message.content;
  item.appendChild(body);

  return item;
}

function renderMessages() {
  messages.innerHTML = "";
  transcript.forEach((message) => {
    messages.appendChild(buildMessageEl(message));
  });
  messages.scrollTop = messages.scrollHeight;
}

function setBusyState(busy) {
  isSending = busy;
  sendButton.disabled = busy;
  sendIcon.textContent = busy ? "..." : "↑";
}

function setLiveStatus(message) {
  liveStatus.textContent = message;
}

function inferFocus(promptText) {
  const textValue = promptText.toLowerCase();
  const focus = [];

  if (textValue.includes("shoot") || textValue.includes("jumper") || textValue.includes("3")) {
    focus.push("Shooting mechanics and shot quality");
  }
  if (textValue.includes("handle") || textValue.includes("drib") || textValue.includes("turnover")) {
    focus.push("Ball handling and decision making");
  }
  if (textValue.includes("finish") || textValue.includes("layup") || textValue.includes("left hand")) {
    focus.push("Finishing through contact with both hands");
  }
  if (textValue.includes("defen") || textValue.includes("closeout") || textValue.includes("screen")) {
    focus.push("Defensive footwork and positioning");
  }
  if (textValue.includes("speed") || textValue.includes("conditioning") || textValue.includes("vertical")) {
    focus.push("Conditioning and athletic explosiveness");
  }

  if (!focus.length) {
    focus.push("Balanced all-around skill development");
  }

  if (focus.length === 1) {
    focus.push("Decision making under pressure");
  }

  return focus.slice(0, 2);
}

function estimateTrainingDays(textValue) {
  const normalized = text(textValue).toLowerCase();
  const match = normalized.match(/(\d+)/);
  if (match) {
    const days = Number(match[1]);
    if (Number.isFinite(days) && days >= 1 && days <= 7) {
      return days;
    }
  }

  if (normalized.includes("daily") || normalized.includes("every day")) {
    return 7;
  }

  return 4;
}

function buildLocalDemoReply(question) {
  const focus = inferFocus(question);
  const days = estimateTrainingDays(question);
  const minutes = days >= 5 ? 75 : days >= 3 ? 60 : 45;

  return [
    "Direct Answer",
    `Here is your ${minutes}-minute basketball plan based on your message.`,
    "",
    "Today Plan",
    `1. ${focus[0]} (20m): game-speed reps, track makes and mistakes.`,
    `2. ${focus[1]} (15m): read-and-react reps, no slow-motion practice.`,
    "3. Finishing block (15m): both sides, contact finishes, weak-hand priority.",
    "4. Competitive block (10m): score targets and consequence for misses.",
    `${minutes > 60 ? "5. Conditioning (15m): sprint repeats + recovery breathing." : "5. Conditioning (10m): sprint repeats + recovery breathing."}`,
    "",
    "Weekly Structure",
    `${days} training days, 1 light form day, 1 full recovery day.`,
    "",
    "Recovery Tip",
    "Hydrate, eat protein + carbs within 30 minutes, then 8 minutes mobility.",
    "",
    "Mindset Cue",
    "Train each rep at game pace and log your numbers every session.",
    "",
    "Tracking Rule",
    "Record makes, attempts, turnovers, and energy 1-10 after each workout."
  ].join("\n");
}

function applyAssistantReply(requestHistory, answer) {
  transcript[transcript.length - 1] = { role: "assistant", content: answer };
  chatHistory = [...requestHistory, { role: "assistant", content: answer }];
  if (chatHistory.length > 24) {
    chatHistory = chatHistory.slice(-24);
  }
  renderMessages();
}

async function sendPrompt() {
  if (isSending) {
    return;
  }

  const prompt = text(chatInput.value);
  if (!prompt) {
    return;
  }
  const requestHistory = [...chatHistory, { role: "user", content: prompt }];

  setBusyState(true);
  setLiveStatus("Generating plan");

  try {
    transcript.push({ role: "user", content: prompt });
    transcript.push({ role: "assistant", content: "Thinking..." });
    renderMessages();
    await new Promise((resolve) => setTimeout(resolve, 220));
    const answer = buildLocalDemoReply(prompt);
    applyAssistantReply(requestHistory, answer);

    chatInput.value = "";
    autoResizeInput();
    setLiveStatus("Plan ready");
  } catch (error) {
    applyAssistantReply(requestHistory, "Could not generate plan. Try again.");
    chatInput.value = "";
    autoResizeInput();
    setLiveStatus("Error");
  } finally {
    setBusyState(false);
  }
}

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await sendPrompt();
});

chatInput.addEventListener("keydown", async (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    await sendPrompt();
  }
});

chatInput.addEventListener("input", autoResizeInput);
autoResizeInput();
renderMessages();
chatInput.focus();

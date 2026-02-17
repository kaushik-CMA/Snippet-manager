import { log } from "./debug.js";

export function showToast(message, options = {}) {
  const container = document.getElementById("toast-container");
//   log(container);

  const toast = document.createElement("div");
  toast.className = "toast";

  const text = document.createElement("span");
  text.textContent = message;
  toast.appendChild(text);

  // optional action button
  if (options.actionLabel && options.onAction) {
    const btn = document.createElement("button");
    btn.textContent = options.actionLabel;
    btn.onclick = () => {
      options.onAction();
      container.removeChild(toast);
    };
    toast.appendChild(btn);
  }

  container.appendChild(toast);

  // auto remove
  setTimeout(() => {
    if (container.contains(toast)) {
      container.removeChild(toast);
    }
  }, options.duration || 3000);
}

const tooltipEl = document.getElementById("tooltip");

export function initTooltips() {
  document.addEventListener("mouseover", show);
  document.addEventListener("mouseout", hide);
  document.addEventListener("mousemove", move);
}

function show(e) {
  const el = e.target.closest("[data-shortcut]");
  if (!el) return;

  const label = el.dataset.label || "";
  const shortcut = el.dataset.shortcut;

  tooltipEl.textContent = label
    ? `${label}   ${shortcut}`
    : shortcut;

  tooltipEl.classList.remove("hidden");
}

function hide(e) {
  if (!e.target.closest("[data-shortcut]")) return;
  tooltipEl.classList.add("hidden");
}

function move(e) {
  if (tooltipEl.classList.contains("hidden")) return;

  tooltipEl.style.left = e.clientX + 14 + "px";
  tooltipEl.style.top = e.clientY + 14 + "px";
}
/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 * Copyright (c) 2026 Luca Mari
 */

(function initWatchDebuggerUiModule(globalScope, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
    return;
  }
  globalScope.STGraphXWatchDebuggerUi = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function createWatchDebuggerUiExports() {
  function createWatchDebuggerUiHelpers(options = {}) {
    const t = typeof options.t === "function" ? options.t : (key) => key;
    const watchDebuggerModal = options.watchDebuggerModal || null;
    const watchDebuggerSummary = options.watchDebuggerSummary || null;
    const watchBreakpointEnabledInput = options.watchBreakpointEnabledInput || null;
    const watchBreakpointList = options.watchBreakpointList || null;
    const watchBreakpointMode = options.watchBreakpointMode || null;
    const watchBreakpointAddBtn = options.watchBreakpointAddBtn || null;
    const watchBreakpointStatus = options.watchBreakpointStatus || null;
    const watchAddSelectedBtn = options.watchAddSelectedBtn || null;
    const watchDebuggerList = options.watchDebuggerList || null;
    const isEditingUiLocked = typeof options.isEditingUiLocked === "function" ? options.isEditingUiLocked : () => false;
    const getDebugConfig = typeof options.getDebugConfig === "function" ? options.getDebugConfig : () => ({ watches: [], breakpointEnabled: false, breakpointExpression: "" });
    const getSelectedWatchableNode = typeof options.getSelectedWatchableNode === "function" ? options.getSelectedWatchableNode : () => null;
    const validateBreakpointExpressionText = typeof options.validateBreakpointExpressionText === "function"
      ? options.validateBreakpointExpressionText
      : () => ({ ok: true, empty: true });
    const validateBreakpoints = options.validateBreakpoints || (() => ({ ok: true }));
    const getBreakpointLastResult = typeof options.getBreakpointLastResult === "function"
      ? options.getBreakpointLastResult
      : () => null;
    const formatNumberValue = typeof options.formatNumberValue === "function" ? options.formatNumberValue : (value) => String(value ?? "");
    const showExpressionStatus = typeof options.showExpressionStatus === "function" ? options.showExpressionStatus : () => {};
    const hideExpressionStatus = typeof options.hideExpressionStatus === "function" ? options.hideExpressionStatus : () => {};
    const localizeExpressionErrorMessage = typeof options.localizeExpressionErrorMessage === "function"
      ? options.localizeExpressionErrorMessage
      : (message) => String(message ?? "");
    const formatErrorReason = typeof options.formatErrorReason === "function"
      ? options.formatErrorReason
      : (reason) => String(reason ?? "");
    const getWatchEntries = typeof options.getWatchEntries === "function" ? options.getWatchEntries : () => [];
    const onRemoveWatch = typeof options.onRemoveWatch === "function" ? options.onRemoveWatch : () => {};

    function formatWatchValue(value, error = "") {
      if (String(error || "").trim()) {
        return t("text.valueError", { reason: formatErrorReason(error) });
      }
      if (value === null || value === undefined) {
        return "—";
      }
      try {
        return String(options.summarizeValue ? options.summarizeValue(value) : value);
      } catch (_err) {
        try {
          return String(value);
        } catch (_err2) {
          return "<?>";
        }
      }
    }

    watchBreakpointAddBtn?.addEventListener("click", () => {
      if (!isEditingUiLocked()) options.onAddBreakpoint?.();
    });
    watchBreakpointMode?.addEventListener("change", () => {
      if (!isEditingUiLocked()) options.onChangeBreakpointMode?.(watchBreakpointMode.value);
    });

    function renderBreakpointRows(debug) {
      if (!watchBreakpointList) return;
      if (watchBreakpointMode) {
        watchBreakpointMode.value = debug.breakpointMode;
        watchBreakpointMode.disabled = isEditingUiLocked();
      }
      if (watchBreakpointAddBtn) watchBreakpointAddBtn.disabled = isEditingUiLocked();
      // Preserve the caret while a draft is being entered. Committed changes
      // are rendered after focus leaves the list or its row count changes.
      if (watchBreakpointList.contains(document.activeElement)
        && watchBreakpointList.children.length === debug.breakpoints.length) {
        watchBreakpointList.querySelectorAll("input, button").forEach((control) => { control.disabled = isEditingUiLocked(); });
        return;
      }
      watchBreakpointList.innerHTML = "";
      debug.breakpoints.forEach((condition, index) => {
        const row = document.createElement("div");
        row.className = "watch-breakpoint-row";
        row.classList.toggle("inactive", !condition.enabled);
        row.classList.toggle("breakpoint-hit", Boolean(getBreakpointLastResult()?.hit && getBreakpointLastResult()?.matches?.includes(index)));
        const label = document.createElement("label");
        label.className = "menu-check compact-bool";
        const toggle = document.createElement("input");
        toggle.type = "checkbox";
        toggle.checked = condition.enabled;
        toggle.disabled = isEditingUiLocked();
        const title = document.createElement("span");
        title.textContent = t("watch.breakpointCondition", { index: index + 1 });
        label.append(toggle, title);
        const input = document.createElement("input");
        input.type = "text";
        input.spellcheck = false;
        input.value = condition.expression;
        input.disabled = isEditingUiLocked();
        input.setAttribute("aria-label", title.textContent);
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "small-btn";
        remove.textContent = t("action.remove");
        remove.setAttribute("aria-label", `${remove.textContent}: ${title.textContent}`);
        remove.disabled = isEditingUiLocked();
        const status = document.createElement("div");
        status.className = "expr-status hidden";
        const validateDraft = () => {
          if (!debug.breakpointEnabled || !toggle.checked) { hideExpressionStatus(status); return; }
          const validation = input.value.trim() ? validateBreakpointExpressionText(input.value)
            : { ok: false, message: t("watch.breakpointEmpty") };
          showExpressionStatus(status, validation.ok ? validation
            : { ...validation, message: localizeExpressionErrorMessage(validation.message || "") }, true);
        };
        let committedExpression = condition.expression;
        const commit = () => {
          if (!isEditingUiLocked() && input.value !== committedExpression) {
            committedExpression = input.value;
            options.onUpdateBreakpoint?.(index, { expression: input.value });
          }
        };
        input.addEventListener("input", validateDraft);
        input.addEventListener("change", commit);
        input.addEventListener("blur", commit);
        input.addEventListener("keydown", (event) => {
          if (event.key === "Enter") { event.preventDefault(); commit(); input.blur(); }
        });
        toggle.addEventListener("change", () => {
          if (isEditingUiLocked()) return;
          row.classList.toggle("inactive", !toggle.checked);
          options.onUpdateBreakpoint?.(index, { enabled: toggle.checked });
          validateDraft();
        });
        remove.addEventListener("click", () => {
          if (!isEditingUiLocked()) options.onRemoveBreakpoint?.(index);
        });
        row.append(label, input, remove, status);
        watchBreakpointList.appendChild(row);
        validateDraft();
      });
    }

    function renderWatchDebugger() {
      if (!watchDebuggerList || !watchDebuggerSummary || !watchBreakpointEnabledInput || !watchAddSelectedBtn) {
        return;
      }
      const debug = getDebugConfig();
      const selectedNode = getSelectedWatchableNode();
      const canAddSelected = Boolean(selectedNode && !debug.watches.includes(selectedNode.name) && !isEditingUiLocked());
      watchAddSelectedBtn.disabled = !canAddSelected;
      watchBreakpointEnabledInput.checked = Boolean(debug.breakpointEnabled);
      watchBreakpointEnabledInput.disabled = isEditingUiLocked();
      renderBreakpointRows(debug);
      watchDebuggerSummary.textContent = t("watch.summary", { count: debug.watches.length });

      const breakpointValidation = validateBreakpoints();
      if (watchBreakpointStatus) {
        if (debug.breakpointEnabled) {
          if (!breakpointValidation.ok) {
            showExpressionStatus(watchBreakpointStatus, { ok: false, message: t("watch.breakpointRowError", {
              index: breakpointValidation.index + 1,
              message: localizeExpressionErrorMessage(breakpointValidation.message || ""),
            }) }, false);
          } else if (getBreakpointLastResult()?.hit) {
            watchBreakpointStatus.classList.remove("invalid", "hidden");
            watchBreakpointStatus.textContent = t("watch.breakpointHitConditions", {
              conditions: (getBreakpointLastResult().matches || []).map((index) => index + 1).join(", "),
              time: formatNumberValue(Number(getBreakpointLastResult().time)),
            });
          } else {
            showExpressionStatus(watchBreakpointStatus, { ok: true }, true);
          }
        } else {
          hideExpressionStatus(watchBreakpointStatus);
        }
      }

      watchDebuggerList.innerHTML = "";
      if (debug.watches.length === 0) {
        const empty = document.createElement("div");
        empty.className = "empty-props";
        empty.textContent = t("watch.empty");
        watchDebuggerList.appendChild(empty);
        return;
      }

      getWatchEntries().forEach((entry) => {
        try {
          const item = document.createElement("div");
          item.className = "watch-item";
          const head = document.createElement("div");
          head.className = "watch-item-head";
          const title = document.createElement("strong");
          title.textContent = entry.name;
          const removeBtn = document.createElement("button");
          removeBtn.type = "button";
          removeBtn.className = "small-btn";
          removeBtn.textContent = t("action.remove");
          removeBtn.disabled = isEditingUiLocked();
          removeBtn.addEventListener("click", () => {
            onRemoveWatch(entry.name);
          });
          head.appendChild(title);
          head.appendChild(removeBtn);
          item.appendChild(head);

          const currentRow = document.createElement("div");
          currentRow.className = "watch-item-row";
          currentRow.textContent = `${t("watch.current")}: ${formatWatchValue(entry.currentValue, entry.currentError)}`;
          item.appendChild(currentRow);

          const previousRow = document.createElement("div");
          previousRow.className = "watch-item-row";
          previousRow.textContent = `${t("watch.previous")}: ${entry.previousSummary ?? "—"}`;
          item.appendChild(previousRow);

          if (entry.isState) {
            const nextRow = document.createElement("div");
            nextRow.className = "watch-item-row";
            nextRow.textContent = `${t("watch.next")}: ${formatWatchValue(entry.nextValue, entry.nextError)}`;
            item.appendChild(nextRow);
          }

          watchDebuggerList.appendChild(item);
        } catch (_err) {
          const item = document.createElement("div");
          item.className = "watch-item";
          item.textContent = `${entry?.name || "?"}: <?>`;
          watchDebuggerList.appendChild(item);
        }
      });
    }

    function openWatchDebugger() {
      if (!watchDebuggerModal) {
        return;
      }
      renderWatchDebugger();
      watchDebuggerModal.classList.remove("hidden");
    }

    function closeWatchDebugger() {
      if (!watchDebuggerModal) {
        return;
      }
      watchDebuggerModal.classList.add("hidden");
    }

    return {
      closeWatchDebugger,
      formatWatchValue,
      openWatchDebugger,
      renderWatchDebugger,
    };
  }

  return {
    createWatchDebuggerUiHelpers,
  };
});

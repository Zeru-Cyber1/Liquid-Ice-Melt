/**
 * Liquid Glass OTP Input Animation — Vanilla JavaScript
 * Handles 6-digit OTP entry, keyboard navigation, paste/autofill,
 * liquid melt & ripple animations, and demo code verification.
 */

(() => {
  "use strict";

  const DEMO_OTP = "123456";
  const OTP_LENGTH = 6;

  // DOM Elements
  const card = document.getElementById("verificationCard");
  const otpForm = document.getElementById("otpForm");
  const otpGrid = document.getElementById("otpGrid");
  const inputs = Array.from(document.querySelectorAll(".otp-input"));
  const slots = Array.from(document.querySelectorAll(".otp-slot"));
  const statusBanner = document.getElementById("statusBanner");
  const statusText = document.getElementById("statusText");
  const resetBtn = document.getElementById("resetBtn");
  const demoBtn = document.getElementById("demoBtn");

  // Motion preference & active timers
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let autoVerifyTimer = null;
  let demoTimers = [];

  /**
   * Returns whether the user prefers reduced motion.
   */
  function prefersReducedMotion() {
    return reducedMotionQuery.matches;
  }

  /**
   * Clears any scheduled auto-verify or cascading demo fill timers.
   */
  function clearPendingTimers() {
    if (autoVerifyTimer !== null) {
      window.clearTimeout(autoVerifyTimer);
      autoVerifyTimer = null;
    }
    demoTimers.forEach((id) => window.clearTimeout(id));
    demoTimers = [];
  }

  /**
   * Reads the current 6-digit string from all inputs.
   */
  function getEnteredCode() {
    return inputs.map((input) => input.value).join("");
  }

  /**
   * Updates the visual filled state of each slot and idle prompt count.
   */
  function syncSlotStates() {
    let filledCount = 0;
    inputs.forEach((input, index) => {
      const hasValue = input.value.length === 1;
      slots[index].classList.toggle("is-filled", hasValue);
      if (hasValue) filledCount += 1;
    });
    return filledCount;
  }

  /**
   * Updates the status banner message and semantic state class.
   * @param {"idle" | "success" | "error"} state
   * @param {string} message
   */
  function setStatus(state, message) {
    statusBanner.classList.remove("is-success", "is-error");
    card.classList.remove("is-success", "is-error");

    if (state === "success") {
      statusBanner.classList.add("is-success");
      card.classList.add("is-success");
    } else if (state === "error") {
      statusBanner.classList.add("is-error");
      card.classList.add("is-error");
    }

    statusText.textContent = message;
  }

  /**
   * Clears error highlights on slots without wiping user-entered digits.
   */
  function clearErrorHighlight() {
    slots.forEach((slot) => slot.classList.remove("is-error"));
    otpGrid.classList.remove("is-shaking");

    if (
      card.classList.contains("is-error") ||
      card.classList.contains("is-success")
    ) {
      const filledCount = syncSlotStates();
      const promptMessage =
        filledCount > 0 && filledCount < OTP_LENGTH
          ? `${filledCount} of ${OTP_LENGTH} digits entered`
          : "Enter 6 digits or paste your code";
      setStatus("idle", promptMessage);
    }
  }

  /**
   * Triggers the liquid melt animation on a specific OTP slot.
   * @param {number} index
   */
  function triggerMelt(index) {
    if (prefersReducedMotion()) return;
    const slot = slots[index];
    if (!slot) return;

    slot.classList.remove("is-melting");
    // Force reflow so rapid consecutive entries replay cleanly
    void slot.offsetWidth;
    slot.classList.add("is-melting");
  }

  /**
   * Spawns a liquid ripple inside an OTP slot at (clientX, clientY) or centered.
   * @param {number} index
   * @param {number} [clientX]
   * @param {number} [clientY]
   */
  function triggerRipple(index, clientX, clientY) {
    if (prefersReducedMotion()) return;
    const slot = slots[index];
    const rippleLayer = slot ? slot.querySelector(".otp-ripple-layer") : null;
    if (!slot || !rippleLayer) return;

    const rect = slot.getBoundingClientRect();
    const x =
      typeof clientX === "number" && clientX > 0
        ? clientX - rect.left
        : rect.width / 2;
    const y =
      typeof clientY === "number" && clientY > 0
        ? clientY - rect.top
        : rect.height / 2;

    const ripple = document.createElement("span");
    ripple.className = "otp-ripple";
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    rippleLayer.appendChild(ripple);

    ripple.addEventListener(
      "animationend",
      () => {
        ripple.remove();
      },
      { once: true }
    );
  }

  /**
   * Triggers the horizontal shake animation on the OTP grid.
   */
  function triggerShake() {
    if (prefersReducedMotion()) return;
    otpGrid.classList.remove("is-shaking");
    void otpGrid.offsetWidth;
    otpGrid.classList.add("is-shaking");
  }

  /**
   * Validates the currently entered 6-digit OTP code against DEMO_OTP.
   */
  function verifyCode() {
    clearPendingTimers();
    const code = getEnteredCode();

    if (code.length < OTP_LENGTH) {
      slots.forEach((slot, idx) => {
        if (!inputs[idx].value) {
          slot.classList.add("is-error");
        } else {
          slot.classList.remove("is-error");
        }
      });
      setStatus("error", "Please enter all 6 digits.");
      triggerShake();

      const firstEmpty = inputs.find((input) => input.value === "");
      if (firstEmpty) firstEmpty.focus();
      return;
    }

    if (code === DEMO_OTP) {
      slots.forEach((slot) => slot.classList.remove("is-error"));
      setStatus("success", "Verification Successful!");
    } else {
      slots.forEach((slot) => slot.classList.add("is-error"));
      setStatus("error", "Incorrect code — try again.");
      triggerShake();
    }
  }

  /**
   * Schedules verification shortly after the 6th digit settles its melt animation.
   */
  function scheduleAutoVerify() {
    clearPendingTimers();
    const delay = prefersReducedMotion() ? 0 : 140;
    autoVerifyTimer = window.setTimeout(() => {
      autoVerifyTimer = null;
      if (getEnteredCode().length === OTP_LENGTH) {
        verifyCode();
      }
    }, delay);
  }

  /**
   * Distributes a pasted or autofilled digit string across the OTP boxes.
   * @param {string} rawText
   * @param {number} startIndex
   */
  function fillDigitsFrom(rawText, startIndex) {
    const digits = rawText.replace(/\D/g, "");
    if (!digits) return;

    clearPendingTimers();
    clearErrorHighlight();

    // If user pastes a full 6-digit code into any box, fill cleanly from index 0
    const effectiveStart = digits.length >= OTP_LENGTH ? 0 : startIndex;
    let lastFilledIndex = effectiveStart;

    for (let offset = 0; offset < digits.length; offset += 1) {
      const targetIndex = effectiveStart + offset;
      if (targetIndex >= OTP_LENGTH) break;

      inputs[targetIndex].value = digits[offset];
      triggerMelt(targetIndex);
      triggerRipple(targetIndex);
      lastFilledIndex = targetIndex;
    }

    const filledCount = syncSlotStates();

    if (filledCount === OTP_LENGTH) {
      inputs[OTP_LENGTH - 1].focus();
      scheduleAutoVerify();
    } else {
      const nextIndex = Math.min(lastFilledIndex + 1, OTP_LENGTH - 1);
      inputs[nextIndex].focus();
      setStatus("idle", `${filledCount} of ${OTP_LENGTH} digits entered`);
    }
  }

  /**
   * Clears all inputs, resets visual states, and focuses the first box.
   */
  function resetAll() {
    clearPendingTimers();
    inputs.forEach((input, idx) => {
      input.value = "";
      slots[idx].classList.remove("is-filled", "is-error", "is-melting");
    });
    otpGrid.classList.remove("is-shaking");
    setStatus("idle", "Enter 6 digits or paste your code");
    inputs[0].focus();
    triggerRipple(0);
  }

  /**
   * Autofills the demo code 123456 with a cascading liquid melt effect.
   */
  function autofillDemoCode() {
    resetAll();

    if (prefersReducedMotion()) {
      DEMO_OTP.split("").forEach((digit, idx) => {
        inputs[idx].value = digit;
      });
      syncSlotStates();
      inputs[OTP_LENGTH - 1].focus();
      verifyCode();
      return;
    }

    DEMO_OTP.split("").forEach((digit, idx) => {
      const timerId = window.setTimeout(() => {
        inputs[idx].value = digit;
        inputs[idx].focus();
        triggerMelt(idx);
        triggerRipple(idx);
        syncSlotStates();
        setStatus("idle", `${idx + 1} of ${OTP_LENGTH} digits entered`);

        if (idx === OTP_LENGTH - 1) {
          scheduleAutoVerify();
        }
      }, idx * 75);

      demoTimers.push(timerId);
    });
  }

  // ------------------------------------------------------------------------
  // Event Listeners on OTP Inputs
  // ------------------------------------------------------------------------
  inputs.forEach((input, index) => {
    // Visual focus highlight
    input.addEventListener("focus", () => {
      slots[index].classList.add("is-focused");
      // Select existing character so typing replaces it effortlessly
      if (input.value) {
        window.requestAnimationFrame(() => input.select());
      }
    });

    input.addEventListener("blur", () => {
      slots[index].classList.remove("is-focused");
    });

    // Liquid ripple on pointer down / touch
    input.addEventListener("pointerdown", (event) => {
      triggerRipple(index, event.clientX, event.clientY);
    });

    // Clean up melt class when animation ends
    slots[index].addEventListener("animationend", (event) => {
      if (event.animationName === "liquidTileMelt") {
        slots[index].classList.remove("is-melting");
      }
    });

    // Reject non-numeric typed characters before insertion
    input.addEventListener("beforeinput", (event) => {
      if (
        event.inputType === "insertText" &&
        event.data &&
        !/^\d+$/.test(event.data)
      ) {
        event.preventDefault();
      }
    });

    // Handle digit input & mobile SMS autofill
    input.addEventListener("input", () => {
      const cleaned = input.value.replace(/\D/g, "");

      // Multi-digit autofill / mobile paste fallback
      if (cleaned.length > 1) {
        fillDigitsFrom(cleaned, index);
        return;
      }

      clearPendingTimers();
      clearErrorHighlight();

      input.value = cleaned;
      const filledCount = syncSlotStates();

      if (cleaned.length === 1) {
        triggerMelt(index);

        if (index < OTP_LENGTH - 1) {
          inputs[index + 1].focus();
        }
      }

      if (filledCount === OTP_LENGTH) {
        scheduleAutoVerify();
      } else if (filledCount > 0) {
        setStatus("idle", `${filledCount} of ${OTP_LENGTH} digits entered`);
      } else {
        setStatus("idle", "Enter 6 digits or paste your code");
      }
    });

    // Keyboard navigation, backspace & overwrite support
    input.addEventListener("keydown", (event) => {
      const { key } = event;

      if (key === "Backspace") {
        clearPendingTimers();
        clearErrorHighlight();

        if (input.value !== "") {
          input.value = "";
          const filledCount = syncSlotStates();
          setStatus(
            "idle",
            filledCount > 0
              ? `${filledCount} of ${OTP_LENGTH} digits entered`
              : "Enter 6 digits or paste your code"
          );
          event.preventDefault();
        } else if (index > 0) {
          inputs[index - 1].value = "";
          inputs[index - 1].focus();
          triggerRipple(index - 1);
          const filledCount = syncSlotStates();
          setStatus(
            "idle",
            filledCount > 0
              ? `${filledCount} of ${OTP_LENGTH} digits entered`
              : "Enter 6 digits or paste your code"
          );
          event.preventDefault();
        }
        return;
      }

      if (key === "Delete") {
        clearPendingTimers();
        clearErrorHighlight();
        input.value = "";
        const filledCount = syncSlotStates();
        setStatus(
          "idle",
          filledCount > 0
            ? `${filledCount} of ${OTP_LENGTH} digits entered`
            : "Enter 6 digits or paste your code"
        );
        event.preventDefault();
        return;
      }

      if (key === "ArrowLeft") {
        event.preventDefault();
        if (index > 0) {
          inputs[index - 1].focus();
          triggerRipple(index - 1);
        }
        return;
      }

      if (key === "ArrowRight") {
        event.preventDefault();
        if (index < OTP_LENGTH - 1) {
          inputs[index + 1].focus();
          triggerRipple(index + 1);
        }
        return;
      }

      if (key === "Home") {
        event.preventDefault();
        inputs[0].focus();
        triggerRipple(0);
        return;
      }

      if (key === "End") {
        event.preventDefault();
        inputs[OTP_LENGTH - 1].focus();
        triggerRipple(OTP_LENGTH - 1);
        return;
      }

      // Allow instant overwrite when a box already contains a digit
      if (/^\d$/.test(key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
        if (input.value !== "") {
          input.value = "";
        }
      }
    });

    // Multi-digit clipboard paste
    input.addEventListener("paste", (event) => {
      event.preventDefault();
      const pasted = event.clipboardData
        ? event.clipboardData.getData("text")
        : "";
      fillDigitsFrom(pasted, index);
    });
  });

  // Form submit (VERIFY button or Enter key)
  otpForm.addEventListener("submit", (event) => {
    event.preventDefault();
    verifyCode();
  });

  // Reset button
  resetBtn.addEventListener("click", () => {
    resetAll();
  });

  // Demo code autofill button
  demoBtn.addEventListener("click", () => {
    autofillDemoCode();
  });

  // Clean up shake class after animation completes
  otpGrid.addEventListener("animationend", (event) => {
    if (event.animationName === "horizontalShake") {
      otpGrid.classList.remove("is-shaking");
    }
  });

  // Focus first OTP input on initial load for immediate typing
  const focusFirstInput = () => {
    if (inputs[0]) {
      inputs[0].focus({ preventScroll: true });
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", focusFirstInput);
  } else {
    focusFirstInput();
  }
})();

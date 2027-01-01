// Plays one scenario on the page with ordinary DOM events, and draws the pointer that a screen capture leaves out.
(() => {
  const settle = (ms = 40) => new Promise((r) => setTimeout(r, ms));
  let queued = 0, go = null;
  const beat = async () => { if (queued > 0) queued--; else await new Promise((r) => { go = r; }); };
  const next = () => { if (go) { const g = go; go = null; g(); } else queued++; };
  // F8 plays the next step, so every step can be captured.
  addEventListener("keydown", (e) => { if (e.key !== "F8") return; e.preventDefault(); e.stopImmediatePropagation(); parent !== window ? parent.postMessage("next", "*") : next(); }, true);
  addEventListener("message", (e) => { if (e.source === parent && e.data === "next") next(); });
  for (const m of ["setPointerCapture", "releasePointerCapture"]) {
    const real = Element.prototype[m];
    Element.prototype[m] = function (id) { try { real.call(this, id); } catch {} };
  }
  const q = (s, root = document) => root.querySelector(s);
  const named = (s, t) => [...document.querySelectorAll(s)].find((e) => e.textContent.trim() === t);
  const cursor = document.createElement("div");
  cursor.innerHTML = '<svg width="26" height="30" viewBox="0 0 26 30"><path d="M3 2l0 22 6-5 4 9 4-2-4-9 8-1z" fill="#111" stroke="#fff" stroke-width="2"/></svg>';
  cursor.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;transform:translate(560px,560px)";
  const tag = document.createElement("div");
  tag.textContent = document.currentScript.dataset.label;
  tag.style.cssText = "position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:2147483646;pointer-events:none;font:600 17px system-ui,sans-serif;color:#fff;background:#111;border-radius:8px;padding:7px 14px";
  let at = [560, 560];
  const show = (x, y) => { at = [x, y]; cursor.style.transform = `translate(${x - 3}px,${y - 2}px)`; };
  const spot = (el, fx = 0.5, fy = 0.5) => { const r = el.getBoundingClientRect(); return [r.left + r.width * fx, r.top + r.height * fy]; };
  const fire = (el, Kind, type, extra = {}) => el.dispatchEvent(new Kind(type, { bubbles: true, cancelable: true, composed: true, clientX: at[0], clientY: at[1], pointerId: 1, isPrimary: true, pointerType: "mouse", ...extra }));
  async function glide(x, y, steps, onStep) {
    const [x0, y0] = at;
    for (let i = 1; i <= steps; i++) { await beat(); show(x0 + ((x - x0) * i) / steps, y0 + ((y - y0) * i) / steps); onStep?.(); }
  }
  async function click(el, button = 0) {
    await glide(...spot(el), 2); await beat();
    fire(el, PointerEvent, "pointerdown", { button, buttons: 1 }); fire(el, MouseEvent, "mousedown", { button });
    fire(el, PointerEvent, "pointerup", { button }); fire(el, MouseEvent, "mouseup", { button });
    if (button === 2) fire(el, MouseEvent, "contextmenu", { button }); else el.click();
    await settle(80);
  }
  async function press(el, from, to, steps) {
    await glide(...spot(el, ...from), 1); await beat();
    fire(el, PointerEvent, "pointerdown", { buttons: 1 });
    if (steps) await glide(...spot(el, ...to), steps, () => fire(el, PointerEvent, "pointermove", { buttons: 1 }));
    await beat(); fire(el, PointerEvent, "pointerup"); await settle();
  }
  async function retype(input, value) {
    input.focus(); input.select?.();
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    for (const n of [Math.ceil(value.length / 2), value.length]) { await beat(); set.call(input, value.slice(0, n)); fire(input, InputEvent, "input"); }
  }
  const key = (el, k) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, code: k, bubbles: true, cancelable: true }));
  const picker = async () => { await click(q('[aria-label="Pick color color"]')); return q('[role="dialog"] .cursor-crosshair'); };
  const row = (name) => [...document.querySelectorAll("button, [role=treeitem], [draggable]")].find((e) => e.textContent.trim() === name);
  async function scrub(value) {
    const input = q("#time"); await glide(...spot(input, 0.015 + value * 0.97), 1); await beat();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, String(value)); fire(input, InputEvent, "input"); await settle(60);
  }
  const seekAll = async (times) => {
    cursor.style.display = "none";
    for (const t of times) { await beat(); for (const p of document.querySelectorAll("hyperframes-player")) p.seek(t); q("#t").textContent = t.toFixed(2) + " s"; await settle(250); }
  };
  const scenes = {
    "device-frame": () => seekAll([0, 0.2, 0.4, 0.7, 1.5, 3]),
    "emoji-text": () => seekAll([0, 0.3, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.4, 2]),
    "notes-text": () => seekAll([2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.9]),
    async "capture-images"() {
      cursor.style.display = "none"; await beat();
      const list = window.eval(window.LISTING);
      q("#out").textContent = list.filter((a) => a.type === "Image").map((a) => a.url.replace(location.href.replace(/[^/]*$/, ""), "")).join("\n") || "(none)";
      q("#raw").textContent = JSON.stringify(list);
    },
    "short-hex": () => seekAll([0, 0.9, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2.2]),
    async "studio-auto-rotate"() {
      await scrub(0.25);
      await click(q('[aria-label="Auto-rotate along path"]')); await settle(500);
      await scrub(0.5); await scrub(0.75); await scrub(1);
      await click(q('[aria-label="Auto-rotate along path"]')); await settle(500);
      await scrub(0.75);
    },
    async "studio-motion-path-settings"() {
      await scrub(0.5); await scrub(1);
      const node = [...document.querySelectorAll("svg circle.pointer-events-auto")][1];
      await press(node, [0.5, 0.5], [0.5, -2.6], 3); await settle(600);
      await scrub(0.5); await scrub(1);
    },
    async "studio-color-picker-hue"() {
      const square = await picker();
      await press(square, [0.99, 0.02], [0.99, 1], 5);
      await press(square, [0.99, 0.99], [0.99, 0], 5);
    },
    async "studio-color-picker-transparent-fill"() {
      const square = await picker();
      await press(square, [0.7, 0.2], [0.7, 0.2], 0);
      const hex = q('[role="dialog"] input:not([type=range])');
      await click(hex); await retype(hex, "#FFCC00"); await beat(); hex.blur();
    },
    async "studio-export-special-folder-names"() {
      await click([...document.querySelectorAll("button")].filter((b) => /^Export/.test(b.textContent.trim())).at(-1));
      for (let i = 0; i < 8; i++) { await beat(); await settle(550); }
      await click(q('[aria-label^="Delete "]')); await click(named("button", "Delete?"));
    },
    async "studio-folder-rename-open-file"() {
      if (!row("intro.html")) await click(row("scenes"));
      await click(row("intro.html"));
      await click(row("scenes"), 2); await click(named('[role="menuitem"]', "Rename"));
      const input = document.activeElement.matches("input") ? document.activeElement : q("input");
      await retype(input, "parts"); await beat(); key(input, "Enter"); await settle(500);
      const editor = q(".cm-content"); const walk = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
      let node; while ((node = walk.nextNode()) && !node.data.includes("Welcome"));
      const range = document.createRange(); const i = node.data.indexOf("Welcome");
      range.setStart(node, i); range.setEnd(node, i + 7);
      const r = range.getBoundingClientRect(); await glide(r.left + r.width / 2, r.top + 10, 2);
      editor.focus(); getSelection().removeAllRanges(); getSelection().addRange(range); await beat();
      document.execCommand("insertText", false, "Hello"); await settle(600); await beat();
    },
    async "studio-timeline-drop-comment"() {
      const tile = q('[aria-label^="lake"]'); const dataTransfer = new DataTransfer();
      await glide(...spot(tile), 2); await beat();
      fire(tile, DragEvent, "dragstart", { dataTransfer });
      const lane = [...document.querySelectorAll(".frame")].at(-1).getBoundingClientRect();
      const over = (type) => { const el = document.elementFromPoint(...at); el && fire(el, DragEvent, type, { dataTransfer }); };
      await glide(lane.left + 420, lane.top + 110, 5, () => over("dragover"));
      await beat(); over("drop"); fire(tile, DragEvent, "dragend", { dataTransfer });
    },
    async "player-rate"() {
      const player = q("hyperframes-player");
      await click(player.shadowRoot.querySelector('button[aria-label*="lay" i], .hfp-play-btn, button'));
    },
  };
  const { scene } = document.currentScript.dataset;
  addEventListener("load", async () => {
    document.documentElement.append(tag, cursor); show(...at); if (q("#root")) q("#root").ariaHidden = "true"; await settle(500);
    try { await scenes[scene](); document.title += " (done)"; } catch (e) { document.title = "FAILED " + e.message; }
  });
})();

// Plays one scenario on the page with ordinary DOM events, and draws the pointer that a screen capture leaves out.
(() => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
  async function glide(x, y, ms, onStep) {
    const [x0, y0] = at; const n = Math.max(1, Math.round(ms / 40));
    for (let i = 1; i <= n; i++) { show(x0 + ((x - x0) * i) / n, y0 + ((y - y0) * i) / n); onStep?.(); await sleep(40); }
  }
  async function click(el, button = 0) {
    await glide(...spot(el), 900); await sleep(300);
    fire(el, PointerEvent, "pointerdown", { button, buttons: 1 }); fire(el, MouseEvent, "mousedown", { button });
    fire(el, PointerEvent, "pointerup", { button }); fire(el, MouseEvent, "mouseup", { button });
    if (button === 2) fire(el, MouseEvent, "contextmenu", { button }); else el.click();
    await sleep(900);
  }
  async function press(el, from, to, ms = 2500) {
    await glide(...spot(el, ...from), 900); await sleep(300);
    fire(el, PointerEvent, "pointerdown", { buttons: 1 });
    await glide(...spot(el, ...to), ms, () => fire(el, PointerEvent, "pointermove", { buttons: 1 }));
    fire(el, PointerEvent, "pointerup"); await sleep(1500);
  }
  async function retype(input, value) {
    input.focus(); input.select?.();
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    for (let i = 1; i <= value.length; i++) { set.call(input, value.slice(0, i)); fire(input, InputEvent, "input"); await sleep(130); }
    await sleep(500);
  }
  const key = (el, k) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, code: k, bubbles: true, cancelable: true }));
  const picker = async () => { await click(q('[aria-label="Pick color color"]')); return q('[role="dialog"] .cursor-crosshair'); };
  const row = (name) => [...document.querySelectorAll("button, [role=treeitem], [draggable]")].find((e) => e.textContent.trim() === name);
  const scenes = {
    async "studio-color-picker-hue"() {
      const square = await picker();
      await press(square, [0.99, 0.02], [0.99, 1]);
      await press(square, [0.99, 0.99], [0.99, 0]);
    },
    async "studio-color-picker-transparent-fill"() {
      const square = await picker();
      await press(square, [0.7, 0.2], [0.7, 0.2], 80);
      const hex = q('[role="dialog"] input:not([type=range])');
      await click(hex); await retype(hex, "#FFCC00"); hex.blur(); await sleep(1500);
    },
    async "studio-export-special-folder-names"() {
      await click([...document.querySelectorAll("button")].filter((b) => /^Export/.test(b.textContent.trim())).at(-1));
      await sleep(5500);
      await click(q('[aria-label^="Delete "]')); await click(named("button", "Delete?"));
    },
    async "studio-folder-rename-open-file"() {
      if (!row("intro.html")) await click(row("scenes"));
      await click(row("intro.html"));
      await click(row("scenes"), 2); await click(named('[role="menuitem"]', "Rename"));
      const input = document.activeElement.matches("input") ? document.activeElement : q("input");
      await retype(input, "parts"); key(input, "Enter"); await sleep(1500);
      const editor = q(".cm-content"); const walk = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
      let node; while ((node = walk.nextNode()) && !node.data.includes("Welcome"));
      const range = document.createRange(); const i = node.data.indexOf("Welcome");
      range.setStart(node, i); range.setEnd(node, i + 7);
      const r = range.getBoundingClientRect(); await glide(r.left + r.width / 2, r.top + 10, 900);
      editor.focus(); getSelection().removeAllRanges(); getSelection().addRange(range); await sleep(900);
      document.execCommand("insertText", false, "Hello"); await sleep(1500);
    },
    async "studio-timeline-drop-comment"() {
      const tile = q('[aria-label^="lake"]'); const dataTransfer = new DataTransfer();
      await glide(...spot(tile), 900); await sleep(300);
      fire(tile, DragEvent, "dragstart", { dataTransfer });
      const lane = [...document.querySelectorAll(".frame")].at(-1).getBoundingClientRect();
      const over = (type) => { const el = document.elementFromPoint(...at); el && fire(el, DragEvent, type, { dataTransfer }); };
      await glide(lane.left + 420, lane.top + 110, 2500, () => over("dragover"));
      await sleep(500); over("drop"); fire(tile, DragEvent, "dragend", { dataTransfer }); await sleep(1500);
    },
    async "player-rate"() {
      const player = q("hyperframes-player");
      await click(player.shadowRoot.querySelector('button[aria-label*="lay" i], .hfp-play-btn, button'));
    },
  };
  const { scene } = document.currentScript.dataset;
  addEventListener("load", async () => {
    document.body.append(tag, cursor); show(...at); await sleep(2500);
    try { await scenes[scene](); document.title += " (done)"; } catch (e) { document.title = "FAILED " + e.message; }
  });
})();

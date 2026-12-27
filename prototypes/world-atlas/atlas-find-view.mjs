import { element as el } from "/canvas.mjs";
import {allLimits} from '/reading-order.mjs';
import {worldTitle} from '/library-views.mjs';
function displayWorld(worlds, id) {
  const indexed = worlds.find(world => world.id === id)?.label;
  if (indexed && indexed !== id) return indexed;
  const canonical = worldTitle(id);
  if (canonical !== id) return canonical;
  return worlds.find(world => world.id === id)?.label || id;
}
function findRoute({ q = "", type = "all", world = "", page = 1 } = {}) {
  const p = new URLSearchParams();
  if (q) p.set("q", q);
  if (type !== "all") p.set("type", type);
  if (world) p.set("world", world);
  if (page > 1) p.set("page", String(page));
  return "#find" + (p.size ? "?" + p : "");
}
function findState() {
  const p = new URLSearchParams(location.hash.startsWith("#find?") ? location.hash.split("?")[1] : "");
  return { q: p.get("q") || "", type: p.get("type") || "all", world: p.get("world") || "", page: Number(p.get("page") || 1) };
}
/** The tool pages wear the front door's header: the way home, three places to start, and the tools in one menu. */
function calmHeader(header) {
  const nav = header.querySelector("nav"), title = header.querySelector("h1"), snapshot = header.querySelector("#atlas-snapshot");
  const home = el("a", title.textContent);
  home.href = "/";
  title.replaceChildren(home);
  const main = el("nav", null, "calm-nav"), tools = el("details", null, "calm-tools"), menu = el("div");
  main.setAttribute("aria-label", "Atlas");
  for (const [label, href] of [["Map", "/"], ["Worlds", "/worlds"], ["Turning points", "/trail"]]) {
    const a = el("a", label);
    a.href = href;
    main.append(a);
  }
  const desk = el("a", "Collection desk");
  desk.href = "/studio";
  menu.append(nav, desk);
  if (snapshot) menu.append(snapshot);
  tools.append(el("summary", "Atlas tools"), menu);
  main.append(tools);
  title.parentElement.after(main);
  // One press past the header, the world's views and the list of groups.
  const skip = el("a", "Skip to the page", "calm-skip");
  skip.href = "#main";
  skip.onclick = (e) => {
    e.preventDefault();
    const seen = [".desk[data-open] .desk-back", ".desk-bar input", "main h1", "main h2", "main"].map((q) => document.querySelector(q)).filter((node) => node?.checkVisibility());
    const to = seen[0];
    if (to.tabIndex < 0) to.tabIndex = -1;
    to.focus();
  };
  header.prepend(skip);
  const shut = (focus) => {
    tools.open = false;
    if (focus) tools.querySelector("summary").focus();
  };
  nav.addEventListener("click", () => shut());
  document.addEventListener("click", (e) => { if (!tools.contains(e.target)) shut(); });
  tools.addEventListener("keydown", (e) => { if (e.key === "Escape" && tools.open) shut(true); });
}
function mountFind(header) {
  const studio = location.pathname === "/studio";
  if (!studio) calmHeader(header);
  const form = el("form");
  form.className = "atlas-find-global";
  form.setAttribute("role", "search");
  form.setAttribute("aria-label", "Find across the Atlas");
  const label = el("label", "Find in Atlas");
  label.htmlFor = "atlas-find-input";
  const input = el("input");
  input.id = "atlas-find-input";
  input.type = "search";
  input.name = "q";
  input.maxLength = 160;
  input.placeholder = studio ? "People, places, rules, systems, game routes, cheats, ideas\u2026" : "Search every record";
  const submit = el("button", "Find");
  submit.type = "submit";
  form.append(label, input, submit);
  header.append(form);
  let edited = false;
  input.addEventListener("input", () => { edited = true; });
  const sync = () => {
    if (!location.hash.startsWith("#find")) return;
    const query = findState().q;
    // Clear queues a hashchange. A real input event can arrive before it;
    // preserve that new draft rather than writing the queued empty query.
    if (!query && edited) return;
    input.value = query;
    edited = false;
  };
  window.addEventListener("hashchange", sync);
  sync();
  form.onsubmit = (e) => {
    e.preventDefault();
    const previous = location.hash.startsWith("#find") ? findState() : {};
    location.hash = findRoute({ ...previous, q: input.value.trim(), page: 1 });
  };
  return form;
}
const FIND_KINDS = [
  ["all", "Everything"], ["subjects", "People, places and things"], ["scenes", "Scenes"], ["rules", "World rules"],
  ["systems", "How systems compare"], ["routes", "Ways to play it"], ["cheats", "Cheats"], ["vision", "Goals for OOPS"], ["ideas", "Ideas"]
];
const SUBJECT = { people: "Person", places: "Place", creatures: "Creature", groups: "Group", items: "Object", documents: "Letter or book", money: "Price or measure", time: "Date or clock", abilities: "Power", order: "Law or custom", making: "Recipe", life: "Daily life" };
const inGame = (r) => r.playStatus && !/reading.only/i.test(r.playStatus) ? r.playStatus : null;
function findLink(text, route, className) {
  const a = el("a", text, className);
  a.href = route;
  return a;
}
async function atlasFindView({ main, limits = allLimits() }) {
  const state = findState(), shell = el("section", null, "find-page"), rail = el("nav", null, "find-kinds"), column = el("div", null, "find-column");
  rail.setAttribute("aria-label", "Kind of result");
  const heading = el("h1", state.q ? `\u201C${state.q}\u201D` : "Search every record"), status = el("p", null, "atlas-find-status");
  status.setAttribute("role", "status");
  status.textContent = state.q ? "Looking\u2026" : "People, places, scenes, rules, ideas and ways to play. Type a name in the box at the top.";
  const world = el("select"), worldLabel = el("label", "In "), content = el("div"), pager = el("nav", null, "atlas-find-pager");
  world.id = "atlas-find-world";
  world.setAttribute("aria-label", "Which world");
  world.disabled = true;
  worldLabel.className = "find-world";
  worldLabel.append(world);
  pager.setAttribute("aria-label", "More results");
  column.append(heading, status, worldLabel, content, pager);
  shell.append(rail, column);
  main.replaceChildren(shell);
  const kinds = (counts) => {
    rail.replaceChildren();
    for (const [id, label] of FIND_KINDS) {
      const n = id === "all" ? null : counts?.get(id);
      if (counts && state.type === "all" && id !== "all" && !n) continue;
      const a = findLink("", findRoute({ ...state, type: id, page: 1 }));
      a.append(el("span", label));
      if (n) a.append(el("small", n.toLocaleString()));
      if (id === state.type) a.setAttribute("aria-current", "true");
      rail.append(a);
    }
  };
  kinds();
  try {
    const response = await fetch("/atlas-find?" + new URLSearchParams({ ...state, page: String(state.page), ...(Object.keys(limits).length ? { read: JSON.stringify(limits) } : {}) }));
    if (!response.ok) throw Error("The search did not answer. Try again, or use fewer words.");
    const data = await response.json();
    if (!shell.isConnected) return;
    const all = el("option", "every world");
    all.value = "";
    world.replaceChildren(all);
    for (const w of data.worlds.map((w) => ({ id: w.id, label: displayWorld(data.worlds, w.id) })).sort((a, b) => a.label.localeCompare(b.label))) {
      const o = el("option", w.label);
      o.value = w.id;
      world.append(o);
    }
    world.value = state.world;
    world.disabled = false;
    world.onchange = () => { location.hash = findRoute({ ...state, world: world.value, page: 1 }); };
    if (!state.q) {
      const tries = el("p", "For example ", "find-try");
      for (const [i, q] of ["Klein", "Hogwarts", "potion", "time loop"].entries()) tries.append(i ? ", " : "", findLink(q, findRoute({ ...state, q })));
      content.append(tries);
      return;
    }
    const counts = new Map(data.groups.map((g) => [g.id, g.total]));
    if (state.type === "all") kinds(counts);
    const total = state.type === "all" ? data.total : counts.get(state.type) || 0;
    status.textContent = total === 1 ? "One match" : total.toLocaleString() + " matches";
    if (data.ahead) {
      const held = el("p", null, "atlas-find-ahead"), show = el("button", "Show them anyway");
      held.append((data.ahead === 1 ? "One " : data.ahead.toLocaleString() + " ") + (data.total ? "more " : "") + (data.ahead === 1 ? "is" : "are") + " past the chapter you have read to, or can\u2019t be placed in the story. ", show);
      show.type = "button";
      show.onclick = () => atlasFindView({ main, limits: {} });
      content.append(held);
    }
    if (!data.total && !data.ahead) {
      const none = el("div", null, "atlas-find-empty");
      none.append(el("p", "Nothing by that name. Try part of it, or another spelling."));
      if (state.type !== "all" || state.world) none.append(findLink("Look in everything, in every world", findRoute({ q: state.q })));
      content.append(none);
    }
    for (const group of data.groups) {
      if (!group.total || !group.rows.length) continue;
      const section = el("section", null, "atlas-find-group"), kindName = FIND_KINDS.find(([id]) => id === group.id)?.[1] || group.label;
      section.dataset.findGroup = group.id;
      if (state.type === "all") section.append(el("h2", kindName));
      for (const r of group.rows) {
        const article = el("article", null, "atlas-find-result"), stem = r.label.replace(/(?:\u2026|\.\.\.)$/, "").trim().toLocaleLowerCase();
        const same = r.summary && r.summary.toLocaleLowerCase().startsWith(stem), h = el("h3"), a = findLink(same ? r.summary : r.label, r.href);
        a.dataset.findResult = r.id;
        h.append(a);
        if (same || r.type === "ideas" || r.type === "rules" || r.label.length > 60) h.className = "is-sentence";
        const where = ["oops-ideas"].includes(r.world) ? null : displayWorld(data.worlds, r.world), kind = r.type === "subjects" ? SUBJECT[r.kind] || r.kind : r.type === "rules" && /interpret/i.test(r.kind + r.status) ? "Our reading" : null;
        article.append(h, el("p", [where, kind, r.alias ? "also called " + r.alias : null, inGame(r)].filter(Boolean).join(" \xB7 "), "atlas-find-meta"));
        if (!same && r.summary && !/^(?:person|place|item|creature|organization|deity|document|price|event)$/i.test(r.summary)) article.append(el("p", r.summary, "find-summary"));
        section.append(article);
      }
      if (state.type === "all" && group.total > group.rows.length) section.append(findLink(`All ${group.total.toLocaleString()} in ${kindName.toLocaleLowerCase()}`, findRoute({ ...state, type: group.id, page: 1 }), "find-all"));
      content.append(section);
    }
    const about = el("details", null, "find-about");
    about.append(el("summary", "What this search covers"), el("p", data.scope + " Notes that were kept back, or never indexed, are not here."));
    if (data.sourceScope?.unreadableReaderFiles) about.append(el("p", "Some reading files could not be opened, so a few results may be missing."));
    if (data.sourceScope?.playableRoutesUnavailable) about.append(el("p", "Ways to play could not be loaded just now."));
    content.append(about);
    if (data.pages > 1 && state.type !== "all") {
      for (const [label, page, disabled] of [["Earlier", state.page - 1, state.page <= 1], ["More results", state.page + 1, state.page >= data.pages]]) {
        const b = el("button", label);
        b.type = "button";
        b.disabled = disabled;
        b.onclick = () => { location.hash = findRoute({ ...state, page }); scrollTo(0, 0); };
        pager.append(b);
      }
      pager.append(el("span", `Page ${state.page} of ${data.pages}`));
    }
  } catch (error) {
    if (shell.isConnected) {
      status.textContent = error.message;
      const retry = el("button", "Search again");
      retry.type = "button";
      retry.onclick = () => atlasFindView({ main });
      content.append(retry);
    }
  }
}
export {
  atlasFindView,
  findRoute,
  findState,
  mountFind
};

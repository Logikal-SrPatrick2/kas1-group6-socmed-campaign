const listEl = document.getElementById("commentList");
const countEl = document.getElementById("commentCount");
const sortBtns = document.querySelectorAll("[data-sort]");
const fmt = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const HEART_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.2C1.2 8.6 3 5 6.4 5c2 0 3.6 1.1 4.4 2.6h.4C12 6.100 13.600 5 15.600 5 19 5 20.800 8.600 19.500 11.800 19.500 11.800 12 21 12 21z" stroke-linejoin="round"/></svg>';

let sort = "top";
let liked = new Set();
try { liked = new Set(JSON.parse(localStorage.getItem("likedComments") || "[]")); } catch (e) {}
const saveLiked = () => {
  try { localStorage.setItem("likedComments", JSON.stringify([...liked])); } catch (e) {}
};

function card(c) {
  const art = document.createElement("article");
  art.className = "comment";

  const body = document.createElement("div");
  body.className = "comment-body";
  const text = document.createElement("p");
  text.className = "comment-text";
  text.textContent = c.message; // textContent, so comments can never inject HTML
  const meta = document.createElement("p");
  meta.className = "comment-meta";
  meta.textContent = [fmt.format(new Date(c.created_at)), c.device, c.location]
    .filter(Boolean).join(" · ");
  body.append(text, meta);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "heart";
  btn.innerHTML = HEART_SVG + "<span></span>";
  const num = btn.querySelector("span");
  let count = c.hearts;
  const paint = () => {
    num.textContent = count;
    const on = liked.has(c.id);
    btn.setAttribute("aria-pressed", String(on));
    btn.setAttribute("aria-label", (on ? "Remove heart. " : "Heart this comment. ") + count + " hearts");
  };
  paint();

  btn.addEventListener("click", async () => {
    const delta = liked.has(c.id) ? -1 : 1;
    if (delta === 1) liked.add(c.id); else liked.delete(c.id);
    count = Math.max(0, count + delta);
    paint(); saveLiked();
    btn.disabled = true;
    try {
      count = await Comments.heart(c.id, delta);
    } catch (e) {
      console.error(e);
      if (delta === 1) liked.delete(c.id); else liked.add(c.id);
      count = Math.max(0, count - delta);
      saveLiked();
    }
    paint();
    btn.disabled = false;
  });

  art.append(body, btn);
  return art;
}

function message(text) {
  const p = document.createElement("p");
  p.className = "comment-empty";
  p.textContent = text;
  listEl.replaceChildren(p);
}

async function load() {
  message("Loading comments…");
  try {
    const rows = await Comments.list(sort);
    countEl.textContent = rows.length + (rows.length === 1 ? " comment" : " comments");
    if (!rows.length) return message("No comments yet. Be the first!");
    listEl.replaceChildren(...rows.map(card));
  } catch (e) {
    console.error(e);
    countEl.textContent = "";
    message("Couldn't load comments. Please try again later.");
  }
}

sortBtns.forEach((b) =>
  b.addEventListener("click", () => {
    sort = b.dataset.sort;
    sortBtns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    load();
  })
);

load();
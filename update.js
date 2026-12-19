(function () {
  if (location.protocol === "file:") return;

  var script = document.currentScript;
  var root = new URL(".", script.src);
  var versionUrl = new URL("version.json?ts=" + Date.now(), root);
  var shown = false;

  function showUpdate(remote) {
    if (shown || document.getElementById("dshUpdateOverlay")) return;
    shown = true;

    var overlay = document.createElement("div");
    overlay.id = "dshUpdateOverlay";

    var card = document.createElement("div");
    card.className = "dsh-update-card";
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-labelledby", "dshUpdateTitle");

    var icon = document.createElement("div");
    icon.className = "dsh-update-icon";
    icon.textContent = "↻";

    var title = document.createElement("h2");
    title.id = "dshUpdateTitle";
    title.textContent = "学习资料已更新";

    var desc = document.createElement("p");
    desc.textContent = "刷新后可查看新内容。正在答题时，可以稍后再刷新。";

    var actions = document.createElement("div");
    actions.className = "dsh-update-actions";

    var primary = document.createElement("button");
    primary.type = "button";
    primary.className = "dsh-update-primary btn primary";
    primary.textContent = "刷新页面";

    var secondary = document.createElement("button");
    secondary.type = "button";
    secondary.className = "dsh-update-secondary btn";
    secondary.textContent = "稍后";

    actions.appendChild(primary);
    actions.appendChild(secondary);
    card.appendChild(icon);
    card.appendChild(title);
    card.appendChild(desc);

    if (remote.notes) {
      var notes = document.createElement("p");
      notes.className = "dsh-update-notes";
      notes.textContent = remote.notes;
      card.appendChild(notes);
    }

    card.appendChild(actions);
    overlay.appendChild(card);

    var previousFocus = document.activeElement;
    var previousOverflow = document.body.style.overflow;
    function close() {
      document.body.style.overflow = previousOverflow;
      overlay.remove();
      previousFocus.focus();
    }

    primary.addEventListener("click", function () {
      var next = new URL(location.href);
      next.searchParams.set("v", remote.version || Date.now().toString());
      location.href = next.toString();
    });
    secondary.addEventListener("click", close);
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) close();
    });
    document.addEventListener("keydown", function onKey(e) {
      if (e.key === "Escape" && document.body.contains(overlay)) {
        close();
        document.removeEventListener("keydown", onKey);
      }
    });

    document.body.appendChild(overlay);
    document.body.style.overflow = "hidden";
    primary.focus();
  }

  function check() {
    if (shown) return;
    fetch(versionUrl, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (remote) {
        if (!remote || !remote.version) return;
        var local = document.documentElement.getAttribute("data-version");
        if (!local || local === remote.version) return;
        showUpdate(remote);
      })
      .catch(function () { /* 离线或 file:// 环境忽略 */ });
  }

  function start() {
    check();
    setTimeout(check, 1500);
    setInterval(check, 30000);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) setTimeout(check, 250);
    });
    window.addEventListener("pageshow", function (e) {
      setTimeout(check, 250);
    });
    window.addEventListener("focus", function () {
      setTimeout(check, 500);
    });
    window.addEventListener("online", check);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();

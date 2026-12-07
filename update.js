(function () {
  if (location.protocol === "file:") return;

  var script = document.currentScript;
  var root = new URL(".", script.src);
  var versionUrl = new URL("version.json?ts=" + Date.now(), root);
  var shown = false;

  var styleId = "dshUpdateStyle";
  if (!document.getElementById(styleId)) {
    var style = document.createElement("style");
    style.id = styleId;
    style.textContent =
      "#dshUpdateOverlay{position:fixed;inset:0;width:100vw;max-width:100vw;box-sizing:border-box;z-index:99999;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(8,13,16,.52);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);font:14px/1.6 system-ui,'Microsoft YaHei',sans-serif}" +
      "#dshUpdateOverlay *{box-sizing:border-box}" +
      ".dsh-update-card{width:min(390px,calc(100vw - 32px));max-height:calc(100vh - 36px);overflow:auto;background:#fffdf8;color:#1e242b;border:1px solid #e6ddd0;border-radius:18px;padding:22px 22px 18px;box-shadow:0 24px 80px rgba(0,0,0,.28);animation:dshUpdateIn .22s ease-out}" +
      "@keyframes dshUpdateIn{from{opacity:0;transform:translateY(12px) scale(.98)}to{opacity:1;transform:none}}" +
      ".dsh-update-icon{width:38px;height:38px;border-radius:11px;display:flex;align-items:center;justify-content:center;background:#f7ead9;color:#a9482f;font-size:20px;margin-bottom:12px}" +
      ".dsh-update-kicker{font-size:11px;letter-spacing:.14em;font-weight:800;color:#b4482f;text-transform:uppercase;margin-bottom:4px}" +
      ".dsh-update-card h2{margin:0 0 8px;font-size:21px;line-height:1.3;color:#1e242b;letter-spacing:-.01em}" +
      ".dsh-update-card p{margin:0 0 10px;color:#5d6670;font-size:13.5px;line-height:1.7}" +
      ".dsh-update-card p b{color:#1e242b}" +
      ".dsh-update-notes{padding:9px 11px;background:#f7f1e7;border-radius:9px;color:#6b5b49!important;font-size:12.5px!important}" +
      ".dsh-update-actions{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin-top:16px}" +
      ".dsh-update-primary{flex:1 1 180px;border:0;border-radius:10px;padding:10px 14px;background:#b4482f;color:#fff;font-weight:800;font-size:14px;cursor:pointer}" +
      ".dsh-update-primary:hover{background:#9f3b25}" +
      ".dsh-update-secondary{flex:0 0 auto;border:0;background:transparent;color:#7b8490;font-size:13px;cursor:pointer;padding:9px 8px}" +
      ".dsh-update-secondary:hover{color:#1e242b}" +
      "html[data-theme='dark'] #dshUpdateOverlay{background:rgba(0,0,0,.66)}" +
      "html[data-theme='dark'] .dsh-update-card{background:#182226;color:#e9e4da;border-color:#2b373c}" +
      "html[data-theme='dark'] .dsh-update-card h2{color:#e9e4da}" +
      "html[data-theme='dark'] .dsh-update-card p{color:#aab6b8}" +
      "html[data-theme='dark'] .dsh-update-card p b{color:#e9e4da}" +
      "html[data-theme='dark'] .dsh-update-icon{background:#263337;color:#e08a72}" +
      "html[data-theme='dark'] .dsh-update-kicker{color:#e08a72}" +
      "html[data-theme='dark'] .dsh-update-notes{background:#1f2b30;color:#b8c3c2!important}" +
      "html[data-theme='dark'] .dsh-update-primary{background:#e08a72;color:#101517}" +
      "html[data-theme='dark'] .dsh-update-secondary{color:#8d9a9c}" +
      "html[data-theme='dark'] .dsh-update-secondary:hover{color:#e9e4da}" +
      "@media(max-width:480px){.dsh-update-card{padding:18px}.dsh-update-card h2{font-size:19px}}" +
      "@media print{#dshUpdateOverlay{display:none!important}}";
    document.head.appendChild(style);
  }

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

    var kicker = document.createElement("div");
    kicker.className = "dsh-update-kicker";
    kicker.textContent = "资料更新";

    var title = document.createElement("h2");
    title.id = "dshUpdateTitle";
    title.textContent = "发现新版本";

    var desc = document.createElement("p");
    desc.appendChild(document.createTextNode("当前页面还是旧版。最新版本 "));
    var version = document.createElement("b");
    version.textContent = remote.version || "";
    desc.appendChild(version);
    if (remote.date) {
      desc.appendChild(document.createTextNode("（" + remote.date + "）"));
    }
    desc.appendChild(document.createTextNode("，更新后即可看到新内容。"));

    var actions = document.createElement("div");
    actions.className = "dsh-update-actions";

    var primary = document.createElement("button");
    primary.type = "button";
    primary.className = "dsh-update-primary";
    primary.textContent = "立即更新";

    var secondary = document.createElement("button");
    secondary.type = "button";
    secondary.className = "dsh-update-secondary";
    secondary.textContent = "稍后";

    actions.appendChild(primary);
    actions.appendChild(secondary);
    card.appendChild(icon);
    card.appendChild(kicker);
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

    var previousOverflow = document.body.style.overflow;
    function close() {
      document.body.style.overflow = previousOverflow;
      overlay.remove();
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

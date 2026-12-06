(function () {
  if (location.protocol === "file:") return;

  var script = document.currentScript;
  var root = new URL(".", script.src);
  var versionUrl = new URL("version.json?ts=" + Date.now(), root);
  var shown = false;

  function showBanner(remote) {
    if (shown) return;
    shown = true;
    var bar = document.createElement("div");
    bar.id = "updateBanner";
    bar.setAttribute("role", "status");
    bar.style.cssText = [
      "position:fixed", "left:16px", "right:16px", "bottom:16px", "z-index:9999",
      "max-width:760px", "margin:0 auto", "padding:12px 16px",
      "background:#1b3a4b", "color:#fff", "border-radius:12px",
      "box-shadow:0 12px 36px rgba(0,0,0,.25)", "font:14px/1.6 system-ui,'Microsoft YaHei',sans-serif",
      "display:flex", "gap:12px", "align-items:center", "flex-wrap:wrap"
    ].join(";");
    bar.innerHTML =
      '<span style="flex:1 1 320px">资料已更新到 <b>' + remote.version + "</b>" +
      (remote.date ? "（" + remote.date + "）" : "") +
      "，当前页面还是旧版。刷新后即可使用新内容。</span>" +
      '<button type="button" style="border:0;border-radius:999px;padding:7px 14px;background:#fff;color:#1b3a4b;font-weight:700;cursor:pointer">刷新</button>' +
      '<button type="button" aria-label="关闭" style="border:0;background:transparent;color:#fff;font-size:18px;cursor:pointer;line-height:1">×</button>';

    var buttons = bar.querySelectorAll("button");
    buttons[0].addEventListener("click", function () {
      var base = location.pathname + "?v=" + encodeURIComponent(remote.version);
      location.href = base + location.hash;
    });
    buttons[1].addEventListener("click", function () { bar.remove(); shown = false; });
    (document.body || document.documentElement).appendChild(bar);
  }

  function check() {
    if (shown) return;
    fetch(versionUrl, { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (remote) {
        if (!remote || !remote.version) return;
        var local = document.documentElement.getAttribute("data-version");
        if (!local || local === remote.version) return;
        showBanner(remote);
      })
      .catch(function () { /* 离线或 file:// 环境忽略 */ });
  }

  function start() {
    check();
    setInterval(check, 30000);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) check();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();

(function () {
  var KEY = "dsh-theme";
  var root = document.documentElement;
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  var queryTheme = null;
  try { queryTheme = new URLSearchParams(location.search).get("theme"); } catch (e) {}
  if (queryTheme !== "dark" && queryTheme !== "light") queryTheme = null;
  var initial = queryTheme || saved || (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  root.setAttribute("data-theme", initial);

  function label() {
    return root.getAttribute("data-theme") === "dark" ? "☀" : "☾";
  }
  function title() {
    return root.getAttribute("data-theme") === "dark" ? "切换到浅色模式" : "切换到深色模式";
  }

  function mount() {
    if (document.getElementById("themeToggle")) return;
    var btn = document.createElement("button");
    btn.id = "themeToggle";
    btn.className = "theme-toggle";
    btn.type = "button";
    btn.setAttribute("aria-label", title());
    btn.title = title();
    btn.textContent = label();

    var header = document.querySelector("header");
    var host = header ? (header.querySelector(".wrap, .topbar-inner") || header) : null;
    if (host) {
      var print = host.querySelector(".print-btn");
      if (print) host.insertBefore(btn, print);
      else host.appendChild(btn);
    } else {
      btn.style.position = "fixed";
      btn.style.right = "16px";
      btn.style.bottom = "16px";
      btn.style.zIndex = "9998";
      document.body.appendChild(btn);
    }

    if (window.matchMedia && window.matchMedia("(max-width: 720px)").matches) {
      btn.style.position = "fixed";
      btn.style.right = "12px";
      btn.style.top = "10px";
      btn.style.left = "auto";
      btn.style.bottom = "auto";
      btn.style.zIndex = "9998";
      document.body.appendChild(btn);
    }

    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem(KEY, next); } catch (e) {}
      btn.textContent = label();
      btn.title = title();
      btn.setAttribute("aria-label", title());
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }

  // 打印时临时恢复浅色，避免深色背景浪费墨水
  var printTheme = null;
  window.addEventListener("beforeprint", function () {
    printTheme = root.getAttribute("data-theme");
    if (printTheme === "dark") root.removeAttribute("data-theme");
  });
  window.addEventListener("afterprint", function () {
    if (printTheme === "dark") root.setAttribute("data-theme", "dark");
    printTheme = null;
  });
})();

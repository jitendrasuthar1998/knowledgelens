(function () {
  if (typeof window === "undefined" || window.__klWidgetLoaded) return;

  var scriptEl =
    document.currentScript || document.querySelector("script[data-bot]");
  if (!scriptEl) return;

  var botKey = scriptEl.getAttribute("data-bot");
  if (!botKey) {
    console.warn("[KnowledgeLens] Missing data-bot attribute on widget script.");
    return;
  }

  window.__klWidgetLoaded = true;

  var baseUrl = "";
  try {
    baseUrl = scriptEl.src ? new URL(scriptEl.src).origin : window.location.origin;
  } catch {
    baseUrl = window.location.origin;
  }

  var accentColor = scriptEl.getAttribute("data-color") || "#18181b";
  var isOpen = false;
  var iframeLoaded = false;

  var CHAT_ICON =
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>';
  var CLOSE_ICON =
    '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';

  // Floating launcher button
  var launcher = document.createElement("button");
  launcher.type = "button";
  launcher.setAttribute("aria-label", "Open KnowledgeLens chat assistant");
  launcher.innerHTML = CHAT_ICON;
  launcher.style.cssText = [
    "position:fixed",
    "bottom:20px",
    "right:20px",
    "width:54px",
    "height:54px",
    "border-radius:9999px",
    "border:none",
    "background:" + accentColor,
    "color:#ffffff",
    "display:flex",
    "align-items:center",
    "justify-content:center",
    "cursor:pointer",
    "box-shadow:0 10px 25px rgba(0,0,0,0.18)",
    "z-index:2147483000",
    "transition:transform 0.18s ease, opacity 0.18s ease",
  ].join(";");

  // Sandboxed iframe container
  var container = document.createElement("div");
  container.style.cssText = [
    "position:fixed",
    "bottom:86px",
    "right:20px",
    "width:380px",
    "max-width:calc(100vw - 24px)",
    "height:560px",
    "max-height:calc(100vh - 110px)",
    "border-radius:16px",
    "overflow:hidden",
    "background:#ffffff",
    "border:1px solid #e4e4e7",
    "box-shadow:0 20px 50px rgba(0,0,0,0.18)",
    "z-index:2147483000",
    "display:none",
  ].join(";");

  var iframe = document.createElement("iframe");
  iframe.title = "KnowledgeLens AI Assistant";
  iframe.style.cssText = "width:100%;height:100%;border:0;display:block;";
  container.appendChild(iframe);

  function applyResponsiveLayout() {
    if (window.innerWidth <= 480) {
      container.style.bottom = "0";
      container.style.right = "0";
      container.style.width = "100vw";
      container.style.maxWidth = "100vw";
      container.style.height = "100dvh";
      container.style.maxHeight = "100dvh";
      container.style.borderRadius = "0";
    } else {
      container.style.bottom = "86px";
      container.style.right = "20px";
      container.style.width = "380px";
      container.style.maxWidth = "calc(100vw - 24px)";
      container.style.height = "560px";
      container.style.maxHeight = "calc(100vh - 110px)";
      container.style.borderRadius = "16px";
    }
  }

  function setOpen(nextOpen) {
    isOpen = nextOpen;
    if (isOpen) {
      if (!iframeLoaded) {
        iframe.src =
          baseUrl +
          "/embed/" +
          encodeURIComponent(botKey) +
          "?originUrl=" +
          encodeURIComponent(window.location.href);
        iframeLoaded = true;
      }
      applyResponsiveLayout();
      container.style.display = "block";
      launcher.innerHTML = CLOSE_ICON;
      launcher.setAttribute("aria-label", "Close chat assistant");
    } else {
      container.style.display = "none";
      launcher.innerHTML = CHAT_ICON;
      launcher.setAttribute("aria-label", "Open KnowledgeLens chat assistant");
    }
  }

  launcher.addEventListener("click", function () {
    setOpen(!isOpen);
  });

  window.addEventListener("resize", function () {
    if (isOpen) applyResponsiveLayout();
  });

  window.addEventListener("message", function (event) {
    if (event.origin !== baseUrl) return;
    if (event.data && event.data.type === "kl-widget-close") {
      setOpen(false);
    }
  });

  function mount() {
    document.body.appendChild(container);
    document.body.appendChild(launcher);

    // Sync configured brand color and active status
    fetch(baseUrl + "/api/widget/" + encodeURIComponent(botKey))
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (data) {
        if (data && data.success && data.widget) {
          if (data.widget.primaryColor) {
            launcher.style.background = data.widget.primaryColor;
          }
          if (data.widget.isActive === false) {
            launcher.style.display = "none";
          }
        }
      })
      .catch(function () {
        // Keep default launcher color if offline
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})();

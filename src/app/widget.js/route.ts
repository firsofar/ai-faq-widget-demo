import { NextResponse } from "next/server";

export const dynamic = "force-static";

const WIDGET_LOADER_SCRIPT = `(function () {
  if (typeof window === "undefined" || window.__plumblineWidgetMounted) return;
  window.__plumblineWidgetMounted = true;

  var scriptEl = document.currentScript;
  if (!scriptEl) {
    var scripts = document.getElementsByTagName("script");
    for (var i = scripts.length - 1; i >= 0; i--) {
      if (scripts[i].src && scripts[i].src.indexOf("/widget.js") !== -1) {
        scriptEl = scripts[i];
        break;
      }
    }
  }

  var origin = window.location.origin;
  if (scriptEl && scriptEl.src) {
    try {
      origin = new URL(scriptEl.src, window.location.href).origin;
    } catch (_) {}
  }

  var greeting = (scriptEl && scriptEl.getAttribute("data-greeting")) || "";
  var position = (scriptEl && scriptEl.getAttribute("data-position")) === "left" ? "left" : "right";
  var theme = (scriptEl && scriptEl.getAttribute("data-theme")) === "dark" ? "dark" : "light";
  var threshold = (scriptEl && scriptEl.getAttribute("data-threshold")) || "0.42";

  var params = new URLSearchParams();
  if (greeting) params.set("greeting", greeting);
  params.set("theme", theme);
  params.set("threshold", threshold);
  params.set("position", position);
  params.set("embed", "1");

  var iframeUrl = origin + "/embed?" + params.toString();

  function mountWidget() {
    if (!document.body || document.getElementById("plumbline-widget-root")) return;

    var container = document.createElement("div");
    container.id = "plumbline-widget-root";
    container.style.position = "fixed";
    container.style.bottom = "20px";
    container.style[position] = "20px";
    container.style.zIndex = "2147483000";
    container.style.fontFamily = "system-ui, -apple-system, sans-serif";

    var panel = document.createElement("div");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Plumbline Support Widget");
    panel.style.display = "none";
    panel.style.width = "min(390px, calc(100vw - 24px))";
    panel.style.height = "min(560px, calc(100dvh - 96px))";
    panel.style.marginBottom = "12px";
    panel.style.borderRadius = "8px";
    panel.style.overflow = "hidden";
    panel.style.border = theme === "dark" ? "1px solid #2d3745" : "1px solid #cfd8e2";
    panel.style.boxShadow = "0 18px 42px -14px rgba(19, 26, 36, 0.32)";
    panel.style.background = theme === "dark" ? "#181e26" : "#ffffff";

    var iframe = document.createElement("iframe");
    iframe.title = "Plumbline Support Chat";
    iframe.src = iframeUrl;
    iframe.width = "390";
    iframe.height = "560";
    iframe.setAttribute("sandbox", "allow-scripts allow-forms allow-same-origin");
    iframe.style.width = "100%";
    iframe.style.height = "100%";
    iframe.style.border = "0";
    iframe.style.display = "block";
    panel.appendChild(iframe);

    var restBg = theme === "dark" ? "#72b7ff" : "#1d4e89";
    var hoverBg = theme === "dark" ? "#90c7ff" : "#153b69";

    var button = document.createElement("button");
    button.type = "button";
    button.textContent = "Ask Plumbline Support";
    button.setAttribute("aria-expanded", "false");
    button.style.minHeight = "46px";
    button.style.padding = "0 18px";
    button.style.borderRadius = "8px";
    button.style.border = "1px solid transparent";
    button.style.background = restBg;
    button.style.color = theme === "dark" ? "#0b131d" : "#ffffff";
    button.style.fontWeight = "600";
    button.style.fontSize = "14px";
    button.style.cursor = "pointer";
    button.style.boxShadow = "0 12px 26px -10px rgba(19, 26, 36, 0.35)";
    button.addEventListener("mouseenter", function () {
      button.style.background = hoverBg;
    });
    button.addEventListener("mouseleave", function () {
      button.style.background = restBg;
    });

    var isOpen = false;
    function setOpen(next) {
      isOpen = next;
      panel.style.display = isOpen ? "block" : "none";
      button.setAttribute("aria-expanded", isOpen ? "true" : "false");
      button.textContent = isOpen ? "Close Support" : "Ask Plumbline Support";
    }

    button.addEventListener("click", function () {
      setOpen(!isOpen);
    });

    window.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && isOpen) {
        setOpen(false);
        button.focus();
      }
    });

    window.addEventListener("message", function (event) {
      if (event.origin !== origin) return;
      if (event.data && event.data.type === "plumbline:close_widget" && isOpen) {
        setOpen(false);
        button.focus();
      }
    });

    container.appendChild(panel);
    container.appendChild(button);
    document.body.appendChild(container);
  }

  if (document.body) {
    mountWidget();
  } else {
    document.addEventListener("DOMContentLoaded", mountWidget, { once: true });
  }
})();
`;

export async function GET() {
  return new NextResponse(WIDGET_LOADER_SCRIPT, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

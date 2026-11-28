"use client";

import * as React from "react";

let consoleNoticePrinted = false;

/**
 * 前台防逆向与防调试守卫：
 * 按后台 security.antiDebugEnabled 控制，仅挂载在商城前台布局，不影响 /admin 后台排障与输入区域粘贴。
 */
export function SecurityGuard({ enabled }: { enabled: boolean }) {
  React.useEffect(() => {
    if (!enabled) return;

    if (!consoleNoticePrinted) {
      consoleNoticePrinted = true;
      console.info(
        "%c安全警告 Security Notice",
        "color:#dc2626;font-size:18px;font-weight:700;",
        "\n本站受自动化防爬、防刷与请求签名保护，禁止恶意逆向、抓包扫描或未授权数据抓取。"
      );
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const isF12 = e.key === "F12";
      const isWinDevTools = e.ctrlKey && e.shiftKey && ["i", "j", "c", "k"].includes(key);
      const isMacDevTools = e.metaKey && e.altKey && ["i", "j", "c", "k"].includes(key);
      const isViewSourceOrSave =
        (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (key === "u" || key === "s");

      if (isF12 || isWinDevTools || isMacDevTools || isViewSourceOrSave) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, [contenteditable="true"], [data-allow-copy]')) {
        return;
      }
      e.preventDefault();
    };

    const onDragStart = (e: DragEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("img, a")) {
        e.preventDefault();
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("contextmenu", onContextMenu, true);
    document.addEventListener("dragstart", onDragStart, true);

    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("contextmenu", onContextMenu, true);
      document.removeEventListener("dragstart", onDragStart, true);
    };
  }, [enabled]);

  return null;
}

"use client";

import { useEffect } from "react";
import Script from "next/script";
import { useAuth } from "@/contexts/AuthContext";

interface HelpDeckWindow extends Window {
  HELPDECK_SETTINGS?: Record<string, unknown>;
  HELPDECK_USER?: Record<string, unknown>;
  $HelpDeck?: {
    setUser?: (user: Record<string, unknown> | null) => void;
  };
}

/**
 * Synchronizes authenticated user metadata with the optional HelpDeck support widget.
 */
export function HelpDeckWidget() {
  const { user, userData, isAdmin, isSuperAdmin } = useAuth();

  useEffect(() => {
    const win = window as unknown as HelpDeckWindow;
    if (!win.HELPDECK_SETTINGS) {
      win.HELPDECK_SETTINGS = {
        draggable: false,
        hideLauncher: true,
        buttonSelector: "#helpdeck-support-btn",
        position: { bottom: "16px", right: "16px" },
      };
    } else {
      Object.assign(win.HELPDECK_SETTINGS, {
        draggable: false,
        hideLauncher: true,
        buttonSelector: "#helpdeck-support-btn",
      });
    }

    if (user) {
      const hdUser = {
        name: userData?.name || user.displayName || "User",
        email: userData?.email || user.email || "",
        userId: user.uid,
        role: isSuperAdmin ? "super_admin" : isAdmin ? "admin" : "user",
        phone: userData?.phone || user.phoneNumber || "",
      };
      win.HELPDECK_USER = hdUser;
      win.$HelpDeck?.setUser?.(hdUser);
    } else {
      delete win.HELPDECK_USER;
      win.$HelpDeck?.setUser?.(null);
    }
  }, [user, userData, isAdmin, isSuperAdmin]);

  return (
    <Script id="helpdeck-widget" strategy="afterInteractive">{`
      window.HELPDECK_WEBSITE_ID = "ws_1797105003641_zakvqr9wu";
      window.HELPDECK_OWNER_ID = "c77uN9hZnAd7NUCxmcspVJxPapm1";
      window.HELPDECK_SETTINGS = {
        draggable: false,
        hideLauncher: true,
        buttonSelector: "#helpdeck-support-btn",
        position: { bottom: "16px", right: "16px" }
      };
      (function() {
        if (document.querySelector('script[src="https://help-deck-gamma.vercel.app/widget-loader.js"]')) return;
        var s = document.createElement("script");
        s.src = "https://help-deck-gamma.vercel.app/widget-loader.js";
        s.async = 1;
        document.head.appendChild(s);
      })();
    `}</Script>
  );
}

export default HelpDeckWidget;

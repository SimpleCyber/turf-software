"use client";

import { useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";

export default function HelpDeckWidget() {
  const { userData, loading } = useAuth();

  useEffect(() => {
    if (loading) return;

    // Set Crisp configuration
    (window as any).CRISP_WEBSITE_ID = "ws_1769539914157_wjalbcnhy";
    (window as any).CRISP_OWNER_ID = "c77uN9hZnAd7NUCxmcspVJxPapm1";

    // Set HelpDeck user data if available
    if (userData) {
      (window as any).HELPDECK_USER = {
        name: userData.name,
        email: userData.email,
        userId: userData.id,
        phone: userData.phone,
        // Add other fields as needed
      };
    } else {
      // Clear or handle guest state if needed
      delete (window as any).HELPDECK_USER;
    }

    // Load the script
    const existingScript = document.querySelector(
      'script[src="https://help-deck-gamma.vercel.app/widget-loader.js"]',
    );

    if (!existingScript) {
      const s = document.createElement("script");
      s.src = "https://help-deck-gamma.vercel.app/widget-loader.js";
      s.async = true;
      document.head.appendChild(s);
    }
  }, [userData, loading]);

  return null;
}

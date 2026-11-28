"use client";

export default function CookieSettingsButton() {
  return (
    <button type="button" className="linkbutton" onClick={() => window.dispatchEvent(new Event("sd-open-cookie-settings"))}>
      Cookie settings
    </button>
  );
}

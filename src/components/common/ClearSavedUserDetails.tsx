'use client';

import { useEffect } from 'react';

// Keys under which earlier versions saved the popup details (phone, DOB, etc.)
const LEGACY_KEYS = ['cakeUserDetails', 'quoteUserDetails'];

/** Deletes details that are still saved in returning visitors' browsers. */
export default function ClearSavedUserDetails() {
  useEffect(() => {
    try {
      LEGACY_KEYS.forEach((key) => localStorage.removeItem(key));
    } catch {
      // storage can be unavailable (e.g. blocked by the browser)
    }
  }, []);

  return null;
}

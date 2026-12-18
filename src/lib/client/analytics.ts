"use client";

import { track } from "@vercel/analytics";
import {
  cookieConsentVersion,
  readBrowserPrivacyConsent,
} from "@/lib/privacy-consent";

export function trackEvent(name: string): void {
  if (!readBrowserPrivacyConsent(cookieConsentVersion())?.analytics) return;
  track(name);
}

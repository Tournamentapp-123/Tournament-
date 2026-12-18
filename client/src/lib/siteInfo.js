import { useEffect, useState } from 'react';
import { apiRequest } from './api.js';

export const DEFAULT_SITE_SETTINGS = {
  publisherName: 'ESPORTS ARENA India',
  appName: 'ESPORTS ARENA',
  supportEmail: 'support@esportsarena.in',
  helplinePhone: '+91 9827375875',
  whatsappNumber: '919827375875',
  defaultWhatsappGroupUrl:
    'https://chat.whatsapp.com/ICNPiLldV5K3UDhquMYiMZ?s=cl&p=a&iam=2',
  supportHours: '10:00 AM - 10:00 PM IST (Daily)',
  websiteUrl: 'https://tournament-app-v8mh.onrender.com',
  effectiveDate: '2026-12-18',
};

export function useSiteSettings() {
  const [site, setSite] = useState(DEFAULT_SITE_SETTINGS);

  useEffect(() => {
    let active = true;
    apiRequest('/api/public/site-info')
      .then((res) => {
        if (active && res?.siteSettings) {
          setSite({ ...DEFAULT_SITE_SETTINGS, ...res.siteSettings });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return site;
}

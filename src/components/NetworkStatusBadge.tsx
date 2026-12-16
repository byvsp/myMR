import React, { useEffect, useState } from 'react';
import { Wifi, WifiOff } from 'lucide-react';

interface NetworkStatusBadgeProps {
  lang?: 'ta' | 'en';
}

export const NetworkStatusBadge: React.FC<NetworkStatusBadgeProps> = ({ lang = 'ta' }) => {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (online) {
    return (
      <span
        title={lang === 'ta' ? 'இணையம் இணைந்துள்ளது' : 'Connected to Internet'}
        className="inline-flex items-center gap-1 rounded-full bg-emerald-100/90 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
      >
        <Wifi className="h-3 w-3" />
        <span className="hidden sm:inline">{lang === 'ta' ? 'இணைப்பில்' : 'Online'}</span>
      </span>
    );
  }

  return (
    <span
      title={
        lang === 'ta'
          ? 'ஆஃப்லைன் — உங்கள் வரைவுகள் சாதனத்தில் பாதுகாப்பாக சேமிக்கப்படும்'
          : 'Offline — drafts remain saved locally on this device'
      }
      className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/80 dark:text-amber-300"
    >
      <WifiOff className="h-3 w-3" />
      <span>{lang === 'ta' ? 'ஆஃப்லைன் (உள்ளூர் சேமிப்பு)' : 'Offline (Saved Locally)'}</span>
    </span>
  );
};

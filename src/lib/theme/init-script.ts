import { APP_CONFIG } from "@/config/app";

/**
 * Synchronous pre-paint script injected in `<head>` to eliminate theme or font
 * flicker on first render by reading `oremus_settings` directly from localStorage.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var raw=window.localStorage.getItem(${JSON.stringify(
  APP_CONFIG.settingsStorageKey,
)});var root=document.documentElement;var theme=${JSON.stringify(
  APP_CONFIG.defaults.theme,
)};var fontSize=${APP_CONFIG.defaults.fontSize};var lineHeight=${
  APP_CONFIG.typography.lineHeights[APP_CONFIG.defaults.lineHeight].value
};var fontFamily=${JSON.stringify(
  APP_CONFIG.defaults.fontFamily,
)};var contrast="normal";if(raw){var parsed=JSON.parse(raw);var s=parsed&&parsed.state?parsed.state:parsed;if(s){if(s.theme==="parchment"||s.theme==="vellum"||s.theme==="nocturne"){theme=s.theme;}if(typeof s.fontSize==="number"&&isFinite(s.fontSize)){fontSize=Math.min(${APP_CONFIG.typography.fontSizeMax},Math.max(${APP_CONFIG.typography.fontSizeMin},Math.round(s.fontSize)));}if(s.lineHeight==="compact"){lineHeight=${APP_CONFIG.typography.lineHeights.compact.value};}else if(s.lineHeight==="book"){lineHeight=${APP_CONFIG.typography.lineHeights.book.value};}else if(s.lineHeight==="airy"){lineHeight=${APP_CONFIG.typography.lineHeights.airy.value};}if(s.fontFamily==="serif"||s.fontFamily==="sans"||s.fontFamily==="accessible"){fontFamily=s.fontFamily;}if(s.highContrast===true){contrast="high";}}}root.dataset.theme=theme;root.dataset.motion=(s&&s.motionPreference)||"full";root.dataset.font=fontFamily;root.dataset.contrast=contrast;root.dataset.liturgical=root.dataset.liturgical||${JSON.stringify(
  APP_CONFIG.defaults.liturgicalColor,
)};root.style.colorScheme=theme==="nocturne"?"dark":"light";root.style.setProperty("--oremus-font-size",fontSize+"px");root.style.setProperty("--oremus-line-height",String(lineHeight));try{if(window.sessionStorage.getItem("oremus:launched")){root.dataset.launchSkip="1";}}catch(_e2){} }catch(_e){document.documentElement.dataset.theme=${JSON.stringify(
  APP_CONFIG.defaults.theme,
)};}})();`;

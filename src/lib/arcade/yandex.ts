import type { Language } from './rules';
type AdCallbacks = { onOpen?: () => void; onClose?: (shown?: boolean) => void; onError?: (error: unknown) => void; onRewarded?: () => void };
type YandexSDK = {
  environment: { i18n: { lang: string } };
  features: { LoadingAPI: { ready: () => void }; GameplayAPI?: { start: () => void; stop: () => void } };
  adv: { showFullscreenAdv: (options: { callbacks: AdCallbacks }) => void; showRewardedVideo: (options: { callbacks: AdCallbacks }) => void };
};
declare global { interface Window { YaGames?: { init: () => Promise<YandexSDK> } } }
let initialization: Promise<YandexSDK | null> | null = null;
export function initYandex(): Promise<YandexSDK | null> {
  if (initialization) return initialization;
  initialization = new Promise(resolve => {
    let attempts = 0;
    const check = () => {
      if (window.YaGames) {
        window.YaGames.init().then(sdk => { sdk.features.LoadingAPI.ready(); resolve(sdk); }).catch(() => resolve(null));
      } else if (++attempts > 20) resolve(null);
      else window.setTimeout(check, 100);
    };
    check();
  });
  return initialization;
}
export function sdkLanguage(sdk: YandexSDK | null): Language {
  const language = sdk?.environment.i18n.lang ?? navigator.language;
  return language.startsWith('ru') ? 'ru' : 'en';
}
export function gameplay(sdk: YandexSDK | null, active: boolean) {
  if (active) sdk?.features.GameplayAPI?.start(); else sdk?.features.GameplayAPI?.stop();
}
export function showAd(sdk: YandexSDK | null, rewarded: boolean, pause: (value: boolean) => void): Promise<boolean> {
  if (!sdk) return Promise.resolve(false);
  pause(true);
  return new Promise(resolve => {
    let reward = false;
    const finish = () => { pause(false); resolve(reward); };
    const callbacks: AdCallbacks = { onOpen: () => pause(true), onClose: finish, onError: finish, onRewarded: () => { reward = true; } };
    try {
      if (rewarded) sdk.adv.showRewardedVideo({ callbacks });
      else sdk.adv.showFullscreenAdv({ callbacks });
    } catch { finish(); }
  });
}

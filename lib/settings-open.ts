export type SettingsTab='theme'|'profile'|'api'|'faculty'|'data';

export const SETTINGS_OPEN_EVENT='gp-open-settings';

export function settingsTabOf(value:unknown):SettingsTab{
 return value==='profile'||value==='api'||value==='faculty'||value==='data'?value:'theme';
}

export function openSettings(tab:SettingsTab='theme'){
 if(typeof window==='undefined')return;
 window.dispatchEvent(new CustomEvent(SETTINGS_OPEN_EVENT,{detail:{tab:settingsTabOf(tab)}}));
}

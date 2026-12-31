export const THEME_KEY='gp-theme';
export type Theme='light'|'dark';

export function themeOf(value:string|null|undefined):Theme{
 return value==='dark'?'dark':'light';
}

export function readStoredTheme(raw:string|null|undefined):Theme{
 return themeOf(raw);
}

export function applyTheme(theme:Theme,root:{setAttribute:(name:string,value:string)=>void}|null=typeof document==='undefined'?null:document.documentElement){
 const next=themeOf(theme);
 root?.setAttribute('data-theme',next);
 try{if(typeof localStorage!=='undefined')localStorage.setItem(THEME_KEY,next)}catch{}
}

export function readAppliedTheme():Theme{
 if(typeof document==='undefined')return 'light';
 return themeOf(document.documentElement.getAttribute('data-theme'));
}

export const themeBootScript=`(function(){try{var t=localStorage.getItem('${THEME_KEY}');document.documentElement.setAttribute('data-theme',t==='dark'?'dark':'light');document.documentElement.style.colorScheme=t==='dark'?'dark':'light'}catch(e){document.documentElement.setAttribute('data-theme','light');document.documentElement.style.colorScheme='light'}})();`;

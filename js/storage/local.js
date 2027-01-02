/* Small things kept in localStorage: drafts, the open version, and plans from before there were versions. */
import { app } from '../state.js';

/* Settings that apply to every plan. Without localStorage nothing is remembered, and the page still works. */
export function readSetting(key) {
  try {
    return localStorage.getItem('rsp:' + key);
  } catch (e) {
    return null;
  }
}
export function writeSetting(key, value) {
  // null removes it
  try {
    value == null ? localStorage.removeItem('rsp:' + key) : localStorage.setItem('rsp:' + key, value);
  } catch (e) {}
}

export const oldPlanKey = (n) => 'rsp:plan:' + n;
export const readOldPlan = (n) => {
  try {
    return JSON.parse(localStorage.getItem(oldPlanKey(n)));
  } catch (e) {
    return null;
  }
}; // from before there were versions
export const forgetOldPlan = (n) => {
  try {
    localStorage.removeItem(oldPlanKey(n));
    if (JSON.parse(localStorage.getItem('rsp:last'))?.name === n) localStorage.removeItem('rsp:last');
  } catch (e) {}
};
export const readLastOldPlan = () => {
  try {
    return JSON.parse(localStorage.getItem('rsp:last'));
  } catch (e) {
    return null;
  }
};
/* A database write can be lost when the page closes right after a change, so the change also goes into a small draft at once.
   The draft is gone when the write is done, and used on the next start if the write never happened. */
export const draftKey = (id) => 'rsp:draft:' + id;
export function readDraft(id) {
  try {
    return JSON.parse(localStorage.getItem(draftKey(id)));
  } catch (e) {
    return null;
  }
}

export const removeDraft = (id) => {
  try {
    localStorage.removeItem(draftKey(id));
  } catch (e) {}
};
export const rememberOpen = () => {
  for (const s of ['sessionStorage', 'localStorage'])
    try {
      app.version ? window[s].setItem('rsp:open', app.version.id) : window[s].removeItem('rsp:open');
    } catch (e) {}
}; // each tab reopens its own version
export const rememberedVersion = (s) => {
  try {
    return window[s].getItem('rsp:open');
  } catch (e) {
    return null;
  }
};

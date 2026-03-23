const hasWxStorage = () => typeof wx !== 'undefined' && typeof wx.setStorage === 'function';

export function setStorage(key, data) {
  if (hasWxStorage()) {
    wx.setStorage({ key, data });
    return;
  }

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(key, JSON.stringify(data));
  }
}

export function getStorageSync(key, defaultValue) {
  if (typeof wx !== 'undefined' && typeof wx.getStorageSync === 'function') {
    const value = wx.getStorageSync(key);
    return value || defaultValue;
  }

  if (typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : defaultValue;
  }

  return defaultValue;
}

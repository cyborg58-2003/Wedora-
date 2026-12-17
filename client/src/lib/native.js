import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { Camera, CameraResultType } from '@capacitor/camera';
import { Browser } from '@capacitor/browser';

export const isNativeMobile = () => Capacitor.isNativePlatform();

export async function getCurrentCoords() {
  if (isNativeMobile()) {
    const pos = await Geolocation.getCurrentPosition();
    return { lat: pos.coords.latitude, lng: pos.coords.longitude };
  }
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Geolocation unsupported'));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      reject
    );
  });
}

export async function pickPhoto() {
  return Camera.getPhoto({
    quality: 80,
    allowEditing: false,
    resultType: CameraResultType.Uri,
  });
}

export async function openExternalPayment(url) {
  if (isNativeMobile()) {
    await Browser.open({ url });
  } else {
    window.location.href = url;
  }
}

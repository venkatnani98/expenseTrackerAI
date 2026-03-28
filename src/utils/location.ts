import Geolocation from 'react-native-geolocation-service';
import { Alert, PermissionsAndroid, Platform } from 'react-native';

async function requestAndroidPermission(): Promise<boolean> {
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    {
      title: 'Location Permission',
      message: 'This app needs location access to tag your expenses.',
      buttonPositive: 'Allow',
      buttonNegative: 'Deny',
    },
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

async function getCoords(): Promise<{ latitude: number; longitude: number } | null> {
  if (Platform.OS === 'android') {
    const granted = await requestAndroidPermission();
    if (!granted) return null;
  }

  return new Promise((resolve) => {
    Geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      (err) => {
        console.warn('Geolocation error:', err.message);
        resolve(null);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  });
}

export async function getCurrentLocationLabel(): Promise<string> {
  try {
    const coords = await getCoords();
    if (!coords) return '';

    // Reverse geocode using free OpenStreetMap Nominatim — no API key needed
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${coords.latitude}&lon=${coords.longitude}&format=json`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'ExpenseTrackerApp/1.0' }, // Nominatim requires a User-Agent
    });

    if (!response.ok) return `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`;

    const data = await response.json();

    // Build a readable label: "City, Country" or fall back to raw coords
    const city =
      data.address?.city ||
      data.address?.town ||
      data.address?.village ||
      data.address?.county ||
      '';
    const country = data.address?.country || '';

    if (city && country) return `${city}, ${country}`;
    if (city) return city;
    if (data.display_name) return data.display_name.split(',').slice(0, 2).join(',').trim();

    return `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`;
  } catch (err) {
    console.warn('Location label error:', err);
    return '';
  }
}
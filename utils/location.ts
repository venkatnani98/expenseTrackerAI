import * as Location from "expo-location";
import { Platform } from "react-native";

export async function getCurrentLocationLabel(): Promise<string> {
  try {
    if (Platform.OS === "web") {
      if (!navigator.geolocation) {
        return "Current area";
      }

      const coords = await new Promise<GeolocationCoordinates>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          (position) => resolve(position.coords),
          (error) => reject(error),
          { enableHighAccuracy: true, timeout: 8000 },
        );
      });

      return `${coords.latitude.toFixed(3)}, ${coords.longitude.toFixed(3)}`;
    }

    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) {
      return "Unknown location";
    }

    const position = await Location.getCurrentPositionAsync({});
    const places = await Location.reverseGeocodeAsync({
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    });

    const place = places[0];
    if (!place) {
      return `${position.coords.latitude.toFixed(3)}, ${position.coords.longitude.toFixed(3)}`;
    }

    return `${place.city ?? place.region ?? "Current area"}`;
  } catch (error) {
    console.log("[Location] failed to resolve location", error);
    return "Unknown location";
  }
}

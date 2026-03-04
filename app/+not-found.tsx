import { Link, Stack } from "expo-router";
import { Compass } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";

import { THEME } from "@/constants/expense";

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Page not found" }} />
      <View style={styles.container} testID="not-found-screen">
        <View style={styles.iconWrap}>
          <Compass color={THEME.accent} size={26} />
        </View>
        <Text style={styles.title}>Route not found</Text>
        <Text style={styles.subtitle}>This travel budget page does not exist.</Text>
        <Link href="/" style={styles.link} testID="not-found-home-link">
          Go to dashboard
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 24,
    backgroundColor: THEME.bg,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: THEME.card,
    borderWidth: 1,
    borderColor: "#244160",
  },
  title: {
    color: THEME.text,
    fontSize: 22,
    fontWeight: "800",
  },
  subtitle: {
    color: THEME.textMuted,
  },
  link: {
    marginTop: 8,
    color: THEME.accentBlue,
    fontWeight: "700",
  },
});

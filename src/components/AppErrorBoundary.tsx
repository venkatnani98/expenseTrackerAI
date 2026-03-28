import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { THEME } from "@/constants/expense";

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    hasError: false,
  };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.log("[ErrorBoundary] caught error", error.message);
  }

  private onRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.container} testID="error-boundary-fallback">
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.subtitle}>Please retry. Your saved expenses are still safe.</Text>
        <Pressable onPress={this.onRetry} style={styles.button} testID="error-boundary-retry-button">
          <Text style={styles.buttonText}>Retry</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.bg,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 14,
  },
  title: {
    color: THEME.text,
    fontSize: 22,
    fontWeight: "700",
  },
  subtitle: {
    color: THEME.textMuted,
    fontSize: 15,
    textAlign: "center",
  },
  button: {
    backgroundColor: THEME.accent,
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  buttonText: {
    color: "#042317",
    fontWeight: "700",
  },
});

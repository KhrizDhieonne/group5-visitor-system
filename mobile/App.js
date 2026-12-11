import React from "react";
import { SafeAreaView, StatusBar, StyleSheet } from "react-native";
import WalkInScreen from "./src/screens/WalkInScreen";

export default function App() {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <WalkInScreen />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
});
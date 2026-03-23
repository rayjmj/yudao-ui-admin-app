import { useNetworkState } from "@/src/hooks/useNetworkState";
import React, { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Animated, StyleSheet, Text } from "react-native";

type OfflineBannerProps = {
  mode?: "inline" | "overlay";
};

export function OfflineBanner({ mode = "inline" }: OfflineBannerProps) {
  const { isOnline } = useNetworkState();
  const { t } = useTranslation();
  const opacity = useRef(new Animated.Value(0)).current;
  const wasOffline = useRef(false);

  useEffect(() => {
    if (!isOnline) {
      wasOffline.current = true;
      Animated.timing(opacity, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }).start();
    } else if (wasOffline.current) {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
      wasOffline.current = false;
    }
  }, [isOnline, opacity]);

  if (isOnline && !wasOffline.current) return null;

  const banner = (
    <Animated.View
      style={[
        mode === "overlay" ? styles.overlayBanner : styles.inlineBanner,
        { opacity },
      ]}
    >
      <Text style={styles.text}>
        {t("common.networkOffline", "网络未连接")}
      </Text>
    </Animated.View>
  );
  return banner;
}

const styles = StyleSheet.create({
  inlineBanner: {
    backgroundColor: "#F5F5F5",
    paddingVertical: 5,
    paddingHorizontal: 16,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
  },
  overlayBanner: {
    backgroundColor: "#F5F5F5",
    paddingVertical: 5,
    paddingHorizontal: 16,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
  },
  text: {
    color: "#999",
    fontSize: 12,
  },
});

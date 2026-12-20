/**
 * Bottom tab bar: Встречи / Приглашения / Профиль.
 * Matches the mockup: white bar, soft top border, blue active state.
 */

import { useEffect } from "react";
import { Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";
import { CalendarDays, Bell, User } from "lucide-react-native";

import { colors, typography } from "../../src/theme/tokens";
import { meetingsApi } from "../../src/api/meetings";
import { invitationsBadge, useInvitationsBadge } from "../../src/store/invitationsBadge";

function TabIcon({
  IconComponent,
  focused,
  withDot,
}: {
  IconComponent: typeof CalendarDays;
  focused: boolean;
  withDot?: boolean;
}) {
  return (
    <View style={styles.iconWrap}>
      <IconComponent
        size={22}
        color={focused ? colors.primary : colors.textMuted}
        strokeWidth={focused ? 2.4 : 2}
      />
      {withDot && !focused ? <View style={styles.dot} /> : null}
    </View>
  );
}

export default function TabsLayout() {
  const invitationsCount = useInvitationsBadge();

  // Загружаем счётчик приглашений при входе в табы
  useEffect(() => {
    let cancelled = false;
    meetingsApi
      .listInvitations()
      .then((data) => {
        if (!cancelled) invitationsBadge.set(data.length);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        tabBarStyle: styles.tabBar,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Встречи",
          tabBarIcon: ({ focused }) => (
            <TabIcon IconComponent={CalendarDays} focused={focused} />
          ),
        }}
      />
      <Tabs.Screen
        name="invitations"
        options={{
          title: "Приглашения",
          tabBarBadge: invitationsCount > 0 ? invitationsCount : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.warning, color: "#fff" },
          tabBarIcon: ({ focused }) => (
            <TabIcon
              IconComponent={Bell}
              focused={focused}
              withDot={invitationsCount > 0}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Профиль",
          tabBarIcon: ({ focused }) => <TabIcon IconComponent={User} focused={focused} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    height: 64,
    paddingTop: 6,
  },
  iconWrap: {
    alignItems: "center",
    justifyContent: "center",
    width: 28,
    height: 28,
  },
  dot: {
    position: "absolute",
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.warning,
  },
});

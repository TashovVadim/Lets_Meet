/**
 * YandexMapView: карта Яндекса для выбора и отображения мест.
 *
 * Web: карта инициализируется напрямую через Yandex Maps JS API (div + script).
 * Native (iOS/Android): тот же интерфейс внутри WebView (react-native-webview),
 * обмен состоянием через injectJavaScript / postMessage.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";

import { colors, radius, spacing } from "../theme/tokens";

export type MapMarker = {
  id: number;
  latitude: number;
  longitude: number;
  title?: string;
  selected?: boolean;
};

export type PickPoint = { latitude: number; longitude: number } | null;

type YandexMapViewProps = {
  markers?: MapMarker[];
  /** [lat, lon] — точка центра при первой загрузке */
  initialCenter?: [number, number];
  initialZoom?: number;
  height?: number;
  /** Режим выбора точки: пользователь тапает по карте */
  onPickPoint?: (lat: number, lon: number) => void;
  /** Маркер выбранной в режиме выбора точки */
  pickMarker?: PickPoint;
};

/** Дефолтный центр — Екатеринбург. */
const DEFAULT_CENTER: [number, number] = [56.838, 60.597];
const DEFAULT_ZOOM = 12;

const BRAND = colors.primary;
const SELECTED = "#1E9E6A";
const PICK_COLOR = "#4F5BED";

/* ------------------------------------------------------------------ */
/* Общий HTML/JS для карты (используется и в WebView, и как источник   */
/* идей для web-императивной реализации)                               */
/* ------------------------------------------------------------------ */

function buildMapHtml(
  markers: MapMarker[],
  pickMarker: PickPoint,
  center: [number, number],
  zoom: number,
  pickMode: boolean,
): string {
  const state = { markers, pickMarker, center, zoom, pickMode };
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"/>
<script src="https://api-maps.yandex.ru/2.1/?lang=ru_RU"></script>
<style>html,body,#map{margin:0;padding:0;width:100%;height:100%;}</style>
</head><body><div id="map"></div>
<script>
var STATE = ${JSON.stringify(state)};
var map = null;
var placemarks = [];

function placemarkOptions(m) {
  var isPick = m.id === '__pick__';
  return {
    preset: 'islands#circleDotIcon',
    iconColor: isPick ? '${PICK_COLOR}' : (m.selected ? '${SELECTED}' : '${BRAND}'),
    hasBalloon: true,
    zIndex: isPick || m.selected ? 1000 : 100,
  };
}

function addPlacemark(m) {
  var pm = new ymaps.Placemark([m.latitude, m.longitude], {
    balloonContentHeader: m.title || 'Место',
    balloonContentBody: m.latitude.toFixed(5) + ', ' + m.longitude.toFixed(5),
  }, placemarkOptions(m));
  map.geoObjects.add(pm);
  placemarks.push(pm);
}

function render() {
  placemarks.forEach(function (pm) { map.geoObjects.remove(pm); });
  placemarks = [];
  (STATE.markers || []).forEach(addPlacemark);
  if (STATE.pickMarker) {
    addPlacemark({ id: '__pick__', latitude: STATE.pickMarker.latitude, longitude: STATE.pickMarker.longitude, title: 'Выбранная точка' });
  }
  var pts = (STATE.markers || [])
    .map(function (m) { return [m.latitude, m.longitude]; });
  if (STATE.pickMarker) pts.push([STATE.pickMarker.latitude, STATE.pickMarker.longitude]);
  if (pts.length === 1) {
    map.setCenter(pts[0], 16);
  } else if (pts.length > 1) {
    map.setBounds(map.geoObjects.getBounds(), { checkZoomRange: true, zoomMargin: 40 });
  }
}

function postPick(lat, lon) {
  if (window.ReactNativeWebView) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'pick', latitude: lat, longitude: lon }));
  } else {
    window.parent.postMessage({ type: 'pick', latitude: lat, longitude: lon }, '*');
  }
}

ymaps.ready(function () {
  map = new ymaps.Map('map', {
    center: STATE.center,
    zoom: STATE.zoom,
    controls: ['zoomControl'],
  });
  map.events.add('click', function (e) {
    if (!STATE.pickMode) return;
    var coords = e.get('coords');
    STATE.pickMarker = { latitude: coords[0], longitude: coords[1] };
    render();
    postPick(coords[0], coords[1]);
  });
  render();
});

function updateState(next) {
  STATE = next;
  if (map) render();
}
</script></body></html>`;
}

/* ------------------------------------------------------------------ */
/* Web-реализация: div + ymaps JS API                                  */
/* ------------------------------------------------------------------ */

declare global {
  interface Window {
    ymaps?: any;
  }
}

let ymapsPromise: Promise<any> | null = null;

function loadYmaps(): Promise<any> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("no window"));
  }
  if (window.ymaps) {
    return window.ymaps.ready().then(() => window.ymaps);
  }
  if (!ymapsPromise) {
    ymapsPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://api-maps.yandex.ru/2.1/?lang=ru_RU";
      script.onload = () => {
        window.ymaps.ready(() => resolve(window.ymaps));
      };
      script.onerror = () => {
        ymapsPromise = null;
        reject(new Error("ymaps failed to load"));
      };
      document.head.appendChild(script);
    });
  }
  return ymapsPromise;
}

function WebYandexMapView({
  markers = [],
  initialCenter = DEFAULT_CENTER,
  initialZoom = DEFAULT_ZOOM,
  height = 220,
  onPickPoint,
  pickMarker = null,
}: YandexMapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const placemarksRef = useRef<any[]>([]);
  const clickHandlerRef = useRef<((e: any) => void) | null>(null);
  const pickModeRef = useRef<boolean>(!!onPickPoint);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    pickModeRef.current = !!onPickPoint;
  }, [onPickPoint]);

  const renderPlacemarks = useCallback((ymaps: any) => {
    const map = mapRef.current;
    if (!map) return;
    placemarksRef.current.forEach((pm) => map.geoObjects.remove(pm));
    placemarksRef.current = [];

    const addOne = (m: MapMarker & { id: number | string }) => {
      const isPick = `${m.id}` === "__pick__";
      const pm = new ymaps.Placemark([m.latitude, m.longitude], {
        balloonContentHeader: m.title || "Место",
        balloonContentBody: `${m.latitude.toFixed(5)}, ${m.longitude.toFixed(5)}`,
      }, {
        preset: "islands#circleDotIcon",
        iconColor: isPick ? PICK_COLOR : m.selected ? SELECTED : BRAND,
        zIndex: isPick || m.selected ? 1000 : 100,
      });
      map.geoObjects.add(pm);
      placemarksRef.current.push(pm);
    };

    markers.forEach(addOne);
    if (pickMarker) {
      addOne({
        id: "__pick__" as unknown as number,
        latitude: pickMarker.latitude,
        longitude: pickMarker.longitude,
        title: "Выбранная точка",
      });
    }

    const pts: [number, number][] = markers.map((m) => [m.latitude, m.longitude]);
    if (pickMarker) pts.push([pickMarker.latitude, pickMarker.longitude]);
    if (pts.length === 1) {
      map.setCenter(pts[0], 16);
    } else if (pts.length > 1) {
      map.setBounds(map.geoObjects.getBounds(), { checkZoomRange: true, zoomMargin: 40 });
    }
  }, [markers, pickMarker]);

  useEffect(() => {
    let cancelled = false;
    loadYmaps()
      .then((ymaps) => {
        if (cancelled || !containerRef.current || mapRef.current) return;
        const map = new ymaps.Map(containerRef.current, {
          center: initialCenter,
          zoom: initialZoom,
          controls: ["zoomControl"],
        });
        mapRef.current = map;
        setReady(true);
        const handler = (e: any) => {
          if (!pickModeRef.current) return;
          const coords = e.get("coords");
          if (onPickPoint) onPickPoint(coords[0], coords[1]);
        };
        clickHandlerRef.current = handler;
        map.events.add("click", handler);
        renderPlacemarks(ymaps);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Перерисовка при изменении маркеров / выбранной точки
  useEffect(() => {
    if (mapRef.current) renderPlacemarks(window.ymaps);
  }, [renderPlacemarks]);

  if (failed) {
    return (
      <View style={[styles.frame, { height }, styles.centerContent]}>
        <Text style={styles.failText}>Карта недоступна офлайн</Text>
      </View>
    );
  }

  return (
    <View style={[styles.frame, { height }]}>
      <div
        ref={containerRef}
        style={{ width: "100%", height: "100%" }}
        data-testid="yandex-map"
      />
      {!ready ? (
        <View style={[StyleSheet.absoluteFill, styles.centerContent]} pointerEvents="none">
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : null}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Native-реализация: WebView с тем же HTML                            */
/* ------------------------------------------------------------------ */

function NativeYandexMapView({
  markers = [],
  initialCenter = DEFAULT_CENTER,
  initialZoom = DEFAULT_ZOOM,
  height = 220,
  onPickPoint,
  pickMarker = null,
}: YandexMapViewProps) {
  const pickMode = !!onPickPoint;
  // Стабильные ключи: WebView не должен перезагружаться при каждом рендере родителя
  const markersKey = JSON.stringify(markers);
  const pickKey = pickMarker
    ? `${pickMarker.latitude},${pickMarker.longitude}`
    : "";
  const centerLat = initialCenter[0];
  const centerLon = initialCenter[1];
  const html = useMemo(
    () =>
      buildMapHtml(
        JSON.parse(markersKey) as MapMarker[],
        pickKey
          ? {
              latitude: Number(pickKey.split(",")[0]),
              longitude: Number(pickKey.split(",")[1]),
            }
          : null,
        [centerLat, centerLon],
        initialZoom,
        pickMode,
      ),
    [markersKey, pickKey, centerLat, centerLon, initialZoom, pickMode],
  );

  const onMessage = useCallback((event: { nativeEvent: { data: string } }) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === "pick" && onPickPoint) {
        onPickPoint(data.latitude, data.longitude);
      }
    } catch {
      // ignore malformed messages
    }
  }, [onPickPoint]);

  return (
    <View style={[styles.frame, { height }]}>
      <WebView
        source={{ html }}
        onMessage={onMessage}
        originWhitelist={["*"]}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        setSupportMultipleWindows={false}
        testID="yandex-map"
      />
    </View>
  );
}

export function YandexMapView(props: YandexMapViewProps) {
  return Platform.OS === "web" ? (
    <WebYandexMapView {...props} />
  ) : (
    <NativeYandexMapView {...props} />
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  centerContent: { alignItems: "center", justifyContent: "center" },
  failText: { color: colors.textMuted, fontSize: 13 },
});

export const DEFAULT_MAP_CENTER = DEFAULT_CENTER;

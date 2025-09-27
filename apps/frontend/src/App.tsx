import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { StyleSpecification } from "maplibre-gl";

type LatLng = { lat: number; lon: number };
const FALLBACK: LatLng = { lat: 43.238949, lon: 76.889709 }; // Алматы

// Растровый стиль OSM (без ключей)
const OSM_RASTER_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};

// --- utils ---
const isBirthdayToday = (yyyyMmDd: string | null) => {
  if (!yyyyMmDd) return false;
  const [y, m, d] = yyyyMmDd.split("-").map(Number);
  if (!y || !m || !d) return false;
  const now = new Date();
  return now.getMonth() + 1 === m && now.getDate() === d;
};

export default function App() {
  const [me, setMe] = useState<LatLng>(FALLBACK);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [birthday, setBirthday] = useState<string | null>(null);

  const mapRef = useRef<maplibregl.Map | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const roRef = useRef<ResizeObserver | null>(null);
  const watchIdRef = useRef<number | null>(null);

  // 0) Временный «профиль» до экрана регистрации (источник — localStorage)
  useEffect(() => {
    setAvatarUrl(localStorage.getItem("mm_avatar"));   // data:... или абсолютный URL
    setBirthday(localStorage.getItem("mm_birthday"));  // YYYY-MM-DD
  }, []);

  // 1) Геолокация (разовая + «живая»), с корректными опциями для мобилок
  useEffect(() => {
    const opts: PositionOptions = {
      enableHighAccuracy: true,
      timeout: 8000,
      maximumAge: 10_000,
    };

    if (navigator.geolocation) {
      // 1.1 разовая
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          const p = { lat: coords.latitude, lon: coords.longitude };
          setMe(p);
          if (mapRef.current) {
            mapRef.current.flyTo({ center: [p.lon, p.lat], zoom: 14 });
            updateMarker(p, avatarUrl, isBirthdayToday(birthday));
          }
        },
        () => {},
        opts
      );

      // 1.2 «живая» позиция
      const id = navigator.geolocation.watchPosition(
        ({ coords }) => {
          setMe({ lat: coords.latitude, lon: coords.longitude });
        },
        () => {},
        opts
      );
      watchIdRef.current = id;
    }

    return () => {
      if (watchIdRef.current != null && navigator.geolocation.clearWatch) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2) Инициализация карты (без встроенного MapLibre атрибута)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OSM_RASTER_STYLE,
      center: [me.lon, me.lat],
      zoom: 13,
      attributionControl: false, // атрибуцию рисуем сами
    });

    map.addControl(new maplibregl.NavigationControl({ showZoom: true }), "bottom-right");
    mapRef.current = map;

    // --- устойчивый resize для «половинной карты» ---
    const forceResize = () => {
      if (mapRef.current) mapRef.current.resize();
    };
    map.once("render", forceResize);
    map.once("idle", forceResize);
    window.addEventListener("resize", forceResize);
    window.addEventListener("orientationchange", forceResize);
    const onVisibility = () => {
      if (document.visibilityState === "visible") forceResize();
    };
    document.addEventListener("visibilitychange", onVisibility);

    // ResizeObserver на контейнер
    roRef.current = new ResizeObserver(forceResize);
    roRef.current.observe(containerRef.current);

    map.on("load", () => updateMarker(me, avatarUrl, isBirthdayToday(birthday)));

    return () => {
      roRef.current?.disconnect();
      roRef.current = null;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("orientationchange", forceResize);
      window.removeEventListener("resize", forceResize);
      markerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 3) Обновляем маркер при смене аватара/даты рождения
  useEffect(() => {
    if (mapRef.current) updateMarker(me, avatarUrl, isBirthdayToday(birthday));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avatarUrl, birthday]);

  // --- отрисовка «шапочки» ко Дню рождения ---
  const createHat = () => {
    const hat = document.createElement("div");
    hat.style.position = "absolute";
    hat.style.top = "-6px";
    hat.style.right = "-6px";
    hat.style.width = "22px";
    hat.style.height = "22px";
    hat.style.background =
      "conic-gradient(from 200deg at 50% 100%, #FF6B6B, #FFD93D, #6BCB77, #4D96FF, #FF6B6B)";
    hat.style.clipPath = "polygon(50% 0%, 100% 100%, 0% 100%)";
    hat.style.transform = "rotate(15deg)";
    hat.style.border = "2px solid white";
    hat.style.borderBottom = "none";
    hat.style.borderRadius = "4px 4px 0 0";
    hat.style.boxShadow = "0 2px 6px rgba(0,0,0,0.15)";
    return hat;
  };

  // --- круглый маркер с аватаром/заглушкой ---
  const createMarkerElement = (avatar: string | null, showHat: boolean) => {
    const wrap = document.createElement("div");
    wrap.style.position = "relative";
    wrap.style.width = "48px";
    wrap.style.height = "48px";
    wrap.style.borderRadius = "50%";
    wrap.style.overflow = "hidden";
    wrap.style.border = "2px solid white";
    wrap.style.boxShadow = "0 6px 16px rgba(0,0,0,0.15)";
    wrap.style.background = "linear-gradient(135deg,#d1d5db,#f3f4f6)";
    wrap.style.display = "grid";
    wrap.style.placeItems = "center";

    if (avatar) {
      const img = document.createElement("img");
      img.src = avatar;
      img.alt = "avatar";
      img.referrerPolicy = "no-referrer";
      img.style.width = "100%";
      img.style.height = "100%";
      img.style.objectFit = "cover";
      img.style.objectPosition = "center";
      wrap.appendChild(img);
    } else {
      const span = document.createElement("span");
      span.innerText = "Me";
      span.style.fontWeight = "600";
      span.style.fontSize = "14px";
      span.style.color = "#111827";
      wrap.appendChild(span);
    }

    if (showHat) wrap.appendChild(createHat());
    return wrap;
  };

  // --- создание/обновление маркера ---
  const updateMarker = (pos: LatLng, avatar: string | null, showHat: boolean) => {
    const el = createMarkerElement(avatar, showHat);
    const m = new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat([
      pos.lon,
      pos.lat,
    ]);
    markerRef.current?.remove();
    markerRef.current = m.addTo(mapRef.current!);
  };

  // --- кнопка «Обновить» ---
  const recenter = () => {
    if (!mapRef.current) return;
    mapRef.current.flyTo({ center: [me.lon, me.lat], zoom: 14 });
    updateMarker(me, avatarUrl, isBirthdayToday(birthday));
  };

  // --- UI ---
  // Высота карты под мобильные панели: 100dvh минус «шапка+низ»
  const mapHeight = "calc(100dvh - 190px)"; // при желании подстрой N px

  return (
    <div className="min-h-screen flex flex-col">
      {/* Верхняя панель (поиск — позже) */}
      <header className="sticky top-0 z-10 px-4 pt-4">
        <div className="mx-auto max-w-xl bg-white/70 backdrop-blur border border-white/40 rounded-2xl shadow p-3">
          <div className="text-sm text-slate-700">Пульс локаций (скоро)</div>
        </div>
      </header>

      {/* Карта + кастомная атрибуция OSM */}
      <main className="flex-1 p-4">
        <div
          className="relative w-full rounded-2xl overflow-hidden shadow"
          style={{ height: mapHeight, background: "#e5e7eb" }}
        >
          <div ref={containerRef} className="absolute inset-0" />
          <div
            className="absolute left-2 bottom-2 text-xs text-slate-600 bg-white/80 backdrop-blur px-2 py-1 rounded border border-white/60 shadow"
            style={{ pointerEvents: "auto" }}
          >
            ©{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              OpenStreetMap
            </a>{" "}
            contributors
          </div>
        </div>
      </main>

      {/* Нижняя панель */}
      <nav className="sticky bottom-0 z-10 p-4">
        <div className="mx-auto max-w-xl grid grid-cols-2 gap-3">
          <button
            onClick={recenter}
            className="rounded-2xl bg-black text-white py-3 font-medium shadow active:opacity-90"
          >
            Обновить
          </button>
          <button
            className="rounded-2xl bg-white/80 backdrop-blur border border-white/40 py-3 font-medium shadow"
            onClick={() => alert("Личный кабинет — скоро")}
          >
            Личный кабинет
          </button>
        </div>
      </nav>
    </div>
  );
}
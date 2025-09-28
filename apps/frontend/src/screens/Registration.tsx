// src/screens/Registration.tsx
import { useRef, useState } from "react";
import type { Profile } from "../lib/profile";
import { saveProfile } from "../lib/profile";

// Вспомогательные функции ниже файла (toDataUrl и др.)

type Props = {
  onDone: () => void; // вызываем после успешной регистрации
};

export default function Registration({ onDone }: Props) {
  const [email, setEmail] = useState("");
  const [birthday, setBirthday] = useState<string>("");
  const [agreed, setAgreed] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);

  const handlePick = () => fileRef.current?.click();

  const handleFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Пожалуйста, выбери изображение.");
      return;
    }
    try {
      const dataUrl = await toDataUrl(file, 256); // сжимаем под маркер
      setAvatarPreview(dataUrl);
      setError(null);
    } catch {
      setError("Не удалось обработать изображение.");
    }
  };

  const submit = () => {
    setError(null);

    if (!email || !email.includes("@")) {
      setError("Укажи корректный e-mail.");
      return;
    }
    if (!agreed) {
      setError("Нужно согласиться на биометрическую верификацию.");
      return;
    }

    const profile: Profile = {
      email,
      avatarDataUrl: avatarPreview || null,
      birthday: birthday || null, // YYYY-MM-DD
      agreedBiometric: agreed,
    };
    saveProfile(profile);
    onDone(); // переходим на карту
  };

  return (
    <div className="min-h-screen p-6 flex items-center justify-center">
      <div className="w-full max-w-md bg-white/70 backdrop-blur rounded-2xl border border-white/40 p-6 shadow space-y-5">
        <div>
          <h1 className="text-xl font-semibold">Регистрация</h1>
          <p className="text-sm text-slate-600 mt-1">
            Фото берём из галереи (селфи с камеры не требуется). Биометрию подключим на сервере.
          </p>
        </div>

        {/* Аватар */}
        <div className="flex items-center gap-4">
          <div
            className="w-16 h-16 rounded-full overflow-hidden border-2 border-white shadow bg-slate-200 grid place-items-center"
            style={{ background: avatarPreview ? "transparent" : undefined }}
          >
            {avatarPreview ? (
              <img src={avatarPreview} alt="avatar" className="w-full h-full object-cover" />
            ) : (
              <span className="text-xs text-slate-600">нет фото</span>
            )}
          </div>

          <div>
            <button
              onClick={handlePick}
              className="rounded-xl bg-black text-white px-4 py-2 text-sm shadow active:opacity-90"
            >
              Выбрать из галереи
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />
            <div className="text-xs text-slate-500 mt-1">PNG/JPEG; сожмём до ~256×256</div>
          </div>
        </div>

        {/* Email */}
        <div>
          <label className="block text-sm font-medium">E-mail</label>
          <input
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 bg-white/80 backdrop-blur outline-none focus:ring-2 focus:ring-black/20"
            placeholder="you@example.com"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value.trim())}
            autoComplete="email"
          />
        </div>

        {/* День рождения */}
        <div>
          <label className="block text-sm font-medium">День рождения</label>
          <input
            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 bg-white/80 backdrop-blur outline-none focus:ring-2 focus:ring-black/20"
            type="date"
            value={birthday}
            onChange={(e) => setBirthday(e.target.value)}
          />
          <div className="text-xs text-slate-500 mt-1">
            В этот день на метке появится праздничная шапочка 🎉
          </div>
        </div>

        {/* Биометрия */}
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-1"
          />
          <span>
            Соглашаюсь на биометрическую верификацию лица для защиты аккаунта
            (подтверждение личности мы делаем на сервере).
          </span>
        </label>

        {error && <div className="text-sm text-red-600">{error}</div>}

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={submit}
            className="rounded-xl bg-black text-white py-3 font-medium shadow active:opacity-90"
          >
            Продолжить
          </button>
          <button
            onClick={() => {
              localStorage.clear();
              setAvatarPreview(null);
              setEmail("");
              setBirthday("");
              setAgreed(false);
              setError(null);
            }}
            className="rounded-xl bg-white/80 backdrop-blur border border-white/40 py-3 font-medium shadow"
          >
            Сбросить
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- helpers (сжатие изображения в dataURL) ---------- */

async function toDataUrl(file: File, maxSize = 256): Promise<string> {
  const img = await fileToImage(file);
  const { canvas, ctx } = createCanvasSquare(maxSize);
  const [w, h] = contain(img.width, img.height, maxSize, maxSize);
  ctx.fillStyle = "#e5e7eb";
  ctx.fillRect(0, 0, maxSize, maxSize);
  ctx.drawImage(img, (maxSize - w) / 2, (maxSize - h) / 2, w, h);
  return canvas.toDataURL("image/jpeg", 0.9);
}

function fileToImage(file: File): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = fr.result as string;
    };
    fr.onerror = rej;
    fr.readAsDataURL(file);
  });
}

function createCanvasSquare(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  return { canvas, ctx };
}

function contain(sw: number, sh: number, dw: number, dh: number): [number, number] {
  const s = Math.min(dw / sw, dh / sh);
  return [Math.round(sw * s), Math.round(sh * s)];
}
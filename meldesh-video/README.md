# «Мелдеш» промо-видеоси (Remotion)

60 soniyalik reklama videosi: React + TypeScript + [Remotion](https://remotion.dev). 60 kadr/s, o'zbekcha va qirg'izcha, gorizontal (1920×1080) va vertikal (1080×1920).

## Ishga tushirish

```bash
npm install
npm run studio               # brauzerda ko'rish va tahrirlash
npm run render               # to'rtta videoni ham chiqaradi (har biri ~10 daqiqa)
npm run render -- uz         # faqat bittasi: uz | ky | uz-vertical | ky-vertical
npm run render -- ky --frames=2100-2339   # qisqa sinov bo'lagi
npm run render -- uz --ovoz  # faqat ovozni yangilash (video qayta render qilinmaydi)
```

Tayyor fayllar `out/` papkasida (git'ga qo'shilmaydi). Render uchun kompyuterda Google Chrome va ffmpeg kerak; Chrome boshqa joyda bo'lsa — `CHROME=<yo'l>`.

## Tuzilishi

| Qayerda | Nima |
| --- | --- |
| `src/i18n.ts` | Ekrandagi hamma yozuv (uz/ky) va sayt manzili. QR-kod manzildan o'zi yasaladi |
| `src/timeline.ts` | Sahnalar vaqti, ovoz jumlalari va ovoz effektlari jadvali |
| `src/scenes/S1…S9` | 9 ta sahna, har biri alohida komponent |
| `src/components` | Telefon, kompyuter, kinetik yozuv, konfetti, o'tishlar, ovoz |
| `src/three` | 3D dunyo va tuya (saytdagi bosh sahifa 3D sahnasidan) |
| `public/ui/{uz,ky}` | Saytning haqiqiy ekranlari (test bazasidan, ismlar o'ylab topilgan) |
| `tools/make_audio.py` | Musiqa va effektlarni sintez qiladi (tayyor namunalar ishlatilmagan) |
| `tools/cut_voice.py` | Diktor yozuvini jumlalarga bo'ladi |
| `tools/stills.mjs` | Tanlangan kadrlarni bitta rasmga yig'adi: `node tools/stills.mjs Meldesh-UZ kadrlar.jpg 60,300,900` |

## Qirg'izcha ovoz qo'shish

Hozir qirg'izcha videoda faqat musiqa va effektlar bor. Ovoz tayyor bo'lgach:

1. jumlalarni `public/audio/vo/ky/01.mp3`, `02.mp3`, … qilib saqlang;
2. `src/timeline.ts` dagi `VOICE.ky` ga `['01', boshlanish_soniyasi, davomiyligi]` ko'rinishida yozing (o'zbekchasi namuna bo'ladi);
3. `npm run render -- ky ky-vertical`.

Musiqa ovoz gapirgan joyda o'zi pasayadi.

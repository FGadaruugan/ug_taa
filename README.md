# Үг таа! — V2.0

Өдөр бүр нэг 5 үсэгтэй монгол үг таадаг тоглоом.

## V2-д орсон зүйлс

- Шинэ responsive UI: desktop болон mobile дэлгэцэд таарна.
- Global Leaderboard: ялалт, win rate, best streak-ээр эрэмбэлнэ.
- Player Profile: тоглолт, ялалт, ялагдал, win rate, streak, нийт таалтын статистик.
- Статистикийг browser дээр биш Supabase-ийн сервер талд бүртгэнэ.

## Тохируулах

1. `supabase/schema.sql`-ийг үндсэн өдөр тутмын тоглоомын анхны тохиргоонд ажиллуулсан байх ёстой.
2. Supabase Dashboard → SQL Editor руу орж `supabase/v2_stats.sql` файлыг бүтнээр нь ажиллуул.
3. `script.js` доторх `SUPABASE_ANON_KEY` утгад Supabase-ийн **public anon/publishable key**-г тавь.
4. **Service role key-г хэзээ ч `script.js` эсвэл browser-д бүү оруул.**
5. Supabase Authentication → URL Configuration хэсэгт өөрийн веб сайтын URL болон redirect URL-ийг зөвшөөрсөн эсэхээ шалга.
6. `index.html`, `style.css`, `script.js` файлуудыг deploy хий.

## Статистикийн дүрэм

- Өдөр тутмын тоглолт WIN эсвэл LOSE болж дуусахад нэг тоглолт бүртгэнэ.
- `current_streak` нь дараалсан өдрийн ялалтыг, `best_streak` нь хамгийн урт дарааллыг хадгална.
- Leaderboard дээр имэйл болон нууц хэрэглэгчийн мэдээлэл харуулахгүй.
- V2 migration-ийг ажиллуулснаас хойш дууссан тоглолтууд статистикт бүртгэгдэнэ. Өмнөх тоглолтын статистикийг автоматаар нөхөн тооцохгүй.

## V3 төлөвлөгөө

Word Chain Race (5 үсэгтэй 3 үгийг үгийн сүүлийн үсгээр холбож таах хурдны горим) нь V3-д хийгдэнэ. V2-д орохгүй.

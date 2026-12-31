# Wordora — quraşdırma bələdçisi

Bu addımları bir dəfə edirsən. Hər şey pulsuzdur, heç bir yerdə kart istənmir.

---

> ⚠️ **Vacib:** `assets/js/config.js` faylındakı `EMAIL_DOMAIN = "aliqurbanovfh.github.io"` sətrini **dəyişmə**. Bu, saytın ünvanı deyil, şagird hesablarının daxili adıdır. Dəyişsə, köhnə hesablarla giriş işləməz.

## 1. Supabase layihəsini yarat

1. **supabase.com** → **Dashboard** → **New project**
2. **Name:** `wordora`
3. **Database password:** güclü şifrə yaz və **bir yerdə saxla** (gündəlik işdə lazım olmayacaq, amma itirmə).
4. **Region:** **Central EU (Frankfurt)** — Azərbaycana ən yaxındır.
5. **Create new project** → 1–2 dəqiqə gözlə.

## 2. Bazanı qur

1. Sol menyuda **SQL Editor** → **New query**
2. Bu repodakı `supabase/schema.sql` faylının **hamısını** kopyala, yapışdır.
3. **Run** düyməsini bas. "Success" yazılmalıdır.

## 3. Girişi tənzimlə

1. Sol menyuda **Authentication** → **Sign In / Providers** (və ya **Providers**) → **Email**
2. **Confirm email** — **SÖNDÜR** (vacibdir! Şagirdlər istifadəçi adı ilə girir, e-poçt təsdiqi lazım deyil).
3. **Minimum password length:** `8`
4. **Save**

## 4. Açarları götür

1. Sol menyuda **Project Settings** (dişli çarx) → **API Keys** / **Data API**
2. İki şeyi kopyala:
   - **Project URL** — `https://xxxx.supabase.co` kimi
   - **Publishable key** (`sb_publishable_...`) — köhnə layihələrdə adı **anon public** olur
3. Bu ikisini Claude-a göndər (və ya `assets/js/config.js` faylında özün yaz).

> ⚠️ **secret** və ya **service_role** açarını HEÇ VAXT heç kimə göndərmə və heç yerə yazma. O açar bazanın "ana açarıdır".

## 5. Öz admin hesabını yarat

1. Saytı aç: **https://wordora-english.github.io/**
2. **Qeydiyyat** → öz adınla qeydiyyatdan keç (məs. istifadəçi adı `gulnar`).
3. Supabase → **SQL Editor** → **New query** → bunu yaz (istifadəçi adını özününkü ilə əvəz et) → **Run**:

   ```sql
   update public.profiles set role = 'admin', status = 'approved', approved_at = now()
   where username = 'gulnar';
   ```
4. Saytdan çıx, yenidən daxil ol — **Admin panel** açılacaq.

## 6. Saytın "yatmaması" üçün (keep-alive)

1. GitHub → `wordora-english.github.io` reposu → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**
2. İki secret əlavə et:
   - Name: `SUPABASE_URL` → Value: Project URL
   - Name: `SUPABASE_KEY` → Value: Publishable key
3. **Actions** tabı → **Supabase keep-alive** → **Run workflow** — yaşıl ✓ çıxmalıdır.

> Əgər repoda 60 gün heç bir dəyişiklik olmasa, GitHub bu işi dayandırıb e-poçt göndərə bilər. Belə olsa, **Actions** tabında **Enable workflow** düyməsini bas.

## 7. Materiallar, qoruma, sınaqlar və viktorina

Supabase → **SQL Editor** → **New query** → aşağıdakı faylları **ardıcıl**, hər birini ayrıca işə sal:

1. `supabase/02-materials.sql`
2. `supabase/03-security.sql`
3. `supabase/04-tests.sql`
4. `supabase/05-fix-test-pdf.sql`
5. `supabase/06-tor-fix.sql`
6. `supabase/07-password-live.sql`
7. `supabase/08-audio.sql`
8. `supabase/09-words-year-rank.sql`
9. `supabase/10-attendance-messages-parent.sql`
10. `supabase/11-telegram-multi.sql`
11. `supabase/12-homework-bank-online.sql`
12. `supabase/13-sections-rubric-storage.sql`
13. `supabase/14-magistratura.sql`
14. `supabase/15-delete-retake.sql`
15. `supabase/16-variants.sql`
16. `supabase/17-paper-tests.sql`
17. `supabase/18-weekly-report.sql`
18. `supabase/19-backup-errors.sql` — sonda göstərilən **açarı** GitHub-a `BACKUP_SECRET` kimi yaz (aşağıya bax)
19. `supabase/20-study-groups.sql`
20. `supabase/21-attendance-telegram.sql`
21. `supabase/22-chat.sql`
22. `supabase/23-test-groups.sql` — sınağı dərs qruplarına təyin etmək
23. `supabase/24-essay-photos-cleanup.sql` — esse dəftərdə (sınaq zamanı kamera ilə), sınağı yükləmək, faylları silmək
24. `supabase/25-answer-fix-away.sql` — "2 4" = "24", müəllim cavabı düzəldir, kənarda keçən vaxt
25. `supabase/26-ai-essay.sql` — esseləri bir düymə ilə Claude yoxlayır (Anthropic API açarı lazımdır)
26. `supabase/27-exit-analysis.sql` — sınaqdan çıxışın təhlili (təsadüf / şübhəli / qəsdən, şagirdin səbəbi)
27. `supabase/28-offline-guard.sql` — interneti söndürüb çıxmaq açığı bağlanır (növbə + server əlaqə boşluqları)
28. `supabase/29-group-join-names.sql` — şagird öz qrupuna qoşulur, müəllim ad-soyadı dəyişir, açıq sınağın faylları silinmir
29. `supabase/30-live-fun.sql` — canlı viktorina 2.0 (personaj, otaq, musiqi, seriya bonusu, emoji reaksiyalar)
30. `supabase/31-live-more.sql` — canlı viktorina 3.0 (komandalar, ikiqat bal, şəkilli/səsli və yazmalı suallar, hesabat, nişanlar)
31. `supabase/32-practice-push.sql` — gündəlik məşq, səhvlərim dəftəri, mövzular, valideynə aylıq hesabat, telefona bildirişlər (göndərən: `.github/workflows/push.yml`, BACKUP_SECRET ilə)
32. `supabase/33-daily-bank.sql` — gündəlik məşq 2.0: 100 suallıq baza (hər gün 1 asan + 2 orta + 2 çətin), 6 dəqiqə, qayda pozulsa günün məşqi 0 bal
33. `supabase/34-daily-reset.sql` — müəllim gündəlik məşq nəticəsini silə bilir
34. `supabase/36-daily-grow.sql` — gündəlik məşq: seriya uzandıqca suallar artır (5 → 7 → … → 10 → 2-ci həftə 20 → 25 → 30)
35. `supabase/39-video.sql` — görüntülü canlı dərs: dərslər, bildiriş, avtomatik davamiyyət
36. `supabase/40-video-room.sql` — görüntülü dərs saytın öz içində (Wordora sinif otağı)
37. `supabase/41-video-away.sql` — görüntülü dərsdə şagird başqa proqrama/sayta keçəndə qeyd (neçə dəfə, nə qədər)
38. `supabase/42-hardening.sql` — əlavə təhlükəsizlik: daxil olmamış adamın (açıq açarla) cədvəllərə qalan köhnə icazələri silinir
39. `supabase/43-owner.sql` — gizli baş admin: Admin panel → 👑 Adminlər bölməsindən istənilən şagirdi admin etmək / adminlikdən çıxarmaq (bu bölməni yalnız baş admin görür)
40. `supabase/44-goals.sql` — 🎯 Hədəfim: şagird universitet, ixtisas və hədəf ballarını (700 / 300 / ingilis dili 100) seçir; müəllim Admin panel → 🎯 Hədəflər-də görür
41. `supabase/45-proctor.sql` — nəzarət qeydləri üçün cədvəl (hələ istifadə olunmur)
42. `supabase/46-reserve-swap.sql` — 🛟 Ehtiyat PDF: 45+ san çıxıb, qayıdan kimi 2 dəq-də 5+ sual cavablayanın sınağı ehtiyat PDF-ə keçirilir, cavabları silinir; yenə çıxsa — bloklanır. Sınaqdan adi çıxış artıq bloklamır, yalnız qeyd olunur
43. `supabase/47-reserve-optional.sql` — ehtiyat PDF qaydası istəyə görə: ehtiyat PDF qoyulmayan sınaqda köhnə qayda (çıxış = pozuntu, limitdən sonra blok)
44. `supabase/48-ideas.sql` — 💡 İdeya müsabiqəsi: şagird 25 dekabra qədər 3 ideya yazır; müəllim Admin panel → 💡 İdeyalar-da ulduz qoyur və qalibi seçir
45. `supabase/49-yttm.sql` — 📋 Cavab kartı skanı (telefonla skan, açarlar, Excel) — `kart/` qovluğunda
46. `supabase/50-kart-wordora.sql` — Cavab kartı Wordora-nın öz sistemi: adminlər ortaq hesabda, şagirdlər Wordora şagirdləri (daimi iş nömrəsi, sinif siyahıları), şagird nəticəsini portalda görür
47. `supabase/51-ideas-winners.sql` — 💡 İdeya müsabiqəsi: 3 qalibə qədər (hər birinə 2 AZN kontur)
48. `supabase/52-ai.sql` — 🤖 Wordora AI: gündəlik limit (şagird 25, admin 300), sınaq zamanı AI bağlıdır. AI özü Cloudflare Pages "wordora-ai" layihəsindədir (`cloudflare/wordora-ai/_worker.js`, pulsuz Workers AI)
49. `supabase/53-gifts.sql` — 🎁 Yeni il hədiyyələri: Wordora xəritəsi, film ilə shadowing, aylıq olimpiada (növbəti ay üçün `olymps` və `olymp_tasks` cədvəllərinə yeni sətirlər lazımdır)
50. `supabase/54-world.sql` — 🌍 Ümumi xəritə: bütün şagirdlər bir xəritədə ərazi uğrunda yarışır, hər ay yeni mövsüm
51. `supabase/55-questions-2027.sql` — sual bankına yeni orijinal suallar
52. `supabase/56-ai-logs.sql` — 💬 AI sualları paneli (`ai-admin.html`) və yeni mövzuların xəritə əraziləri
53. `supabase/57-visibility.sql` — Görünüş: baş admin istədiyi bölməni gizlədir, onu yalnız özü görür (Admin panel → 👑 Adminlər → 👁 Görünüş)
54. `supabase/58-ask.sql` — ✉️ Sirli zərflər: şagirdlər bir-birinə temalı sual verir (nəzarət: `zerf-admin.html`)
55. `supabase/59-anticheat.sql` — 🛡️ Xəritə oyunlarında hilə qoruması (54 və 56-dan SONRA; 53/54/38 təkrar işə salınsa, bu da təkrar işə salınmalıdır)
56. `supabase/60-shadow-library.sql` — 🎬 Shadowing video kitabxanası (53-dən SONRA)

Hər dəfə: GitHub-da faylı aç → **Copy raw file** → Supabase-ə yapışdır → **Run** → "Success".

## 8. Telegram bildirişləri

Yeni qeydiyyat, pozuntu və blok olanda telefonuna mesaj gəlir.

1. Telegram-da **@BotFather**-i aç → **/newbot** yaz.
2. Bota ad ver (məs. `Wordora Bildiriş`), sonra istifadəçi adı (sonu `bot` ilə bitməlidir, məs. `wordora_gulnar_bot`).
3. BotFather sənə **token** verəcək (`1234567890:AAH...` kimi). **Onu heç kimə göndərmə.**
4. Yeni yaratdığın botu aç və **Start** bas (yoxsa bot sənə yaza bilməz).
5. Telegram-da **@userinfobot**-u aç → **Start** → sənə **Id** göstərəcək (rəqəmlər).
6. Supabase → **SQL Editor** → **New query** → bunu yaz (TOKEN və ID yerinə özününkünü) → **Run**:

   ```sql
   select public.set_telegram('TOKEN', 'ID');
   ```
7. Telefonuna "✅ Wordora bildirişləri qoşuldu" mesajı gəlməlidir.

> Token Supabase-in gizli anbarında (Vault) saxlanır, saytın kodunda və GitHub-da görünmür.

**Bildiriş başqa birinə də getsin** (o, əvvəlcə bota **Start** basmalıdır, Id-ni @userinfobot-dan alır):

```sql
select public.add_telegram_chat('ID');      -- əlavə et
select public.list_telegram_chats();        -- siyahı
select public.remove_telegram_chat('ID');   -- sil
```

---

## Gündəlik istifadə

- **Yeni şagird qeydiyyatdan keçdi** → Admin panel → **Yeni qeydiyyatlar** → **Təsdiqlə** və ya **Rədd et**
- **Şagirdi bloklamaq** → **Şagirdlər** → **Blokla** (səbəb yaza bilərsən, şagird görəcək)
- **Blokdan çıxarmaq** → **Bloklanan / rədd** → **Blokdan çıxar** (xəbərdarlıqlar sıfırlanır)
- **Elan** → **Elanlar** → bütün siniflərə və ya bir sinfə
- **Yeni sınaq** → **Sınaqlar** → **+ Yeni sınaq** → ad, PDF, vaxt, siniflər → cavab açarını yapışdır (`1 A, 2 C, 4 BBAA, 10 went/has gone, 26 esse`) → **Cavab kartını yarat** → esseyə bal yaz → **Balları bərabər payla** → **Şagirdlər görsün** → **Yadda saxla**
- **Sınaq nəticələri** → **Sınaqlar** → **Nəticələr**: bal, cavablar, esse balı, sual analizi, **⬇ Excel**; hazır olanda **Nəticələri şagirdlərə aç**
- **Şagird sınağı yenidən yazsın** → Nəticələr → **Cavablar** → **🔄 Yenidən yazsın** → neçə gün (məs. 3). Köhnə nəticə arxivdə qalır ("🗂 Əvvəlki cəhd"), son tarix keçsə belə şagird yaza bilir. Sınağı ümumiyyətlə yazmayan şagirdə: **Yazmayanlar** → **🔄 Yazmağa icazə ver**
- **Köhnə sınaqdan yenisini düzəlt** → **Kopyala** → adını, PDF-i və açarı dəyiş
- **Davamiyyət** → **✅ Davamiyyət** → sinif və tarix seç → hər şagirdə ✓ / ⏰ / ✕ / 📄 → **Yadda saxla**; **Ay** tabında cədvəl və Excel
- **Şagird sualı** → **💬 Mesajlar** (sual gələndə Telegram-a da bildiriş gedir)
- **Valideyn** → şagird portalda **Valideyn kodu** düyməsi ilə kodu alıb valideyninə verir; valideyn ana səhifədə **Valideyn girişi** ilə baxır. Kodu yeniləmək: şagirdin **📈 Profil** səhifəsi → **Valideyn kodu**
- **Sözlər** → **🔤 Sözlər** → `söz | tərcümə | nümunə` formatında dəst əlavə et — günün sözü və söz kartları avtomatik işləyir
- **Aylıq hesabat** → **📊 Aylıq hesabat** → ay seç → hazır mətni **Kopyala** və ya **Çap et / PDF**, **Excel**
- **Ehtiyat nüsxə** → **💾 Ehtiyat nüsxə** — ayda bir dəfə yüklə
- **Yeni tədris ili** (avqust–sentyabr) → **Şagirdlər** → **🎓 Yeni tədris ili**
- **Material** → **Materiallar** → PDF yüklə; "Şagirdlər yükləyə bilsin" açıqdırsa, hər şagird öz adı və kodu yazılmış nüsxəni yükləyir
- **Pozuntular** → kim, nə vaxt, nə edib; səhv siqnalı **Ləğv et**; xəbərdarlıq limiti və Tor bloku buradan dəyişir
- **Avtomatik bloklanan şagird** → **Bloklanan / rədd** → **Blokdan çıxar** (xəbərdarlıqlar sıfırlanır)
- **Yayılmış PDF tapdın** → faylın hər səhifəsində `WD-XXXXXX` kodu var → Admin panel → **Şagirdlər** → axtarışa kodu yaz
- **Şagird şifrəsini unutdu** → **Şagirdlər** → **🔑 Şifrə** → yeni şifrə avtomatik yaranır (istəsən dəyiş) → ekrandakı şifrəni şagirdə ver
- **Canlı viktorina** → **🎮 Viktorina** → sualları yaz (birinci sətir sual, altında variantlar, düzgünün əvvəlinə `*`, suallar arasında boş sətir) → **▶ Başlat** → telefonu proyektora qoş → **⛶ Tam ekran** → şagirdlər portalda kodu yazır → **Başla ▶**
- **Tam onlayn sınaq** → **+ Yeni sınaq** → **🧩 Tam onlayn sınaq** → sualları yaz (`## başlıq` + mətn; sual + variantlar, düzgünün əvvəlinə `*`; `= cavab` açıq sual; `= esse 70` esse) → **Sualları yarat** → bal → **Yadda saxla**. Şagird sualları yalnız sınağa başlayanda görür
- **Sual bankı** → **🗂 Sual bankı** → mövzu yaz, sualları yapışdır → **Banka əlavə et**; sonra lazım olanları seç → **→ Seçilənlərdən sınaq** və ya **→ Seçilənlərdən viktorina**
- **Ev tapşırığı** → **📝 Tapşırıqlar** → başlıq, tapşırıq, son tarix, bal, siniflər → **Paylaş**; şagird portalda **📝 Ev tapşırıqları**-ndan cavab yazır və ya dəftərin şəklini göndərir → sən **Cavablar** → bal + şərh → **Qiymət ver**. Qiymət qoyulana qədər şagird cavabını dəyişə bilər
- **Bölmələr (MSI üçün)** → sınaqda **Bölmələr** sahəsinə yaz: `Reading: 1-10; Listening: 11-15; Grammar: 16-20; Essay: 21` (onlayn sınaqda sualların arasına `# Reading` yazmaq kifayətdir) → **Nəticələr**-də hər şagirdin və sinfin bölmə üzrə faizi, ən zəif bölmə; Excel-də ayrıca "Bölmələr" vərəqi
- **Qarışdırma** → onlayn sınaqda **🔀 Sualları və variantları qarışdır** (yeni sınaqlarda özü açıqdır) — hər şagird fərqli ardıcıllıq görür
- **Esse yoxlama** → **Nəticələr** → **Cavablar və esse** → 4 meyara bal yaz (cəm özü hesablanır) → şərh yaz və ya hazır şərhə toxun → **Yadda saxla**. Yeni hazır şərh: mətni yaz → **+ Şərhi hazır siyahıya əlavə et**. Şagird nəticələr açılanda balları və şərhi görür
- **Yaddaş** → **🧹 Yaddaş** — fayllar və baza nə qədər dolub; köhnə ev tapşırığı şəkillərini buradan sil. 80%-i keçəndə admin paneldə xəbərdarlıq çıxır
- **Magistratura bölməsi** → admin paneldə yuxarıdakı **🏫 Məktəb / 🎓 Magistratura** düyməsi ilə keç. Magistratura rejimində yüklədiyin material, elan və ev tapşırığını yalnız magistrantlar görür; məktəb rejimində "heç bir sinif seçilməyib" = yalnız 5–11-ci siniflər. Reytinq də ayrıdır. Sınaqlar əvvəlki kimidir (sinif seçimində "Magistratura" var)
- **Şagirdi tamamilə silmək** → **Şagirdlər** (və ya **Bloklanan / məzun**) → **🗑 Sil** → təsdiq üçün istifadəçi adını yaz. Hesab, nəticələr, tapşırıqlar, mesajlar — hamısı silinir, geri qaytarmaq olmur. Yalnız girişi bağlamaq üçün **Blokla** kifayətdir
- **Sınağı silmək** nəticələri də silir — nəticələr qalsın deyə **Gizlət** istifadə et
- **Variantlar (A, B, C...)** → sınağı redaktə et → **3. Variantlar** → **+ B variantı əlavə et** → B-nin PDF-i və cavabları (`1 B, 2 D, ...` — sual sayı və tipləri A ilə eyni) → istəsən öz dinləməsi (yoxsa A-nınkı) → **Yadda saxla**. Şagird "Başla" basanda variant avtomatik verilir (bərabər paylanır, yenidən yazanda başqa variant düşür). Konkret şagirdə variant: **Nəticələr** → **Yazmayanlar** → "Variant" seçimi. Nəticələrdə hər şagirdin variantı görünür, sual analizi variant üzrə ayrıdır
- **Kağız sınaq** → **+ Yeni sınaq** → **📝 Kağız sınaq** işarələ → cavab açarını yarat (PDF məcburi deyil; variantlar da olar) → **Yadda saxla** → **Nəticələr** → yuxarıdakı formada şagirdi seç (siyahıda yoxdursa — "Siyahıda yoxdur", adını yaz) → variantı seç → cavabları sırası ilə yaz (`C D B BBAA went`; çox sözlü cavab varsa vergüllə; boş sual `-`) → **Enter**. Növbəti şagird avtomatik seçilir. Esse — nəticədə 4 meyar üzrə. **📄 PDF hesabatlar** — hər şagird üçün bir səhifə; hər sətirdə **📄 PDF** — tək şagird. Nəticələri açanda qeydiyyatlı şagirdlər portalda görür
- **PDF hesabat** onlayn sınaqlarda da var: **Nəticələr** → **📄 PDF hesabatlar**
- **Həftəlik hesabat** → hər bazar 20:00 Telegram-a xülasə gəlir (sınaqlar, orta bal, yazmayanlar, ev tapşırıqları, yoxlanılmalı esse/tapşırıq, oxunmamış mesajlar, pozuntular, davamiyyət). **Pozuntular** → **Qoruma ayarları** → **📬 Həftəlik Telegram hesabatı**: aç/bağla, **İndi göndər**
- **Həftəlik ehtiyat nüsxə** → hər bazar 20:30 bütün baza `.json.gz` faylı kimi Telegram-a gəlir. Quraşdırma (bir dəfə): 19-backup-errors.sql işə salınanda nəticədə uzun açar çıxır → GitHub → repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret** → Name: `BACKUP_SECRET`, Secret: həmin açar → **Add secret** → **Actions** tabı → **Həftəlik ehtiyat nüsxə** → **Run workflow** (yoxlama). Fayl itəndə bərpa üçün Claude-a göndər
- **Xəta bildirişi** → şagirddə sayt xəta verəndə (məs. sınaqda cavablar yadda saxlanmır, PDF açılmır) Telegram-a dərhal xəbər gəlir; siyahı: **Pozuntular** → **🚨 Saytda xətalar**
- **Davamiyyət qrupları** → **✅ Davamiyyət** → yuxarıda cədvəl seç (1-ci və 3-cü gün, 3-cü və 5-ci gün, 2-ci və 4-cü gün, 6-cı və 7-ci gün) → **+ Yeni qrup** (ad: məs. "Saat 15:00") → **👥 Şagirdləri seç** (axtarış, sinif filtri; şagirdin başqa qrupları da görünür) → **Yadda saxla**. Sonra qrupu seç → son dərs günlərindən birinə toxun → davamiyyəti yaz. **🏫 Siniflər** — köhnə sinif üzrə görünüş
- **Davamiyyət → Telegram** → "Yadda saxla" yanında **📨 Telegram** işarəlidirsə, gəlməyən/gecikən/üzrlü şagirdlərin siyahısı Telegram-a gedir. Şagird portalda öz qrupunu görür ("Sənin qrupun: 2-ci və 4-cü gün · Saat 15:00")
- **Chat** → portalda **🗨️ Chat**, admin paneldə **🗨️ Chat**. Otaqlar: **Ümumi chat** (məktəb şagirdləri), **Magistratura chatı**, hər dərs qrupunun öz chatı. Şəkil və PDF göndərmək olar. Hər şey **40 dəqiqədən sonra** silinir; müəllim üçün 7 günlük mətn arxivi (**📜 Arxiv**). Mesajın üstünə toxun → **🗑** sil, **🔇** şagirdi bir neçə saat susdur. **⏸ Chatı bağla** — chat hamı üçün bağlanır
- **Görüntülü canlı dərs** → **🎥 Canlı dərs** → dərsin adı, sinif/qrup → **▶ Dərsi başlat** (və ya **📅 Vaxtını planlaşdır**) → **🎥 Dərsə gir** → **Dərsə daxil ol** (kamera/mikrofon icazəsi ver). Dərs Wordora-nın içində açılır: siz bütün şagirdləri görürsünüz, onlar sizi görür, hamı bir-birini eşidir. Şagirdlər portalda qırmızı **Dərsə qoşul** düyməsini görür, telefonlarına bildiriş gedir; mikrofonla bağlı girirlər, ✋ ilə əl qaldırırlar. 🔕 — hamının mikrofonunu bağla, 💬 — chat, 🖥 — ekran paylaş (kompüterdə). Qoşulanlar həmin gün avtomatik "iştirak etdi" olur. Uşaq dərs vaxtı başqa proqrama/sayta keçsə — müəllimdə səsli xəbərdarlıq, pəncərəsi qırmızı olur; siyahıda "⚠️ N dəfə çıxıb". Sinif böyüdükcə keyfiyyət avtomatik azalır: kompüter + Wi-Fi ilə 30–40 şagirdə, telefonla 15–20 şagirdə qədər. Bitəndə **⏹ Dərsi bitir**. Dərs vaxtı sınaq: **📝** → sınağı seçin — sınaq şagirdlərdə dərsin içində açılır, kamera və səs kəsilmir, "dərsdən çıxdı" xəbərdarlığı gəlmir; plitələrdə «📝 Sınaqda» / «✅ Təhvil verdi» görünür

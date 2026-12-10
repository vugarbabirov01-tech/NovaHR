# Növbəti addımlar (yenilənib 2026-12-10)

## Hazır olanlar

- **Giriş və sessiya:** e-poçt + parol, 12 saatlıq sessiya, uğursuz cəhd kilidi, məcburi parol dəyişmə.
- **İcazə yoxlaması:** bütün server əməliyyatlarında, səhifələrdə və `/api/documents`-də. Tabelçi yalnız öz obyektinin (Branch) işçilərini, məzuniyyətini və davamiyyətini görür; maaşı görmür.
- **İstifadəçi idarəsi:** `/settings/users` (yalnız Super Admin) — yaratma, rol əlavə/götür, parol sıfırlama, məcburi çıxış, deaktiv.
- Testlər: `DATABASE_URL` real bazaya yox, **surətinə** yönəldilməklə işlədilir.

## Deploydan əvvəl qalanlar

1. `next build` hələ yoxlanmayıb (profil səhifəsində `generateStaticParams`).
2. Hesabat/ixracda maaş qaydası (HR rollarında `PAYROLL_VIEW_AMOUNTS` yoxdur).
3. Hosting seçimi (tək server + SQLite faylı ən sadədir).
4. `.env.example`, təhlükəsizlik başlıqları (CSP, HSTS, X-Frame-Options).
5. Avtomatik gündəlik ehtiyat nüsxə (baza + `storage/`).
6. `dev.db` və `storage/` serverə GitHub ilə yox, təhlükəsiz kanalla köçürülür.

## Açıq məsələlər

- Menecer rolları (Branch/Company Manager) üçün İdarə paneli, Təşkilat, Hesabatlar süzgəci yoxdur — hələlik bu bölmələrə girə bilmirlər.
- Audit jurnalı üçün baxış səhifəsi yoxdur (yazılır, oxunmur).
- "HR"/"system" sabit aktor mətni olan 7 yer.
- İstifadəçisiz qalmış Server Action-lar: Holiday, LeaveType, LeavePolicy CRUD (UI səhifəsi yoxdur).
- Prisma-da təsdiq mühərriki cədvəlləri (`Approval*`) qalır; kod silindi, sxemin təmizlənməsi ayrıca miqrasiya və təsdiq tələb edir.

# Feature specification — v3.1

Status: packaged development preview; live acceptance tests pending.

| Module | Included scope |
|---|---|
| Profiles | Child name, nickname, birthdate, automatic age, Instagram, notes, gender/theme; second child added in Settings |
| Learning | Shared book library, language/subject, lesson pages, repeated practice, skills, outcomes, revision and CSV |
| Milestones | Parent-defined reusable age ranges, child-specific observations and history; no seeded clinical milestones |
| Classes | Class details, teacher contact/WhatsApp, schedules, attendance, payment records |
| Calendar | Recurring weekly classes and recorded events |
| Health | Clinic/dental appointments, vaccinations, growth measurements, allergies and medical notes |
| Insurance | Policy and agent details, contact and attachments |
| Personal | Favourites, memories, contacts, routines, clothing sizes, documents |
| Payments | Amounts, dates, categories, multiple attachments and yearly ZIP archive |
| Login | Remembered session, password visibility and recovery/reset flows; parent enrollment required |
| Appearance | Blue/coral automatic theme and overrides, desktop/mobile layouts, local SVG icons, Nunito/Inter fonts |

## Annual receipt archiving
Filter by selected child and payment calendar year. Download ZIP with original available files, payment summary and receipt index. Verify the actual downloaded file, save a second backup and optionally an encrypted copy to Telegram manually. Confirm backup location before removing online attachments. Payment data, filename, size and archive reference remain. Re-export cannot reconstruct deleted files. Archive confirmation is session-only. Storage deletion and metadata updates are separate operations; interruption can leave partial completion. Use one parent/device during archiving; large archives are better handled on PC. Test with dummy receipts.

## Known limitations / future work
- No live browser, device or Supabase integration verification in supplied release notes.
- No native biometrics/passkeys, full offline editing, live push sync or automatic demo-to-cloud migration.
- No encrypted ZIP generation, archive re-import, automatic backup or full storage dashboard.
- No complete audit history, push reminders, Google Calendar integration, advanced preschool management, clinical reference templates or newly implemented advanced growth charts.
- Book covers are stored in the database; most new modules lack delete UI. Failed metadata saves can leave orphaned uploads.
- Developmental observations are not diagnosis; growth and vaccination records are parent-entered, not clinical recommendations.
- External fonts and CDN libraries need internet on first load; JPEG/PNG/WebP supported, HEIC may need conversion.

# Little Steps — QA checklist

Version 3.1. All tests initially unchecked; mark only after actual verification. Use dummy data until security tests pass. Record device, version, expected/actual result and issue reference; do not commit sensitive screenshots. Login enhancements can be tested at the end, but access-control tests must precede real data entry.

## Deployment and interface

- [ ] GitHub Pages deployment
- [ ] Responsive desktop layout
- [ ] Responsive mobile layout
- [ ] Supabase connection

## Child profiles

- [ ] Register child profile
- [ ] Automatic blue theme
- [ ] Multiple-child data separation

## Education and development

- [ ] Book library and photo upload
- [ ] Daily learning records
- [ ] Learning assessments
- [ ] Age-based milestone filtering
- [ ] Custom milestone templates

## Activities

- [ ] Class schedules and attendance
- [ ] Calendar

## Health and personal records

- [ ] Clinic appointments
- [ ] Vaccination records
- [ ] Growth tracker
- [ ] Insurance details
- [ ] Favourite foods and personal profile

## Finance and storage

- [ ] Payments and receipt uploads
- [ ] Annual ZIP receipt download
- [ ] Archive and storage cleanup using dummy files

## Authentication and security

- [ ] Unauthenticated database access blocked
- [ ] Unauthorised authenticated accounts blocked
- [ ] Private storage access verified
- [ ] Ibu login and display name
- [ ] Ayah shared access after enrollment
- [ ] Remember me checked / reopen
- [ ] Remember me unchecked / new session
- [ ] Show/hide password
- [ ] Forgot password and reset email
- [ ] Sign out clears sensitive interface data
- [ ] All additional login features
- [ ] PWA home screen installation

## Test issue log

| ID | Feature | Expected | Actual | Status |
|---|---|---|---|---|
| | | | | |

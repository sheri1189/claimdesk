# ClaimDesk release guide

## 1. Test APK for your phone (no store needed)
```
npm install -g eas-cli
eas login
eas init
eas secret:create --scope project --name EXPO_PUBLIC_SUPABASE_URL --value https://YOUR-PROJECT.supabase.co
eas secret:create --scope project --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value YOUR_PUBLISHABLE_KEY
eas build --platform android --profile preview
```
EAS gives you a download link for the `.apk`. Use only the publishable/anon key here. Never the `service_role` or `sb_secret_` key.

## 2. Turn on the AI intake (optional)
Without it, "Create from email" still works using simple text matching.
```
npm install -g supabase
supabase login
supabase link --project-ref YOUR-PROJECT-REF
supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
supabase functions deploy claim-intake
```
The AI key stays on the server. The app never sees it.

## 3. Before the Play Store / App Store
- [ ] App icon and splash look right on a real phone (`assets/`)
- [ ] Privacy policy published at a public URL (template: `docs/PRIVACY_TEMPLATE.md`) and linked in the store listing
- [ ] Store listing says: decision support, not legal advice
- [ ] Data safety form: email, name, photos you upload, company data. Encrypted in transit. Users can request deletion.
- [ ] Test on at least one low-end Android and one iPhone
- [ ] Supabase: confirm RLS is on for every table (all SQL files do this), and email confirmation is configured
- [ ] Supabase Auth: set Site URL and add redirect URLs for your app scheme `claimdesk://`
- [ ] Rotate any key that was ever pasted in chat or committed
- [ ] `eas build --platform all --profile production`, then `eas submit`

## 4. Limits to be honest about
- Reminders are local notifications on each phone, not server push.
- Liability limits and time bars come from the built-in rules for four regimes. The user enters the SDR rate. Always check legal deadlines with a professional.
- Letters are drafts.

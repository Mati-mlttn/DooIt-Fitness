<div align="center">

<img src="docs/assets/logo1.png"  width=100 align="center">

<br>

# doit

### Plan your strength and cardio workouts

doit is an offline mobile app that lets users create workout routines and track their exercises.
The main goal is to offer a free, subscription-free, and offline option so that users can access it anytime, anywhere, since all the information is stored on the device.

</div>

> **Source-available, not open source.** The source code is published for
> transparency and noncommercial use under the PolyForm Strict License 1.0.0.
> Commercial use, redistribution and modification are not permitted. See
> [License](#license).

### Screenshots

<br>

<div align="center">
  <img src="docs/assets/screen-(1).png" width="30%" hspace="8" />
  <img src="docs/assets/screen-(2).png" width="30%" hspace="8" />
  <img src="docs/assets/screen-(3).png" width="30%" hspace="8" />

  <br>

  <img src="docs/assets/screen-(4).png" width="30%" hspace="8" />
  <img src="docs/assets/screen-(5).png" width="30%" hspace="8" />
  <img src="docs/assets/screen-(6).png" width="30%" hspace="8" />

  <br>

  <img src="docs/assets/screen-(7).png" width="30%" hspace="8" />
  <img src="docs/assets/screen-(8).png" width="30%" hspace="8" />
  <img src="docs/assets/screen-(9).png" width="30%" hspace="8" />

  <br>

  <img src="docs/assets/screen-(10).png" width="30%" hspace="8" />
  <img src="docs/assets/screen-(11).png" width="30%" hspace="8" />
  <img src="docs/assets/screen-(12).png" width="30%" hspace="8" />
</div>

<br>

### Features

- Create workout routines (strength and cardio)
- Database with over 800 exercises
- Customized workouts
- Track reps, sets, and time
- Workout charts and statistics
- Workout history and monthly summaries
- Share completed routines
- Achievements and medals for completing workouts
- Set reminders or notifications for routines
- Body weight tracking, BMI and progress goals
- Metric and imperial units
- English and Spanish
- Light and dark themes
- Backup and restore of routines, history and body weight
- Offline-first: user data stays on the device

### Download

Get the latest APK from the Releases section.

[![Download APK](https://img.shields.io/badge/Download-APK-3DDC84?style=flat&logo=android&logoColor=white)](https://github.com/Mati-mlttn/DooIt-Fitness/releases/latest)

### Tech stack

- [Expo](https://expo.dev/) SDK 52 and React Native
- [Expo Router](https://docs.expo.dev/router/introduction/) with typed routes
- TypeScript
- React Native Reanimated, Gesture Handler and Gorhom Bottom Sheet
- i18next / react-i18next
- AsyncStorage, expo-notifications, expo-av and expo-file-system
- Jest with jest-expo

### Source code

The app lives in [`my-app/`](my-app). To run it locally:

```bash
cd my-app
npm install
npx expo start
```

Quality checks (from `my-app/`):

```bash
npm run lint
npm run typecheck
npm run test:ci
npm run format:check
```

This public snapshot uses placeholder store identifiers and a placeholder
exercise-media host. Review `my-app/app.json` and
`my-app/services/descarga.tsx` before building a release.

Repository layout:

- `my-app/` — Expo application
- `docs/assets/` — screenshots used in this README
- `qa/` — test plans, checklists and bug reports

### Privacy Policy

doit stores routines, workout history and body measurements locally on the
device. It does not require an account and does not sell or share personal data.

To learn more about the privacy policy, please click the link.

[![Privacy Policy](https://img.shields.io/badge/Privacy%20Policy-Notion-black?logo=notion)](https://app.notion.com/p/Privacy-Policy-Doo-It-2ae0fe38e5c78041abd7f3269a35583f?source=copy_link)

### Security

Please do **not** open a public issue for security problems. Report them
privately to **matiusalcaino.dev@gmail.com** with a description, impact and
reproduction steps. Allow reasonable time for a fix before public disclosure.

### License

This project is **source-available**, not open source.

It is licensed under the **PolyForm Strict License 1.0.0**:

- You may use the software for noncommercial purposes.
- You may **not** distribute it, modify it, or build new works from it.
- Commercial use requires a separate license from the copyright holder.

Full text: <https://polyformproject.org/licenses/strict/1.0.0>

### Trademark

The doit name, logo, icons and branding are not covered by the software
license. Do not use them to promote a product or service, imply endorsement, or
register a confusingly similar mark.

### Third-party notices

Third-party packages, fonts, icons and assets keep their own licenses. Nothing
in this repository relicenses them. The authoritative dependency list is in the
source repository's `package.json` and `package-lock.json`.

### Contributing

This project does not accept external contributions. The repository is a
read-only snapshot; development happens privately.

<div align="center">
<img src="docs/assets/screen-features.png" />
</div>

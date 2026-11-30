# Firebase Authentication setup

For isolated local Auth and Firestore Emulator setup, see the repository's `FIREBASE_EMULATOR_SETUP.md`.

Firebase sign-in code is ready, but this repository does not contain project-specific Firebase client configuration. Until the values below are added, the app intentionally stays on the sign-in screen and blocks financial screens and protected API requests.

## Configure the Firebase project

1. Use the Firebase project that the backend verifies. Its project ID must match the backend's `PROJECT_ID` setting.
2. In Firebase Console, register or select a **Web app** and copy its public web app configuration into a local `mobile/.env` file using `mobile/.env.example` as the template. The app requires `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, and `EXPO_PUBLIC_FIREBASE_APP_ID`. Storage bucket and messaging sender ID are optional for the current sign-in flow.
3. In Firebase Console, open **Authentication → Sign-in method** and enable **Email/Password**. Do this manually; this repository setup does not change Firebase Console settings.
4. Restart Expo after adding the environment values so they are included in the bundle.

Firebase web app values identify the client app and are intended for client configuration. Do not place service-account credentials, Groq keys, or other backend secrets in Expo variables. Keep the local `mobile/.env` file untracked.

The mobile app signs in and signs up with email and password, restores auth state using device storage, sends Firebase ID tokens to the API client, and signs users out from Settings. The backend must continue to verify tokens for the same Firebase project; user IDs are taken from the verified token, never chosen by the mobile app.

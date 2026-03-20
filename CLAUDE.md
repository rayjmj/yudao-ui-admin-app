# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Multi-platform React Native app supporting iOS, Android, and HarmonyOS. Business logic is shared across platforms through a platform abstraction layer (`src/platform/`). The app integrates with yudao-cloud backend for enterprise features (approval, attendance, IM, meetings, etc.).

## Platform Architecture

### Three-Platform Strategy

- **iOS/Android**: Expo SDK 54 + RN 0.81 + Expo Router (file-based routing)
- **HarmonyOS**: RN 0.72 + RNOH + React Navigation (stack-based routing)
- **Shared**: All business pages (`app/`) and logic (`src/`) are platform-agnostic

### Dependency Switching

The project uses **two separate package.json files**:

- `package.main.json`: iOS/Android dependencies (Expo SDK 54, RN 0.81)
- `package.harmony.json`: HarmonyOS dependencies (RN 0.72, RNOH)

**Current active**: Check `package.json` → `main` field:
- `"main": "expo-router/entry"` → iOS/Android mode
- `"main": "entry-harmony.js"` → HarmonyOS mode

**Switch to HarmonyOS**:
```bash
./scripts/install-harmony-deps.sh
```

**Restore iOS/Android**:
```bash
./scripts/restore-main-deps.sh
# Or with iOS rebuild:
./scripts/restore-main-deps.sh --ios
```

## Development Commands

### iOS/Android (Expo)

```bash
# Start Metro bundler
npm start

# Run iOS (auto-selects first available simulator)
npm run ios

# Run Android (auto-starts emulator if needed)
npm run android:auto

# Clean Metro cache
npm run clean:metro

# Full clean rebuild
npm run clean:full
```

### HarmonyOS (RNOH)

```bash
# 1. Switch to harmony dependencies first
./scripts/install-harmony-deps.sh

# 2. Start Metro
npm start

# 3. Open harmony/ in DevEco Studio and run from there
```

### Backend Configuration

Copy `.env.example` to `.env` and set:
```bash
EXPO_PUBLIC_API_BASE_URL=http://localhost:48080
```

**Important**:
- Android/Harmony emulators: Use `http://10.0.2.2:48080` or your machine's IP
- The code automatically appends `/admin-api` prefix to match yudao-cloud routing

## Key Architecture Patterns

### Platform Abstraction Layer (`src/platform/`)

All platform-specific code is abstracted through this layer:

- **Routing**: `useAppRouter.ts`, `useFocusEffect.ts`, `useLocalSearchParams.ts`
  - Expo Router (iOS/Android) vs React Navigation (Harmony)
- **Icons**: `IconFA.tsx`, `IconIon.tsx`
  - FontAwesome/Ionicons (iOS/Android) vs SVG fallbacks (Harmony)
- **UI Components**: `PopoverOrModal.tsx`, `DateRangePickerModal.tsx`, `StatusBar.tsx`
- **System APIs**: `clipboard.ts`, `openURL.ts`

**When adding platform-specific code**: Always use or extend the platform abstraction layer instead of direct platform checks in business logic.

### Entry Points

- **iOS/Android**: `expo-router/entry` → `app/_layout.tsx` (Expo Router)
- **HarmonyOS**: `entry-harmony.js` → `App.harmony.tsx` → `app-harmony/navigation/` (React Navigation)

### Metro Configuration (`metro.config.js`)

- Auto-detects platform: Uses RNOH config if available, falls back to Expo config
- **Shims system**: For Harmony, redirects unsupported Expo modules to `shims/` directory
- **Path alias**: `@/*` resolves to project root

### Babel Configuration (`babel.config.js`)

- Auto-selects preset: `babel-preset-expo` (iOS/Android) or `metro-react-native-babel-preset` (Harmony)
- No manual switching needed when changing platforms

### Authentication & API (`src/services/api.ts`, `src/store/auth.ts`)

- Token-based auth with automatic refresh (similar to Web frontend)
- All requests include `Authorization: Bearer {token}` and `tenant-id` headers
- Login endpoint: `POST /admin-api/system/auth/login`
- Token stored in AsyncStorage, restored on app launch

### State Management

- **Auth**: `src/store/auth.ts` (token, refreshToken, tenantId, userId)
- **User Profile**: `src/store/userProfile.ts`
- **Contexts**: `src/contexts/` for feature-specific state (Meeting, CloudUpload, IncomingCall, etc.)

### Business Features (`src/features/`)

Organized by domain:
- `approval/`: BPM workflow (todo, done, submitted)
- `attendance/`: Check-in/out with location
- `im/`: Instant messaging (RocketChat integration)
- `meeting/`: Video conferencing (LiveKit)
- `contacts/`: Organization structure
- `notify/`: Work notifications
- `cloud/`: File management
- `report/`: Work reports

## Important Files

### Configuration
- `app.config.js`: Expo config (bundle IDs, permissions, plugins)
- `src/config/index.ts`: API base URL, environment variables
- `.env`: Environment-specific settings (API URL, map keys, push credentials)

### Navigation
- `app/_layout.tsx`: Root layout for iOS/Android (Expo Router)
- `app-harmony/navigation/RootNavigator.tsx`: Root navigator for Harmony
- `app/(tabs)/_layout.tsx`: Bottom tab bar (message, workbench, contacts, me)

### Platform Compatibility
- `shims/`: Empty modules for Harmony compatibility (Expo APIs not available on RNOH)
- `expo-shims.d.ts`: TypeScript declarations for shimmed modules

## Testing & Debugging

**IDE「问题」里大量 `node_modules/@react-native-oh/...` 报错**：多为 Flow/旧语法与第三方 `tsconfig` 引用，不是业务代码问题。`.vscode/settings.json` 已关闭对散落 JS 的内置校验；根 `tsconfig` 已 `exclude` `node_modules`。RNOH 包内 `extends @tsconfig/react-native` / `jest` 类型依赖仓库根目录的 devDependency（见 `package.harmony.json`）。

### Generate Test Data

Create BPM approval tasks for current user:
```bash
ADMIN_USERNAME=admin ADMIN_PASSWORD=admin123 node scripts/seed-bpm-todo-for-current-user.mjs
```

### Common Issues

**"账号未登录" (Account not logged in)**:
- Ensure API requests include `/admin-api` prefix (handled automatically in `src/config/index.ts`)
- Check token is saved after login (`setToken()` in `src/store/auth.ts`)

**Android "Network request failed"**:
- Use `http://10.0.2.2:48080` instead of `localhost` in `.env`

**iOS build fails with "destination not found"**:
- Run `npm run ios:clear` to reset simulator preferences
- Or open `ios/App.xcworkspace` in Xcode and build once manually

## Code Conventions

- **Routes**: kebab-case (e.g., `contact-detail/`, `[id].tsx`)
- **Components**: PascalCase (e.g., `NavBar.tsx`, `Sidebar.tsx`)
- **Hooks**: camelCase with `use` prefix (e.g., `useAppRouter.ts`)
- **Services**: camelCase (e.g., `api.ts`, `auth.ts`)

## Multi-Platform Development Workflow

1. **Daily iOS/Android development**: Use default `package.json` (Expo mode)
2. **Harmony development**: Run `./scripts/install-harmony-deps.sh`, develop, then restore with `./scripts/restore-main-deps.sh`
3. **Platform-specific features**: Add to `src/platform/` with both implementations
4. **Business logic**: Keep in `app/` and `src/features/` - should work on all platforms

## Build & Release

### iOS
- Development: `npm run ios`
- Production: Open `ios/App.xcworkspace` in Xcode → Product → Archive

### Android
- Development: `npm run android`
- Production: `cd android && ./gradlew assembleRelease`

### HarmonyOS
- Switch deps: `./scripts/install-harmony-deps.sh`
- Build bundle: `./scripts/build-harmony-hap.sh`
- Open `harmony/` in DevEco Studio and build .hap

## Additional Documentation

- `README.md`: Comprehensive setup and usage guide
- `docs/PLAN_A_HARMONYOS_RNOH.md`: Harmony adaptation strategy
- `harmony/README.md`: Harmony-specific build instructions

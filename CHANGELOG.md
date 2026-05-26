# Changelog

All important changes in this project will be documented in this file.

### 🚀 Major Changes

- **React**: Upgraded from v18.2.0 to v19.1.0
- **Vite**: Upgraded from v4.3.9 to v7.0.6

### ✨ New Features

- **useInsertionEffect**: Replace useEffect for DOM mutations
- **useTransition**: Handle non-urgent state updates
- **useOptimistic**: Optimistic updates for UI
- **useSyncExternalStore**: Better external store synchronization

### 🔧 Breaking Changes

- **useRef**: Remove deprecated `MutableRefObject`
- **useEffectOnce**: Use `useInsertionEffect` instead of `useEffect`
- **useTimeout**: Optimize with `useCallback`
- **useModal**: Add optimistic updates
- **ConfigProvider**: Use `useSyncExternalStore`

### 🐛 Bug Fixes

- Fixed TypeScript errors with React 19
- Fixed SCSS syntax errors
- Fixed ESLint configuration errors
- Fixed Vite build errors with React 19

### 📦 Dependencies Updates

- `react-hook-form`: v7.38.0 → v7.61.1
- `react-number-format`: v5.1.1 → v5.4.4
- `@testing-library/react`: v13.3.0 → v16.3.0
- `unocss`: v0.53.1 → v66.3.3
- `@vitejs/plugin-react`: v4.0.0 → v4.7.0

### 🚨 Requirements

- **Node.js**: Requires v22.17.1+
- **Yarn**: Recommended v1.22.22+

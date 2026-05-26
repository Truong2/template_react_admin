/// <reference types="vite/client" />

interface ImportMetaEnv {
  VITE_APP_IS_DEV: string;
  VITE_API_URL: string;
  VITE_DOMAIN: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// UnoCSS type definitions
declare module 'virtual:uno.css' {
  const content: string;
  export default content;
}

// UnoCSS class types for better IDE support
declare global {
  namespace JSX {
    interface IntrinsicElements {
      [elemName: string]: any;
    }
  }
}

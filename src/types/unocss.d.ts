// UnoCSS type definitions for better IDE support
declare module 'unocss' {
  export interface UnoConfig {
    theme?: {
      colors?: Record<string, string>;
      fontSize?: Record<string, string>;
      lineHeight?: Record<string, string>;
      boxShadow?: Record<string, string>;
    };
    rules?: Array<[RegExp, (match: RegExpMatchArray) => any]>;
    shortcuts?: Array<Record<string, string>>;
  }
}

// Global UnoCSS class types
declare global {
  namespace JSX {
    interface IntrinsicElements {
      [elemName: string]: any;
    }
  }
}

// UnoCSS virtual module
declare module 'virtual:uno.css' {
  const content: string;
  export default content;
}

import type { LanguageRegistration } from 'shiki/core';

type LoadLanguage = () => Promise<{ default: LanguageRegistration[] }>;

// Each language is downloaded only when a file needs it.
export const LANGUAGE_LOADERS: Readonly<Record<string, LoadLanguage>> = Object.freeze({
  bash: () => import('shiki/langs/bash.mjs'),
  c: () => import('shiki/langs/c.mjs'),
  cpp: () => import('shiki/langs/cpp.mjs'),
  csharp: () => import('shiki/langs/csharp.mjs'),
  css: () => import('shiki/langs/css.mjs'),
  dart: () => import('shiki/langs/dart.mjs'),
  docker: () => import('shiki/langs/docker.mjs'),
  go: () => import('shiki/langs/go.mjs'),
  graphql: () => import('shiki/langs/graphql.mjs'),
  html: () => import('shiki/langs/html.mjs'),
  ini: () => import('shiki/langs/ini.mjs'),
  java: () => import('shiki/langs/java.mjs'),
  javascript: () => import('shiki/langs/javascript.mjs'),
  json: () => import('shiki/langs/json.mjs'),
  jsonc: () => import('shiki/langs/jsonc.mjs'),
  jsx: () => import('shiki/langs/jsx.mjs'),
  kotlin: () => import('shiki/langs/kotlin.mjs'),
  less: () => import('shiki/langs/less.mjs'),
  lua: () => import('shiki/langs/lua.mjs'),
  markdown: () => import('shiki/langs/markdown.mjs'),
  php: () => import('shiki/langs/php.mjs'),
  powershell: () => import('shiki/langs/powershell.mjs'),
  python: () => import('shiki/langs/python.mjs'),
  ruby: () => import('shiki/langs/ruby.mjs'),
  rust: () => import('shiki/langs/rust.mjs'),
  scss: () => import('shiki/langs/scss.mjs'),
  sql: () => import('shiki/langs/sql.mjs'),
  svelte: () => import('shiki/langs/svelte.mjs'),
  swift: () => import('shiki/langs/swift.mjs'),
  terraform: () => import('shiki/langs/terraform.mjs'),
  toml: () => import('shiki/langs/toml.mjs'),
  tsx: () => import('shiki/langs/tsx.mjs'),
  typescript: () => import('shiki/langs/typescript.mjs'),
  vue: () => import('shiki/langs/vue.mjs'),
  xml: () => import('shiki/langs/xml.mjs'),
  yaml: () => import('shiki/langs/yaml.mjs'),
});

export const PLAIN_TEXT = 'plaintext';

const ALIASES: ReadonlyMap<string, string> = new Map(
  Object.entries({
    'c#': 'csharp',
    'c++': 'cpp',
    cc: 'cpp',
    cjs: 'javascript',
    cs: 'csharp',
    cts: 'typescript',
    dockerfile: 'docker',
    env: 'ini',
    gql: 'graphql',
    h: 'c',
    hpp: 'cpp',
    htm: 'html',
    js: 'javascript',
    kt: 'kotlin',
    md: 'markdown',
    mdx: 'markdown',
    mjs: 'javascript',
    mts: 'typescript',
    ps1: 'powershell',
    py: 'python',
    rb: 'ruby',
    rs: 'rust',
    sh: 'bash',
    shell: 'bash',
    svg: 'xml',
    tf: 'terraform',
    ts: 'typescript',
    yml: 'yaml',
    zsh: 'bash',
  }),
);

export function findLanguage(path: string): string {
  const fileName = path.split('/').at(-1) ?? '';
  const extension = fileName.split('.').at(-1)?.toLowerCase() ?? '';
  const language = ALIASES.get(extension) ?? extension;

  return Object.hasOwn(LANGUAGE_LOADERS, language) ? language : PLAIN_TEXT;
}

export type GitConfig = Readonly<Record<string, string>>;

// Inherited when Pairview is started from a git hook, these would point git at another repository.
const REPOSITORY_VARIABLES = new Set([
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_COMMON_DIR',
  'GIT_CONFIG_PARAMETERS',
  'GIT_DIR',
  'GIT_INDEX_FILE',
  'GIT_NAMESPACE',
  'GIT_OBJECT_DIRECTORY',
  'GIT_PREFIX',
  'GIT_WORK_TREE',
]);

const READ_ONLY_VARIABLES = Object.freeze({
  GIT_OPTIONAL_LOCKS: '0',
  GIT_NO_LAZY_FETCH: '1',
  GIT_TERMINAL_PROMPT: '0',
  LC_ALL: 'C',
});

const READ_ONLY_CONFIG: GitConfig = Object.freeze({
  'core.fsmonitor': 'false',
  'diff.autoRefreshIndex': 'false',
});

export function createGitEnvironment(config: GitConfig): NodeJS.ProcessEnv {
  const inheritedVariables = listInheritedVariables();
  const configVariables = createConfigVariables({ ...READ_ONLY_CONFIG, ...config });

  return { ...inheritedVariables, ...READ_ONLY_VARIABLES, ...configVariables };
}

function listInheritedVariables(): NodeJS.ProcessEnv {
  const variables = Object.entries(process.env);
  const inherited = variables.filter(([name]) => !REPOSITORY_VARIABLES.has(name));

  return Object.fromEntries(inherited);
}

function createConfigVariables(config: GitConfig): NodeJS.ProcessEnv {
  const entries = Object.entries(config);
  const variables: NodeJS.ProcessEnv = { GIT_CONFIG_COUNT: String(entries.length) };

  for (const [index, [key, value]] of entries.entries()) {
    variables[`GIT_CONFIG_KEY_${String(index)}`] = key;
    variables[`GIT_CONFIG_VALUE_${String(index)}`] = value;
  }

  return variables;
}

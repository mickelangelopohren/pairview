import { tryGitText } from './run-git.js';

const LOCAL_PREFIX = 'refs/heads/';
const REMOTE_PREFIX = 'refs/remotes/';
const ORIGIN_HEAD = `${REMOTE_PREFIX}origin/HEAD`;
const COMMON_BASES = Object.freeze(['main', 'master', 'develop']);
const REMOTE_BASES = Object.freeze(COMMON_BASES.map((name) => `${REMOTE_PREFIX}origin/${name}`));
const LOCAL_BASES = Object.freeze(COMMON_BASES.map((name) => `${LOCAL_PREFIX}${name}`));
// The target is empty unless the ref points to another one, as origin/HEAD does.
const REF_FORMAT = '%(refname) %(objectname) %(symref)';

export interface DefaultBase {
  readonly name: string;
  readonly commit: string;
}

// The remote's default branch, or else a commonly used one. One git command finds them all, since
// this runs for every project in the list.
export async function findDefaultBase(repoPath: string): Promise<DefaultBase | null> {
  const output = await tryGitText(repoPath, [
    'for-each-ref',
    `--format=${REF_FORMAT}`,
    ORIGIN_HEAD,
    ...REMOTE_BASES,
    ...LOCAL_BASES,
  ]);
  const refs = (output ?? '').split('\n').map(parseRef);
  const originHead = refs.find(({ refName }) => refName === ORIGIN_HEAD);

  if (originHead?.target.startsWith(REMOTE_PREFIX) === true) {
    return describeBase(originHead.target, originHead.commit);
  }

  for (const refName of [...REMOTE_BASES, ...LOCAL_BASES]) {
    const ref = refs.find((candidate) => candidate.refName === refName);

    if (ref !== undefined) return describeBase(refName, ref.commit);
  }

  return null;
}

interface Ref {
  readonly refName: string;
  readonly commit: string;
  readonly target: string;
}

function parseRef(line: string): Ref {
  const [refName = '', commit = '', target = ''] = line.split(' ');

  return { refName, commit, target };
}

function describeBase(refName: string, commit: string): DefaultBase {
  const prefix = refName.startsWith(REMOTE_PREFIX) ? REMOTE_PREFIX : LOCAL_PREFIX;

  return { name: refName.slice(prefix.length), commit };
}

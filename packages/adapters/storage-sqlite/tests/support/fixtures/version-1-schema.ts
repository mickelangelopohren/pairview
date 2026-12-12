// The schema of the first database version, kept as it was released so migrations can be tested
// against a real older database.
export const VERSION_1_SCHEMA = `
  CREATE TABLE reviews (
    id TEXT PRIMARY KEY,
    repo_path TEXT NOT NULL,
    base_ref TEXT NOT NULL,
    head_ref TEXT NOT NULL,
    data TEXT NOT NULL CHECK (json_valid(data)),
    UNIQUE (repo_path, base_ref, head_ref)
  ) STRICT;

  CREATE TABLE snapshots (
    id TEXT PRIMARY KEY,
    review_id TEXT NOT NULL REFERENCES reviews (id) ON DELETE CASCADE,
    base_commit TEXT NOT NULL,
    taken_at TEXT NOT NULL
  ) STRICT;

  CREATE INDEX snapshots_by_review ON snapshots (review_id);

  CREATE TABLE contents (
    hash TEXT PRIMARY KEY,
    text BLOB NOT NULL
  ) STRICT;

  CREATE TABLE snapshot_files (
    snapshot_id TEXT NOT NULL REFERENCES snapshots (id) ON DELETE CASCADE,
    path TEXT NOT NULL,
    version_hash TEXT,
    content_hash TEXT REFERENCES contents (hash),
    PRIMARY KEY (snapshot_id, path),
    CHECK (content_hash IS NULL OR content_hash = version_hash)
  ) STRICT;

  CREATE INDEX snapshot_files_by_content ON snapshot_files (content_hash);

  PRAGMA user_version = 1;
`;

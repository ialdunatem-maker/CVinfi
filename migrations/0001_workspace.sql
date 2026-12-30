CREATE TABLE IF NOT EXISTS cv_workspace (
  owner TEXT PRIMARY KEY NOT NULL,
  revision TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cv_workspace_part (
  owner TEXT NOT NULL REFERENCES cv_workspace(owner) ON DELETE CASCADE,
  revision TEXT NOT NULL,
  position INTEGER NOT NULL,
  content TEXT NOT NULL,
  PRIMARY KEY (owner, revision, position)
);

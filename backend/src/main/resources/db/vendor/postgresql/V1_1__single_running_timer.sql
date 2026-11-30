-- At most one running timer (end_time IS NULL) per user. PostgreSQL-only partial unique index;
-- the same rule is also enforced in ActivityService for databases without partial indexes.
CREATE UNIQUE INDEX ux_activities_single_running ON activities (user_id) WHERE end_time IS NULL;

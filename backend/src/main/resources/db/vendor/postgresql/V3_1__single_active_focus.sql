-- At most one running or paused focus session per user (also enforced in FocusService).
CREATE UNIQUE INDEX ux_focus_single_active ON focus_sessions (user_id) WHERE status IN ('RUNNING', 'PAUSED');

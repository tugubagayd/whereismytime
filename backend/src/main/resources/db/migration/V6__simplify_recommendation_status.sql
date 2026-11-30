-- Recommendations now have two decisions: ACCEPTED (apply) and DISMISSED (hide).
-- Earlier "COMPLETED" decisions are kept as ACCEPTED, so no user decision is lost.
UPDATE recommendation_feedback SET status = 'ACCEPTED' WHERE status = 'COMPLETED';
ALTER TABLE recommendation_feedback DROP CONSTRAINT ck_reco_feedback_status;
ALTER TABLE recommendation_feedback ADD CONSTRAINT ck_reco_feedback_status CHECK (status IN ('ACCEPTED', 'DISMISSED'));

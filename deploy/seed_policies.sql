
SELECT * FROM company_policies WHERE company_id='org-default';

INSERT OR IGNORE INTO company_policies (
    company_id, 
    alert_score_threshold, 
    upload_spike_mb, 
    risky_categories_json, 
    created_at, 
    updated_at
) VALUES (
    'org-default', 
    50, 
    100, 
    '["Gambling", "Adult", "Malware"]', 
    strftime('%s','now') * 1000, 
    strftime('%s','now') * 1000
);

SELECT * FROM company_policies WHERE company_id='org-default';

UPDATE client_error_logs 
SET resolved = true, resolved_at = now(), admin_notes = 'Opgelost: sessie-check toegevoegd voor close-orphaned-ride, retry-logica voor TLS-fouten in chiron-proxy en close-orphaned-ride'
WHERE resolved = false 
AND (error_message LIKE '%close-orphaned-ride%' OR error_message LIKE '%chiron-proxy%500%');
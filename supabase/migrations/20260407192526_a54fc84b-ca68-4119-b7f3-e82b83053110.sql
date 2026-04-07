UPDATE client_error_logs 
SET resolved = true, resolved_at = now(), admin_notes = 'Opgelost: error filtering toegevoegd in errorLogger.ts'
WHERE resolved = false 
AND (
  error_message LIKE '%auth/v1/token%400%'
  OR error_message LIKE '%validate-api-credentials%400%'
);
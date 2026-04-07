UPDATE client_error_logs 
SET resolved = true, resolved_at = now(), admin_notes = 'Opgelost: .single() vervangen door .maybeSingle() om 406 PGRST116 fouten te voorkomen'
WHERE resolved = false 
AND error_message LIKE '%406%';